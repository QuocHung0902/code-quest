begin;
alter table cq.cups add column inter boolean not null default false,add column school_id uuid;
alter table cq.raids drop constraint raids_tournament_room_fkey,
 add foreign key(tournament) references cq.cups on delete cascade;
create table cq.invitations(
 tournament uuid references cq.cups on delete cascade,
 classroom uuid references cq.rooms on delete cascade,
 answer text not null default 'pending' check(answer in ('pending','accepted','declined')),
 primary key(tournament,classroom)
);
create index invitations_class on cq.invitations(classroom,answer);
alter table cq.invitations enable row level security;
revoke all on cq.invitations from public,anon,authenticated;
create table cq.honours(
 tournament uuid, school_id uuid not null, classroom uuid not null,
 class_name text not null,competition text not null,team text not null,medal int not null,
 finished timestamptz not null default now(),primary key(tournament,team)
);
create index honours_school on cq.honours(school_id,finished);
alter table cq.honours enable row level security;
revoke all on cq.honours from public,anon,authenticated;
create or replace function cq.raid(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 contender record; guest uuid; visitor boolean;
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
 if op='cup_school' then
   with networks as (
     select distinct c.school_id as school from cq.cups c
     where c.inter and (c.room=rid or exists(select from cq.invitations v where v.classroom=rid and v.tournament=c.id and v.answer='accepted'))
   ), classes as (
     select c.school_id as school,c.room as class from cq.cups c where c.inter and c.school_id in (select school from networks)
     union select c.school_id,v.classroom from cq.invitations v join cq.cups c on c.id=v.tournament where v.answer='accepted' and c.school_id in (select school from networks)
   ), scores as (
     select a.school,a.class,b.title,count(*) filter(where h.medal=1) as gold,
      count(*) filter(where h.medal=2) as silver,count(*) filter(where h.medal=3) as bronze,
      coalesce(sum(case h.medal when 1 then 5 when 2 then 3 when 3 then 1 else 0 end),0) as points
     from classes a join cq.rooms b on b.id=a.class left join cq.honours h on h.school_id=a.school and h.classroom=a.class
     group by a.school,a.class,b.title
   ), ordered as (
     select *,rank() over(partition by school order by scores.points desc,gold desc,silver desc) as place from scores
   )
   select coalesce(jsonb_agg(jsonb_build_object('host',p.nickname,
     'rows',(select jsonb_agg(jsonb_build_object('title',a.title,'gold',a.gold,'silver',a.silver,'bronze',a.bronze,'points',a.points,'place',a.place,'mine',a.class=rid) order by place,title) from ordered a where a.school=w.school),
     'history',coalesce((select jsonb_agg(jsonb_build_object('title',competition,'name',h.team,'room',class_name,'date',finished) order by finished desc) from cq.honours h where school_id=w.school and medal=1),'[]')
   ) order by p.nickname,w.school),'[]') into team from networks w join cq.players p on p.id=w.school;
   return team;
 end if;
 if op='cup_inbox' and owner_ok then
   return (select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,'host',b.title,'teacher',p.nickname) order by c.created desc),'[]')
     from cq.invitations v join cq.cups c on c.id=v.tournament join cq.rooms b on b.id=c.room join cq.players p on p.id=b.owner
     where v.classroom=rid and v.answer='pending' and c.started is null and c.ends is null);
 end if;
 if op='cup_list' then
   return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created desc),'[]') from (
     select id,title,boss,seats,minutes,created,inter,stage,awarded,case when not cancelled and stage>0 and not awarded and ends<=now() and started is not null then 'paused' when ends<=now() then 'closed' when started is null then 'waiting' else 'live' end phase
     from cq.cups c where room=rid or exists(select from cq.invitations v where v.tournament=c.id and v.classroom=rid and v.answer='accepted') order by (ends is null or ends>now()) desc,created desc limit 80
   ) x);
 end if;
 if op='cup_create' and owner_ok then
   insert into cq.cups(room,title,boss,seats,minutes,stage,inter,school_id)
   values(rid,btrim(args->>'title'),(args->>'boss')::int,(args->>'seats')::int,(args->>'minutes')::int,case when args->>'multi'='true' or args->>'inter'='true' then 1 else 0 end,coalesce(args->>'inter'='true',false),u)
   returning id into cid;
   return to_jsonb(cid);
 end if;
 if left(op,4)='cup_' then
   select * into cup from cq.cups where id=cid for update;
   if not found then raise exception 'denied'; end if;
   if op='cup_reply' and owner_ok and cup.inter and cup.started is null and cup.ends is null then
     update cq.invitations set answer=case when args->>'accept'='true' then 'accepted' else 'declined' end
       where tournament=cid and classroom=rid and answer='pending';
     if not found then raise exception 'denied';end if;
     return 'true';
   end if;
   if cup.room<>rid and not exists(select from cq.invitations where tournament=cid and classroom=rid and answer='accepted')
     then raise exception 'denied';end if;
   visitor:=owner_ok and cup.room<>rid;
   owner_ok:=owner_ok and cup.room=rid;
   if visitor and op<>'cup_state' then raise exception 'denied';end if;
   if op='cup_invite' and owner_ok and cup.inter and cup.started is null and cup.ends is null then
     select id into guest from cq.rooms where invite=upper(trim(args->>'code')) and id<>rid;
     if not found then raise exception 'invalid_class';end if;
     insert into cq.invitations(tournament,classroom) values(cid,guest)
       on conflict(tournament,classroom) do update set answer='pending' where cq.invitations.answer='declined';
     if not found then raise exception 'invited'; end if;
     return 'true';
   end if;
   stamp:=clock_timestamp();
   if op='cup_state' then
     with results as (
       select (select title from cq.rooms where id=r.room) as classroom,r.room=rid as local,r.leg,r.pool,r.seed,r.medal,r.prize,r.boss,r.id,r.team_name as name,r.hp,r.phase,r.improved_at,
        coalesce(bool_or(s.student=u),false) as joined,
        count(s.student) as size,case when r.room=rid then coalesce(string_agg(p.nickname,', ' order by s.joined,s.student),'') else 'Đội khách' end as players,
        r.total,r.solved_count as solved,r.tries,
        ceil(extract(epoch from r.improved_at-coalesce(r.kickoff,cup.started))) as seconds
       from cq.raids r left join cq.squad s on s.raid=r.id left join cq.players p on p.id=s.student
       where r.tournament=cid and (r.phase<>'closed' or r.seed is not null or (cup.stage=0 and cup.started is not null)) group by r.id
     ), ranked as (
       select *,case when cup.stage=0 then rank() over(order by solved desc,total desc,hp desc,improved_at nulls last)
       else row_number() over(partition by leg,pool order by (phase='closed'),solved desc,total desc,hp desc,improved_at nulls last,seed,id) end as place from results
     )
     select coalesce(jsonb_agg(to_jsonb(k) order by leg desc,pool,place,name),'[]') into team from ranked k;
     return (to_jsonb(cup)-'school_id')||jsonb_build_object('manage',owner_ok,
       'host',(select title from cq.rooms where id=cup.room),
       'guests',coalesce((select jsonb_agg(jsonb_build_object('name',b.title,'answer',v.answer) order by b.title)
          from cq.invitations v join cq.rooms b on b.id=v.classroom where v.tournament=cid and (owner_ok or v.answer='accepted')),'[]'),
       'teams',team,'now',stamp,'phase',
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
           values(contender.room,contender.creator,case when cup.boss<6 then 6+cup.boss%5 when cup.boss<11 then cup.boss+5 else cup.boss-11 end,cid,contender.team_name,
            'live',cup.seats,cup.stage+1,case when cup.stage=2 then 1 when contender.pos=contender.pool then 1 else 2 end,contender.seed)
           returning id into gid;
         insert into cq.squad(raid,room,student,slot)
           select gid,contender.room,student,slot from cq.squad where raid=contender.id;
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
       if cup.inter then
         insert into cq.honours(tournament,school_id,classroom,class_name,competition,team,medal)
           select cid,cup.school_id,r.room,b.title,cup.title,r.team_name,r.medal from cq.raids r join cq.rooms b on b.id=r.room
           where r.tournament=cid and r.medal is not null;
       end if;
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
     if cup.inter and (select count(distinct room) from cq.raids where tournament=cid and phase='waiting')<2 then raise exception 'two_classes';end if;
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
       where room=rid and id=gid and tournament=cid and creator=u and phase='waiting';
     delete from cq.squad s using cq.raids r where r.room=rid and s.raid=r.id and r.id=gid and r.tournament=cid and r.phase='waiting' and s.student=u;
     delete from cq.raids where room=rid and id=gid and tournament=cid and creator is null and phase='waiting';
   elsif not owner_ok and op in ('cup_team','cup_join') then
     if exists(select from cq.squad s join cq.raids r on r.id=s.raid where r.tournament=cid and r.phase='waiting' and student=u)
     then raise exception 'already';end if;
     if op='cup_team' then
       insert into cq.raids(room,creator,boss,tournament,team_name) values(rid,u,cup.boss,cid,btrim(args->>'name'))
         on conflict do nothing returning id into gid;
       if gid is null then raise exception 'duplicate';end if;
     else
       perform 1 from cq.raids where room=rid and id=gid and tournament=cid and phase='waiting' for update;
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

commit;
