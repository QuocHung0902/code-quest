begin;
create table cq.raids(
 id uuid primary key default gen_random_uuid(),
 room uuid not null references cq.rooms on delete cascade,
 creator uuid references cq.players on delete set null,
 boss int not null check(boss between 0 and 15),
 created timestamptz not null default now(),
 phase text not null default 'waiting' check(phase in ('waiting','live','won','lost','closed')),
 hp int not null default 100 check(hp between 0 and 100),
 seats int not null default 0,
 unique(id,room)
);
create index raids_room on cq.raids(room,created desc);
create table cq.squad(
 raid uuid,room uuid,student uuid,
 joined timestamptz not null default clock_timestamp(),
 slot int, solved boolean not null default false,
 attempts int not null default 0, best numeric default 0,
 shield boolean not null default false, helped boolean not null default false,
 primary key(raid,student), unique(raid,slot),
 foreign key(raid,room) references cq.raids(id,room) on delete cascade,
 foreign key(room,student) references cq.members on delete cascade
);
create index squad_member on cq.squad(room,student);
create table cq.raid_rewards(
 student uuid references cq.players on delete cascade,
 boss int not null, origin uuid not null, primary key(student,boss)
);
alter table cq.raids enable row level security;
alter table cq.squad enable row level security;
alter table cq.raid_rewards enable row level security;
revoke all on cq.raids,cq.squad,cq.raid_rewards from public,anon,authenticated;

create function cq.raid_departure() returns trigger language plpgsql set search_path='' as $$
begin
 update cq.raids set phase='closed' where id=old.raid and (phase='live' or (phase='waiting' and creator=old.student));
 return old;
end $$;
revoke all on function cq.raid_departure() from public,anon,authenticated;
create trigger raid_member_left after delete on cq.squad for each row execute function cq.raid_departure();

create function cq.raid(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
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
 if op='list' then
   return (select coalesce(jsonb_agg(to_jsonb(a) order by a.created desc),'[]') from (
    select r.id,r.created,r.boss,r.phase,p.nickname as leader,
      (select count(*) from cq.squad where raid=r.id) as size,
      exists(select from cq.squad where raid=r.id and student=u) as joined
    from cq.raids r left join cq.players p on p.id=r.creator
    where r.room=rid order by exists(select from cq.squad z where z.raid=r.id and z.student=u and r.phase in ('waiting','live')) desc,(r.phase in ('waiting','live')) desc,r.created desc limit 80
   ) a);
 end if;
 if op in ('create','join') then
   perform 1 from cq.players where id=u for update;
   if not owner_ok and exists(select from cq.squad s join cq.raids r on r.id=s.raid
     where s.student=u and s.room=rid and r.phase in ('waiting','live') and (op='create' or r.id is distinct from gid))
   then raise exception 'already'; end if;
 end if;
 if op='create' then
   if (select count(*) from cq.raids where creator=u and room=rid and phase in ('waiting','live'))>=4
     then raise exception 'already'; end if;
   insert into cq.raids(room,creator,boss) values(rid,u,(args->>'boss')::int) returning id into gid;
   if not owner_ok then insert into cq.squad(raid,room,student) values(gid,rid,u); end if;
   return to_jsonb(gid);
 end if;
 select * into g from cq.raids where id=gid and room=rid for update;
 if not found then raise exception 'denied'; end if;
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
revoke all on function cq.raid(text,jsonb) from public,anon;
grant execute on function cq.raid(text,jsonb) to authenticated;
create function public.team_raid(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select cq.raid(op,args)
$$;
revoke all on function public.team_raid(text,jsonb) from public,anon;
grant execute on function public.team_raid(text,jsonb) to authenticated;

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
     if (select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5+(select count(*)*10 from cq.raid_rewards where student=u) < cardinality(me.owned)*20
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
    'gold',(select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5+(select count(*)*10 from cq.raid_rewards where student=u)-(cardinality(me.owned)-1)*20);
end $$;

create or replace function public.judge_submission(actor uuid, payload jsonb, outputs jsonb default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 params jsonb:=payload||jsonb_build_object('attempts',outputs);
 result jsonb;
begin
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor)::text,true);
 perform set_config('cq.internal','judge',true);
 perform set_config('cq.phase',case when outputs is null then 'prepare' else 'score' end,true);
 if outputs is null then
   update cq.players set last_judge=clock_timestamp() where id=actor and
    (last_judge is null or last_judge < clock_timestamp()-interval '2 seconds');
   if not found then raise exception 'slow'; end if;
 end if;
 if payload ? 'game' and exists(select from cq.raids where id=(payload->>'game')::uuid) then result:=cq.raid('submit',params);
 elsif payload ? 'game' then result:=cq.arena('submit',params);
 else result:=cq.classroom('submit',params); end if;
 if outputs is null then
   return (select jsonb_agg(value->>'input' order by n) from jsonb_array_elements(result) with ordinality as x(value,n));
 end if;
 return result;
end $$;
revoke all on function public.judge_submission(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.judge_submission(uuid,jsonb,jsonb) to service_role;
commit;
