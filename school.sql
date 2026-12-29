begin;
create schema if not exists cq;
revoke all on schema cq from public, anon, authenticated;
create table cq.players (
 id uuid primary key references auth.users on delete cascade,
 nickname text not null check(length(trim(nickname)) between 1 and 16),
 teacher boolean not null,
 avatar int not null default 0 check(avatar between 0 and 3),
 skin int not null default 0 check(skin between 0 and 3),
 owned int[] not null default '{0}', days date[] not null default '{}'
);
create table cq.scores (
 player uuid references cq.players on delete cascade,
 level int check(level between 0 and 49),
 stars int not null check(stars between 1 and 3),
 primary key(player,level)
);
create table cq.rooms (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references cq.players on delete cascade,
 title text not null check(length(trim(title)) between 1 and 60),
 invite text unique not null default upper(left(replace(gen_random_uuid()::text,'-',''),12))
);
create table cq.members (
 room uuid references cq.rooms on delete cascade,
 student uuid references cq.players on delete cascade,
 primary key(room,student)
);
create table cq.tasks (
 id uuid primary key default gen_random_uuid(),
 room uuid not null references cq.rooms on delete cascade,
 level int not null check(level between 0 and 49),
 note text not null default '' check(length(note)<=240),
 created timestamptz not null default now(),
 unique(room,level)
);
create table cq.results (
 task uuid references cq.tasks on delete cascade,
 student uuid references cq.players on delete cascade,
 stars int not null check(stars between 1 and 3),
 submitted timestamptz not null default now(),
 primary key(task,student)
);
alter table cq.players enable row level security;
alter table cq.rooms enable row level security;
alter table cq.tasks enable row level security;
alter table cq.members enable row level security;
alter table cq.scores enable row level security;
alter table cq.results enable row level security;
create index on cq.rooms(owner);
create index on cq.members(student);
create index on cq.results(student);
-- All access goes through a single user-scoped entry point. No direct grants.
create or replace function public.codequest(op text, args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 u uuid:=auth.uid();
 me cq.players;
 room_id uuid:=(args->>'room')::uuid;
 pupil uuid:=(args->>'student')::uuid;
 lvl int:=(args->>'level')::int;
 rating int:=(args->>'stars')::int;
 color int:=(args->>'skin')::int;
 today date:=(now() at time zone 'Asia/Ho_Chi_Minh')::date;
 progress int[];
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
 if op='join' and not me.teacher then
   select id into room_id from cq.rooms where invite=upper(trim(args->>'code'));
   if not found then raise exception 'bad_invite'; end if;
   insert into cq.members values(room_id,u) on conflict do nothing;
 elsif op='create' and me.teacher then
   insert into cq.rooms(owner,title) values(u,trim(args->>'title'));
 elsif op in ('assign','remove','rotate','unassign','rename','leave') then
   if op='leave' and not me.teacher then
     pupil:=u;
   elsif op='leave' or not exists(select 1 from cq.rooms where owner=u and id=room_id) then
     raise exception 'denied';
   end if;
   if op='assign' then
     insert into cq.tasks(room,level,note) values(room_id,lvl,coalesce(args->>'note',''));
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
   if lvl>0 and (select count(*) from cq.scores where player=u and level<lvl)<lvl
     and not exists(select 1 from cq.tasks t join cq.members m on t.room=m.room where m.student=u and t.level=lvl)
     and not exists(select 1 from cq.scores where player=u and level=lvl)
   then raise exception 'locked'; end if;
   insert into cq.scores values(u,lvl,rating)
    on conflict(player,level) do update set stars=greatest(cq.scores.stars,excluded.stars);
   if not today=any(me.days) then
     update cq.players set days=array_append(days,today) where id=u;
   end if;
   insert into cq.results(task,student,stars)
    select t.id,u,rating from cq.tasks t join cq.members m on t.room=m.room
    where m.student=u and t.level=lvl
    on conflict(task,student) do update set stars=greatest(cq.results.stars,excluded.stars), submitted=now();
 elsif op='profile' then
   if color is not null and not color=any(me.owned) then
     if (select count(*)*10 from cq.scores where player=u)+cardinality(me.days)*5 < cardinality(me.owned)*20
       then raise exception 'gold'; end if;
     update cq.players set owned=array_append(owned,color) where id=u;
   end if;
   update cq.players set nickname=coalesce(trim(args->>'name'),nickname),
     avatar=coalesce((args->>'avatar')::int,avatar),skin=coalesce(color,skin) where id=u;
 elsif op='rooms' then
   return coalesce((select jsonb_agg(jsonb_build_object(
      'id',r.id,'title',r.title,'code',case when me.teacher then r.invite end,
      'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'level',t.level,'note',t.note,'created',t.created) order by t.created desc)
         from cq.tasks t where t.room=r.id),'[]'),
      'members',coalesce((select jsonb_agg(jsonb_build_object(
         'id',m.student,'name',p.nickname,'count',(select count(*) from cq.scores where player=m.student),
         'results',coalesce((select jsonb_object_agg(a.task,jsonb_build_object('stars',a.stars,'submitted',a.submitted))
           from cq.results a join cq.tasks t on a.task=t.id where a.student=m.student and t.room=r.id),'{}')
      ) order by p.nickname) from cq.members m join cq.players p on p.id=m.student
        where m.room=r.id and (r.owner=u or m.student=u)),'[]')
   ) order by r.title) from cq.rooms r where r.owner=u or exists(
    select 1 from cq.members where room=r.id and student=u)),'[]');
 elsif op not in ('load','init') then raise exception 'denied';
 end if;
 select * into me from cq.players where id=u;
 select array_agg(coalesce(s.stars,0) order by i) into progress
 from generate_series(0,49) i left join cq.scores s on s.player=u and s.level=i;
 return jsonb_build_object('name',me.nickname,'avatar',me.avatar,'skin',me.skin,'owned',me.owned,
    'teacher',me.teacher,'days',me.days,'stars',progress,
    'gold',(select count(*)*10 from cq.scores where player=u)+cardinality(me.days)*5-(cardinality(me.owned)-1)*20);
end $$;
revoke all on function public.codequest(text,jsonb) from public,anon;
grant execute on function public.codequest(text,jsonb) to authenticated;
commit;
