begin;
alter table cq.cups add column stage int not null default 0,add column cancelled boolean not null default false,add column awarded boolean not null default false;
alter table cq.raids add column leg int not null default 0,add column pool int not null default 1,
 add column seed int, add column kickoff timestamptz,add column medal int,add column prize int default 0;
drop index cq.cup_names;
create unique index cup_names on cq.raids(tournament,leg,lower(team_name)) where tournament is not null and phase<>'closed';
create table cq.medals(
 cup uuid not null,student uuid references cq.players on delete cascade,
 medal int not null, gold int not null,primary key(student,cup)
);
alter table cq.medals enable row level security;
revoke all on cq.medals from public,anon,authenticated;

create view cq.ladder with (security_invoker=true) as
 select r.*,row_number() over(partition by tournament,leg,pool order by (phase='closed'),solved_count desc,total desc,hp desc,improved_at nulls last,seed,id) as pos
 from cq.raids r where tournament is not null;
revoke all on cq.ladder from public,anon,authenticated;
create or replace function cq.raid(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 contender record;
 cid uuid:=(args->>'cup')::uuid;
 cup cq.cups; stamp timestamptz;
 u uuid:=auth.uid();
 rid uuid:=(args->>'room')::uuid;
 gid uuid:=(args->>'game')::uuid;
 owner_ok boolean;
 g cq.raids; me cq.squad;
 n int; alive int; i int; target int;
 suite jsonb; item jsonb; passed boolean;
 correct int:=0; points numeric;
 report jsonb:='[]'; team jsonb;
begin
 owner_ok:=exists(select from cq.rooms where owner=u and id=rid);
 if u is null or (not owner_ok and not exists(select from cq.members where room=rid and student=u))
 then raise exception 'denied'; end if;
 if op='cup_list' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created desc),'[]') from (
     select id,title,boss,seats,minutes,created,stage,awarded,case when not cancelled and stage>0 and not awarded and ends<=now() and started is not null then 'paused' when ends<=now() then 'closed' when started is null then 'waiting' else 'live' end phase
     from cq.cups where room=rid order by (ends is null or ends>now()) desc,created desc limit 80
   ) x);
 end if;
 if op='cup_create' and owner_ok then
   insert into cq.cups(room,title,boss,seats,minutes,stage)
   values(rid,btrim(args->>'title'),(args->>'boss')::int,(args->>'seats')::int,(args->>'minutes')::int,case when args->>'multi'='true' then 1 else 0 end)
   returning id into cid;
   return to_jsonb(cid);
 end if;
 if left(op,4)='cup_' then
   select * into cup from cq.cups where id=cid and room=rid for update;
   if not found then raise exception 'denied'; end if;
   stamp:=clock_timestamp();
   if op='cup_state' then
     with results as (
       select r.leg,r.pool,r.seed,r.medal,r.prize,r.boss,r.id,r.team_name as name,r.hp,r.phase,r.improved_at,
        coalesce(bool_or(s.student=u),false) as joined,
        count(s.student) as size,coalesce(string_agg(p.nickname,', ' order by s.joined,s.student),'') as players,
        r.total,r.solved_count as solved,r.tries,
        ceil(extract(epoch from r.improved_at-coalesce(r.kickoff,cup.started))) as seconds
       from cq.raids r left join cq.squad s on s.raid=r.id left join cq.players p on p.id=s.student
       where r.tournament=cid and (r.phase<>'closed' or r.seed is not null or (cup.stage=0 and cup.started is not null)) group by r.id
     ), ranked as (
       select *,case when cup.stage=0 then rank() over(order by solved desc,total desc,hp desc,improved_at nulls last)
       else row_number() over(partition by leg,pool order by (phase='closed'),solved desc,total desc,hp desc,improved_at nulls last,seed,id) end as place from results
     )
     select coalesce(jsonb_agg(to_jsonb(k) order by leg desc,pool,place,name),'[]') into team from ranked k;
     return to_jsonb(cup)||jsonb_build_object('teams',team,'now',stamp,'phase',
       case when not cup.cancelled and cup.stage>0 and not cup.awarded and cup.started is not null and cup.ends<=stamp then 'paused' when cup.ends<=stamp then 'closed' when cup.started is null then 'waiting' else 'live' end);
   end if;
   if cup.cancelled then raise exception 'closed'; end if;
   if owner_ok and op='cup_cancel' and cup.stage>0 and not cup.awarded and cup.stage=(args->>'stage')::int then
     perform 1 from cq.raids where tournament=cid for update;
     update cq.cups set cancelled=true,ends=least(ends,clock_timestamp()) where id=cid;
     return 'true';
   end if;
   if owner_ok and op in ('cup_next','cup_award') and cup.stage>0 and cup.started is not null then
     if cup.awarded or (args->>'stage')::int is distinct from cup.stage then raise exception 'closed'; end if;
     perform 1 from cq.raids where tournament=cid and leg=cup.stage for update;
     if op='cup_next' and cup.stage<3 then
       for contender in select * from cq.ladder where tournament=cid and leg=cup.stage and pos<=3-cup.stage loop
         if contender.phase='closed' or (select count(*) from cq.squad where raid=contender.id)<>cup.seats then raise exception 'roster'; end if;
         insert into cq.raids(room,creator,boss,tournament,team_name,phase,seats,leg,pool,seed)
           values(rid,contender.creator,case when cup.boss<6 then 6+cup.boss%5 when cup.boss<11 then cup.boss+5 else cup.boss-11 end,cid,contender.team_name,
            'live',cup.seats,cup.stage+1,case when cup.stage=2 then 1 when contender.pos=contender.pool then 1 else 2 end,contender.seed)
           returning id into gid;
         insert into cq.squad(raid,room,student,slot)
           select gid,rid,student,slot from cq.squad where raid=contender.id;
       end loop;
       stamp:=clock_timestamp();
       update cq.raids set kickoff=stamp where tournament=cid and leg=cup.stage+1;
       update cq.cups set stage=stage+1,boss=(select boss from cq.raids where id=gid),
         started=stamp,ends=stamp+make_interval(mins=>minutes) where id=cid;
     elsif op='cup_award' and cup.stage=3 then
       if not exists(select from cq.raids where tournament=cid and leg=3 and total>0 and phase<>'closed') then raise exception 'empty_final'; end if;
       update cq.raids r set medal=case when k.leg=2 then 3 else k.pos end,
         prize=case when k.leg=2 then 10 when k.pos=1 then 50 else 30 end
         from cq.ladder k where k.id=r.id and k.tournament=cid and (k.leg=3 or
          (k.leg=2 and not exists(select from cq.raids f where f.tournament=cid and f.leg=3 and f.seed=k.seed)))
          and k.phase<>'closed' and exists(select from cq.raids a where a.tournament=cid and a.seed=k.seed and a.total>0);
       insert into cq.medals(cup,student,medal,gold)
         select cid,s.student,r.medal,r.prize from cq.raids r join cq.squad s on s.raid=r.id
         where r.tournament=cid and r.medal is not null;
       update cq.cups set awarded=true,ends=least(ends,clock_timestamp()) where id=cid;
     else raise exception 'denied';end if;
     return 'true';
   end if;
   if cup.ends<=stamp then raise exception 'closed'; end if;
   if owner_ok and op='cup_end' and (cup.stage=0 or cup.started is null) then
     perform 1 from cq.raids where tournament=cid for update;
     update cq.cups set ends=clock_timestamp() where id=cid;
     return 'true';
   end if;
   if cup.started is not null then raise exception 'closed'; end if;
   if owner_ok and op='cup_start' then
     perform 1 from cq.raids where tournament=cid for update;
     select count(*),count(*) filter(where (select count(*) from cq.squad s where s.raid=r.id)=cup.seats)
       into n,alive from cq.raids r where tournament=cid and phase='waiting';
     if alive<2 or n<>alive then raise exception 'teams'; end if;
     if cup.stage=1 then
       if n<4 then raise exception 'four';end if;
       with draw as (select id,row_number() over(order by random()) as seq from cq.raids where tournament=cid and phase='waiting')
       update cq.raids r set seed=d.seq,pool=1+(d.seq-1)%2,leg=1,kickoff=stamp from draw d where r.id=d.id;
     end if;
     update cq.raids set phase='live',seats=cup.seats where tournament=cid and phase='waiting';
     with slots as (
       select raid,student,row_number() over(partition by raid order by joined,student)-1 as pos
       from cq.squad join cq.raids r on r.id=raid where r.tournament=cid and r.phase='live'
     ) update cq.squad s set slot=slots.pos from slots where s.raid=slots.raid and s.student=slots.student;
     stamp:=clock_timestamp();
     update cq.cups set started=stamp,ends=stamp+make_interval(mins=>cup.minutes) where id=cid;
   elsif owner_ok and op='cup_remove' then
     delete from cq.raids where id=gid and tournament=cid and phase='waiting';
   elsif not owner_ok and op='cup_leave' then
     update cq.raids set creator=(select student from cq.squad where raid=gid and student<>u order by joined limit 1)
       where id=gid and tournament=cid and creator=u and phase='waiting';
     delete from cq.squad s using cq.raids r where s.raid=r.id and r.id=gid and r.tournament=cid and r.phase='waiting' and s.student=u;
     delete from cq.raids where id=gid and tournament=cid and creator is null and phase='waiting';
   elsif not owner_ok and op in ('cup_team','cup_join') then
     if exists(select from cq.squad s join cq.raids r on r.id=s.raid where r.tournament=cid and r.phase='waiting' and student=u)
     then raise exception 'already';end if;
     if op='cup_team' then
       insert into cq.raids(room,creator,boss,tournament,team_name) values(rid,u,cup.boss,cid,btrim(args->>'name'))
         on conflict do nothing returning id into gid;
       if gid is null then raise exception 'duplicate';end if;
     else
       perform 1 from cq.raids where id=gid and tournament=cid and phase='waiting' for update;
       if not found then raise exception 'denied';end if;
       if (select count(*) from cq.squad where raid=gid)>=cup.seats then raise exception 'full';end if;
     end if;
     insert into cq.squad(raid,room,student) values(gid,rid,u);
   else raise exception 'denied';end if;
   return 'true';
 end if;
 if op='list' then
   return (select coalesce(jsonb_agg(to_jsonb(a) order by a.created desc),'[]') from (
    select r.id,r.created,r.boss,r.phase,p.nickname as leader,
      (select count(*) from cq.squad where raid=r.id) as size,
      exists(select from cq.squad where raid=r.id and student=u) as joined
    from cq.raids r left join cq.players p on p.id=r.creator
    where r.room=rid and r.tournament is null order by exists(select from cq.squad z where z.raid=r.id and z.student=u and r.phase in ('waiting','live')) desc,(r.phase in ('waiting','live')) desc,r.created desc limit 80
   ) a);
 end if;
 if op in ('create','join') then
   perform 1 from cq.players where id=u for update;
   if not owner_ok and exists(select from cq.squad s join cq.raids r on r.id=s.raid
     where r.tournament is null and s.student=u and s.room=rid and r.phase in ('waiting','live') and (op='create' or r.id is distinct from gid))
   then raise exception 'already'; end if;
 end if;
 if op='create' then
   if (select count(*) from cq.raids where tournament is null and creator=u and room=rid and phase in ('waiting','live'))>=4
     then raise exception 'already'; end if;
   insert into cq.raids(room,creator,boss) values(rid,u,(args->>'boss')::int) returning id into gid;
   if not owner_ok then insert into cq.squad(raid,room,student) values(gid,rid,u); end if;
   return to_jsonb(gid);
 end if;
 select * into g from cq.raids where id=gid and room=rid for update;
 if not found then raise exception 'denied'; end if;
 if g.tournament is not null then
   if op not in ('state','submit','help') then raise exception 'denied';end if;
   if exists(select from cq.cups where id=g.tournament and (stage<>g.leg or ends<=clock_timestamp())) then
     if op<>'state' then raise exception 'closed';end if;
     if g.phase in ('waiting','live') then g.phase:='closed';end if;
   end if;
 end if;
 select * into me from cq.squad where raid=gid and student=u;
 select count(*),count(*) filter(where not solved) into n,alive from cq.squad where raid=gid;
 if op='state' then
   select coalesce(jsonb_agg(jsonb_build_object('name',p.nickname,'me',s.student=u,'slot',s.slot,
    'solved',s.solved,'best',s.best,'attempts',s.attempts,'shield',s.shield,'helped',s.helped,
    'reward',exists(select from cq.raid_rewards w where w.student=s.student and w.boss=g.boss and w.origin=gid))
    order by s.joined,s.student),'[]') into team
   from cq.squad s join cq.players p on p.id=s.student where s.raid=gid;
   return jsonb_build_object('boss',g.boss,'hp',g.hp,'phase',g.phase,'team',team,
     'canClose',owner_ok or g.creator=u,'size',g.seats,'remaining',alive);
 end if;
 if g.phase not in ('waiting','live') then raise exception 'closed'; end if;
 if op='close' and (owner_ok or g.creator=u or (g.phase='live' and me.student is not null)) then
   update cq.raids set phase='closed' where id=gid;
 elsif op='leave' and g.phase='waiting' and me.student is not null then
   delete from cq.squad where raid=gid and student=u;
   if g.creator=u then update cq.raids set phase='closed' where id=gid; end if;
 elsif op='join' and not owner_ok and g.phase='waiting' then
   if n>=4 then raise exception 'full'; end if;
   insert into cq.squad(raid,room,student) values(gid,rid,u) on conflict do nothing;
 elsif op='start' and g.phase='waiting' and (owner_ok or me.student is not null) then
   if n not between 2 and 4 then raise exception 'size'; end if;
   update cq.raids set phase='live',seats=n where id=gid;
   with slots as (select student,row_number() over(order by joined,student)-1 as pos from cq.squad where raid=gid)
   update cq.squad s set slot=slots.pos from slots where s.raid=gid and slots.student=s.student;
 elsif g.phase='live' and me.student is not null and n=g.seats then
   if op='help' and not me.helped then
     target:=(args->>'slot')::int;
     update cq.squad set shield=true where raid=gid and student<>u and slot=target and not shield and not solved;
     if not found then raise exception 'unavailable'; end if;
     update cq.squad set helped=true where raid=gid and student=u;
   elsif op='submit' then
     if current_setting('cq.internal',true) is distinct from 'judge' then raise exception 'judge_required'; end if;
     if me.solved then raise exception 'closed'; end if;
     if (args->>'index')::int is distinct from me.slot then raise exception 'denied'; end if;
     suite:=($tests$[[{"input":"2\n3","expected":"5"},{"input":"-9\n5","expected":"-4"},{"input":"0\n0","expected":"0"},{"input":"15\n17","expected":"32"}],[{"input":"0","expected":"CHAN"},{"input":"-7","expected":"LE"},{"input":"12","expected":"CHAN"},{"input":"5","expected":"LE"}],[{"input":"65","expected":"0 1 5"},{"input":"3600","expected":"1 0 0"},{"input":"7329","expected":"2 2 9"},{"input":"0","expected":"0 0 0"}],[{"input":"1","expected":"1"},{"input":"8","expected":"16"},{"input":"9","expected":"25"},{"input":"0","expected":"0"}],[{"input":"Code Quest","expected":"4"},{"input":"PYTHON","expected":"1"},{"input":"AEioU","expected":"5"},{"input":"zzz","expected":"0"}],[{"input":"a b c","expected":"c b a"},{"input":"Code   Quest","expected":"Quest Code"},{"input":"hello","expected":"hello"},{"input":"  7  8  ","expected":"8 7"}],[{"input":"3 2 4 4","expected":"3"},{"input":"-7 -5 -9","expected":"-7"},{"input":"1 1","expected":"NA"},{"input":"8 9","expected":"8"}],[{"input":"1 2 2 3 4","expected":"3"},{"input":"8","expected":"1"},{"input":"5 4 3","expected":"1"},{"input":"-2 -1 0 1","expected":"4"}],[{"input":"()()","expected":"YES"},{"input":")(","expected":"NO"},{"input":"(()","expected":"NO"},{"input":"(())","expected":"YES"}],[{"input":"0","expected":"1"},{"input":"5","expected":"8"},{"input":"10","expected":"89"},{"input":"30","expected":"1346269"}],[{"input":"4\n2 2 2 1 3","expected":"4"},{"input":"0\n-1 0 1 0","expected":"2"},{"input":"8\n1 3 5","expected":"1"},{"input":"5\n1 1","expected":"0"}],[{"input":"2\n1 4\n2 3","expected":"6"},{"input":"1\n7","expected":"7"},{"input":"3\n1 3 1\n1 5 1\n4 2 1","expected":"7"},{"input":"2\n1 -2 0\n1 4 3","expected":"2"}]]$tests$::jsonb)->((g.boss*3/16)*4+me.slot);
     if current_setting('cq.phase',true)='prepare' then return suite; end if;
     if jsonb_array_length(args->'attempts') is distinct from jsonb_array_length(suite) then raise exception 'bad_tests';end if;
     for i in 0..jsonb_array_length(suite)-1 loop
       item:=args->'attempts'->i;
       passed:=coalesce(item->>'error'='' and
         rtrim(replace(item->>'output',E'\r\n',E'\n'),E' \t\r\n')=
         rtrim(replace(suite->i->>'expected',E'\r\n',E'\n'),E' \t\r\n'),false);
       if passed then correct:=correct+1;end if;
       report:=report||jsonb_build_array(jsonb_build_object('output',item->>'output','error',item->>'error','passed',passed));
     end loop;
     points:=round(10.0*correct/jsonb_array_length(suite),2);
     if g.tournament is not null then
       update cq.raids set total=total+greatest(0,points-me.best),tries=tries+1,
         solved_count=solved_count+(points=10)::int,
         improved_at=case when points>me.best then clock_timestamp() else improved_at end where id=gid;
     end if;
     update cq.squad set attempts=attempts+1,solved=(points=10),best=greatest(best,points),shield=false
      where raid=gid and student=u;
     if points=10 and alive=1 then
       update cq.raids set phase='won' where id=gid;
       insert into cq.raid_rewards(student,boss,origin)
         select student,g.boss,gid from cq.squad where raid=gid order by student on conflict do nothing;
     elsif points<10 and not me.shield then
       update cq.raids set hp=greatest(0,hp-20),phase=case when hp<=20 then 'lost' else 'live' end where id=gid;
     end if;
     return jsonb_build_object('auto_score',points,'report',report);
   else raise exception 'unavailable'; end if;
 else raise exception 'denied'; end if;
 return 'true';
