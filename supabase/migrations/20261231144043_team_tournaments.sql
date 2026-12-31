begin;
create table cq.cups(
 id uuid primary key default gen_random_uuid(), room uuid not null references cq.rooms on delete cascade,
 title text not null check(length(title) between 1 and 60),
 boss int not null check(boss between 0 and 15),
 seats int not null check(seats between 2 and 4),
 minutes int not null check(minutes between 1 and 180),
 created timestamptz default now(),started timestamptz,ends timestamptz,unique(id,room)
);
create index cups_room on cq.cups(room,created desc);
alter table cq.cups enable row level security;
revoke all on cq.cups from public,anon,authenticated;
alter table cq.raids add column tournament uuid,add column team_name text,
 add column improved_at timestamptz,add column total numeric not null default 0,
 add column solved_count int not null default 0,add column tries int not null default 0,
 add foreign key(tournament,room) references cq.cups(id,room) on delete cascade,
 add check(tournament is null or (team_name is not null and length(team_name) between 1 and 30));
create unique index cup_names on cq.raids(tournament,lower(team_name)) where tournament is not null and phase<>'closed';
create or replace function cq.raid(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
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
     select id,title,boss,seats,minutes,created,case when ends<=now() then 'closed' when started is null then 'waiting' else 'live' end phase
     from cq.cups where room=rid order by (ends is null or ends>now()) desc,created desc limit 80
   ) x);
 end if;
 if op='cup_create' and owner_ok then
   insert into cq.cups(room,title,boss,seats,minutes)
   values(rid,btrim(args->>'title'),(args->>'boss')::int,(args->>'seats')::int,(args->>'minutes')::int)
   returning id into cid;
   return to_jsonb(cid);
 end if;
 if left(op,4)='cup_' then
   select * into cup from cq.cups where id=cid and room=rid for update;
   if not found then raise exception 'denied'; end if;
   stamp:=clock_timestamp();
   if op='cup_state' then
     with results as (
       select r.id,r.team_name as name,r.hp,r.phase,r.improved_at,
        coalesce(bool_or(s.student=u),false) as joined,
        count(s.student) as size,coalesce(string_agg(p.nickname,', ' order by s.joined,s.student),'') as players,
        r.total,r.solved_count as solved,r.tries,
        ceil(extract(epoch from r.improved_at-cup.started)) as seconds
       from cq.raids r left join cq.squad s on s.raid=r.id left join cq.players p on p.id=s.student
       where r.tournament=cid and (r.phase<>'closed' or cup.started is not null) group by r.id
     ), ranked as (
       select *,rank() over(order by solved desc,total desc,hp desc,improved_at nulls last) as place from results
     )
     select coalesce(jsonb_agg(to_jsonb(k) order by place,name),'[]') into team from ranked k;
     return to_jsonb(cup)||jsonb_build_object('teams',team,'now',stamp,'phase',
       case when cup.ends<=stamp then 'closed' when cup.started is null then 'waiting' else 'live' end);
   end if;
   if cup.ends<=stamp then raise exception 'closed'; end if;
   if owner_ok and op='cup_end' then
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
   if exists(select from cq.cups where id=g.tournament and ends<=clock_timestamp()) then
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