end $$;

create or replace function cq.classroom(op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 slot_id int;
 requested int;
 u uuid:=auth.uid();
 me cq.players;
 room_id uuid:=(args->>'room')::uuid;
 pupil uuid:=(args->>'student')::uuid;
 lvl int:=(args->>'level')::int;
 rating int:=(args->>'stars')::int;
 color int:=(args->>'skin')::int;
 today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
 progress int[];
 gift int:=(args->>'hat')::int;
 training_start int:=case when lvl>=50 then 50 else 0 end;
 suite jsonb:=coalesce(args->'tests','[]'::jsonb);
 attempts jsonb:=args->'attempts';
 detail jsonb:='[]'::jsonb;
 item jsonb;
 correct int:=0;
 passed boolean;
 points numeric;
 position_idx int;
 task_id uuid:=(args->>'task')::uuid;
 due timestamptz:=nullif(args->>'due','')::timestamptz;
 job cq.tasks;
 src text:=args->>'source';
 mark numeric:=(args->>'grade')::numeric;
begin
 if u is null then raise exception 'denied'; end if;
 if op='init' then
   insert into cq.players(id,nickname,teacher)
    values(u,trim(args->>'name'),coalesce((args->>'teacher')::boolean,false)) on conflict do nothing;
 end if;
 select * into me from cq.players where id=u for update;
 if not found then
   if op='load' then return null; end if;
   raise exception 'denied';
 end if;
 if op in ('submit','read_code','grade','deadline') or (op='win' and task_id is not null) then
   select * into job from cq.tasks where id=task_id for update;
   if not found then raise exception 'missing_task'; end if;
   if op in ('grade','deadline') or (op='read_code' and pupil is distinct from u) then
     if not exists(select from cq.rooms where id=job.room and owner=u) then raise exception 'denied'; end if;
   else
     if not exists(select from cq.members where room=job.room and student=u for share) then raise exception 'denied'; end if;
   end if;
   if op='read_code' then
     return (select jsonb_build_object('source',source,'submitted',submitted,'grade',grade,'feedback',feedback,'report',report,'auto_score',auto_score)
       from cq.results where task=task_id and student=pupil);
   elsif op='grade' then
     if mark is null or mark<0 or mark>10 or round(mark,2)<>mark then raise exception 'bad_mark'; end if;
     update cq.results set grade=mark,reviewed=true, feedback=coalesce(args->>'feedback','')
       where task=task_id and student=pupil and submitted=(args->>'submitted')::timestamptz;
     if not found then raise exception 'changed'; end if;
     return 'true'::jsonb;
   elsif op='deadline' then
     if due<=clock_timestamp() then raise exception 'past'; end if;
     update cq.tasks set due_at=due where id=task_id;
     return 'true'::jsonb;
   else
     if job.due_at<=clock_timestamp() then raise exception 'expired'; end if;
     if (op='win' and (job.level is null or job.level is distinct from lvl or rating is null))
       or (op='submit' and job.level is not null) then raise exception 'denied'; end if;
     if src is null or length(trim(src))=0 or length(src)>20000 then raise exception 'bad_code'; end if;
     if op='submit' and jsonb_array_length(job.tests)>0 then
       if current_setting('cq.internal',true) is distinct from 'judge' then raise exception 'judge_required'; end if;
       if current_setting('cq.phase',true)='prepare' then return job.tests; end if;
       if jsonb_typeof(attempts) is distinct from 'array' or jsonb_array_length(attempts)<>jsonb_array_length(job.tests)
         then raise exception 'bad_tests'; end if;
       for position_idx in 0..jsonb_array_length(job.tests)-1 loop
         item:=attempts->position_idx;
         if jsonb_typeof(item->'output') is distinct from 'string' or length(item->>'output')>5000
           or jsonb_typeof(item->'error') is distinct from 'string' or length(item->>'error')>600
           then raise exception 'bad_tests'; end if;
         passed:=(item->>'error')='' and
           rtrim(replace(item->>'output',E'\r\n',E'\n'),E' \t\r\n')=
           rtrim(replace(job.tests->position_idx->>'expected',E'\r\n',E'\n'),E' \t\r\n');
         if passed then correct:=correct+1; end if;
         if job.tests->position_idx->'hidden'='true'::jsonb then
           detail:=detail||jsonb_build_array(jsonb_build_object('passed',passed,'hidden',true));
         else
           detail:=detail||jsonb_build_array(jsonb_build_object('output',item->>'output','error',item->>'error','passed',passed)); end if;
       end loop;
       points:=round(10.0*correct/jsonb_array_length(job.tests),2);
     end if;
     insert into cq.results(task,student,stars,source,report,auto_score,grade)
       values(task_id,u,case when op='win' then rating end,src,detail,points,points)
       on conflict(task,student) do update set stars=greatest(cq.results.stars,excluded.stars),
         source=excluded.source,submitted=clock_timestamp(),report=excluded.report,
         auto_score=excluded.auto_score,grade=excluded.grade where not cq.results.reviewed;
     if not found then raise exception 'graded'; end if;
     if op='submit' then return jsonb_build_object('report',detail,'auto_score',points); end if;
   end if;
 end if;
 if op='join' and not me.teacher then
   select id into room_id from cq.rooms where invite=upper(trim(args->>'code'));
   if not found then raise exception 'bad_invite'; end if;
   insert into cq.members values(room_id,u) on conflict do nothing;
 elsif op='create' and me.teacher then
   insert into cq.rooms(owner,title) values(u,trim(args->>'title'));
 elsif op in ('assign','custom','remove','rotate','unassign','rename','leave') then
   if op='leave' and not me.teacher then
     pupil:=u;
   elsif op='leave' or not exists(select 1 from cq.rooms where owner=u and id=room_id) then
     raise exception 'denied';
   end if;
   if op in ('assign','custom') then
     if due<=clock_timestamp() then raise exception 'past'; end if;
     if op='custom' then
       if jsonb_typeof(suite) is distinct from 'array' or jsonb_array_length(suite)>10 then raise exception 'bad_tests'; end if;
       for item in select value from jsonb_array_elements(suite) loop
         if jsonb_typeof(item->'input') is distinct from 'string' or length(item->>'input')>4000
           or jsonb_typeof(item->'expected') is distinct from 'string' or length(item->>'expected')>5000
           or item ? 'hidden' and jsonb_typeof(item->'hidden')<>'boolean' or item- 'input' - 'expected' - 'hidden' <> '{}'::jsonb then raise exception 'bad_tests'; end if;
       end loop;
       insert into cq.tasks(room,caption,instructions,starter,due_at,tests)
       values(room_id,trim(args->>'caption'),trim(args->>'instructions'),coalesce(args->>'starter',''),due,suite);
     else
       insert into cq.tasks(room,level,note,due_at) values(room_id,lvl,coalesce(args->>'note',''),due);
     end if;
   elsif op='unassign' then
     delete from cq.tasks where room=room_id and id=(args->>'task')::uuid;
   elsif op='rename' then
     update cq.rooms set title=trim(args->>'title') where id=room_id;
   elsif op='rotate' then
     update cq.rooms set invite=default where id=room_id;
   else
     delete from cq.members where room=room_id and student=pupil;
     delete from cq.results where student=pupil and task in (select id from cq.tasks where room=room_id);
   end if;
 elsif op='win' then
   if lvl>training_start and (select count(*) from cq.scores where player=u and level>=training_start and level<lvl)<(lvl-training_start)
     and not exists(select 1 from cq.tasks t join cq.members m on t.room=m.room where m.student=u and t.level=lvl)
     and not exists(select 1 from cq.scores where player=u and level=lvl)
   then raise exception 'locked'; end if;
   insert into cq.scores values(u,lvl,rating)
    on conflict(player,level) do update set stars=greatest(cq.scores.stars,excluded.stars);
   if not today=any(me.days) then
     update cq.players set days=array_append(days,today) where id=u;
   end if;

 elsif op='upgrade' then
   slot_id:=(args->>'slot')::int+1;
   requested:=(args->>'rank')::int;
   if slot_id is null or slot_id not between 1 and 3 or requested is null or requested not between 1 and 5 then
     raise exception 'invalid_item';
   end if;
   -- The player row is already locked. An identical retry costs nothing.
   if requested>me.equipment[slot_id] then
     if requested<>me.equipment[slot_id]+1 then raise exception 'invalid_item'; end if;
     if me.equipment[1]+me.equipment[2]+me.equipment[3] >=
        (select 1+count(*)/5 from cq.scores where player=u) then raise exception 'cores'; end if;
     update cq.players set equipment[slot_id]=requested where id=u;
   end if;
 elsif op='checkin' then
   if not today=any(me.checkins) then
     update cq.players set checkins=array_append(checkins,today) where id=u;
   end if;
 elsif op='redeem' then
   if gift is null or gift not between 1 and 6 then raise exception 'invalid_item'; end if;
   if not gift=any(me.gear) then
     if cq.crystals((select count(*)::int from cq.scores where player=u),cardinality(me.checkins),array_append(me.gear,gift))<0
       then raise exception 'crystals'; end if;
     update cq.players set gear=array_append(gear,gift) where id=u;
   end if;
   update cq.players set hat=gift,look=coalesce(look,0) where id=u;
 elsif op='profile' then
   if gift is not null and not gift=any(me.gear) then raise exception 'invalid_item'; end if;
   if color is not null and not color=any(me.owned) then
     if (select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5+(select count(*)*10 from cq.raid_rewards where student=u)+(select coalesce(sum(gold),0) from cq.medals where student=u) < cardinality(me.owned)*20
       then raise exception 'gold'; end if;
     update cq.players set owned=array_append(owned,color) where id=u;
   end if;
   update cq.players set nickname=coalesce(trim(args->>'name'),nickname),
     hat=coalesce(gift,hat),
     look=case when args?'avatar' then null else coalesce((args->>'look')::int,look) end,
     avatar=coalesce((args->>'avatar')::int,avatar),skin=coalesce(color,skin) where id=u;
 elsif op='rooms' then
   return coalesce((select jsonb_agg(jsonb_build_object(
      'id',r.id,'title',r.title,'code',case when me.teacher then r.invite end,
      'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'level',t.level,'note',t.note,'created',t.created,'due',t.due_at,'caption',t.caption,'instructions',t.instructions,'starter',t.starter,'tests',case when r.owner=u then t.tests else cq.samples(t.tests) end) order by t.created desc)
         from cq.tasks t where t.room=r.id),'[]'),
      'members',coalesce((select jsonb_agg(jsonb_build_object(
         'id',m.student,'name',p.nickname,'count',(select count(*) from cq.scores where player=m.student),
         'results',coalesce((select jsonb_object_agg(a.task,jsonb_build_object('stars',a.stars,'submitted',a.submitted,'grade',a.grade,'feedback',a.feedback,'reviewed',a.reviewed,'auto_score',a.auto_score))
           from cq.results a join cq.tasks t on a.task=t.id where a.student=m.student and t.room=r.id),'{}')
      ) order by p.nickname) from cq.members m join cq.players p on p.id=m.student
        where m.room=r.id and (r.owner=u or m.student=u)),'[]')
   ) order by r.title) from cq.rooms r where r.owner=u or exists(
    select 1 from cq.members where room=r.id and student=u)),'[]');
 elsif op not in ('load','init') then raise exception 'denied';
 end if;
 select * into me from cq.players where id=u;
 select array_agg(coalesce(s.stars,0) order by i) into progress
 from generate_series(0,79) i left join cq.scores s on s.player=u and s.level=i;
 return jsonb_build_object('name',me.nickname,'avatar',me.avatar,'skin',me.skin,'owned',me.owned,
    'look',me.look,'hat',me.hat,'gear',me.gear,'equipment',me.equipment,'checkins',me.checkins,
    'crystals',cq.crystals((select count(*)::int from cq.scores where player=u),cardinality(me.checkins),me.gear),
    'teacher',me.teacher,'days',me.days,'stars',progress,
    'gold',(select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5+(select count(*)*10 from cq.raid_rewards where student=u)+(select coalesce(sum(gold),0) from cq.medals where student=u)-(cardinality(me.owned)-1)*20);
end $$;

commit;
