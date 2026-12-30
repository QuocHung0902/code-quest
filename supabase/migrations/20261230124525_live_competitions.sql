begin;
create table cq.matches(
 id uuid primary key default gen_random_uuid(),
 room uuid not null references cq.rooms on delete cascade,
 title text not null check(length(trim(title)) between 1 and 70),
 minutes int not null check(minutes between 1 and 180),
 problems jsonb not null check(jsonb_array_length(problems) between 1 and 5),
 created timestamptz not null default clock_timestamp(),
 started timestamptz, ends timestamptz,
 unique(id,room)
);
create index matches_room on cq.matches(room,created desc);
create table cq.entrants(
 game uuid, room uuid, student uuid, primary key(game,student),
 foreign key(game,room) references cq.matches(id,room) on delete cascade,
 foreign key(room,student) references cq.members on delete cascade
);
create index entrants_room on cq.entrants(room,student);
create table cq.bests(
 game uuid, student uuid, problem int check(problem between 0 and 4),
 score numeric(4,2) not null check(score between 0 and 10),
 reached timestamptz not null, source text not null,
 primary key(game,student,problem),
 foreign key(game,student) references cq.entrants on delete cascade
);
alter table cq.matches enable row level security;
alter table cq.entrants enable row level security;
alter table cq.bests enable row level security;
revoke all on cq.matches,cq.entrants,cq.bests from anon,authenticated,public;
create function cq.arena(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid();
 rid uuid:=(args->>'room')::uuid;
 gid uuid:=(args->>'game')::uuid;
 idx int:=(args->>'index')::int;
 owner_ok boolean;
 joined boolean;
 g cq.matches;
 ts timestamptz;
 problems jsonb:=args->'problems';
 prob jsonb;
 suite jsonb;
 attempts jsonb:=args->'attempts';
 detail jsonb:='[]';
 item jsonb;
 correct int:=0;
 passed boolean;
 points numeric;
 position_idx int;
 src text:=args->>'source';
 board jsonb;
begin
 if u is null then raise exception 'denied'; end if;
 owner_ok:=exists(select from cq.rooms where id=rid and owner=u);
 if not owner_ok and not exists(select from cq.members where room=rid and student=u) then raise exception 'denied'; end if;
 if op='list' then
   return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'minutes',minutes,'size',jsonb_array_length(m.problems),
   'state',case when ends<=now() then 'done' when started is null then 'waiting' else 'live' end)
   order by created desc) from cq.matches m where room=rid),'[]');
 end if;
 if op='create' then
   if not owner_ok then raise exception 'denied'; end if;
   if jsonb_typeof(problems) is distinct from 'array' or jsonb_array_length(problems) not between 1 and 5 or length(problems::text)>550000 then raise exception 'invalid'; end if;
   for prob in select value from jsonb_array_elements(problems) loop
     suite:=prob->'tests';
     if jsonb_typeof(prob->'caption') is distinct from 'string' or length(prob->>'caption') not between 1 and 120
       or jsonb_typeof(prob->'instructions') is distinct from 'string' or length(prob->>'instructions') not between 1 and 5000
       or jsonb_typeof(prob->'starter') is distinct from 'string' or length(prob->>'starter')>10000
       or jsonb_typeof(suite) is distinct from 'array' or jsonb_array_length(suite) not between 1 and 10 then raise exception 'invalid'; end if;
     for item in select value from jsonb_array_elements(suite) loop
       if jsonb_typeof(item->'input') is distinct from 'string' or length(item->>'input')>4000
        or jsonb_typeof(item->'expected') is distinct from 'string' or length(item->>'expected')>5000 then raise exception 'invalid'; end if;
     end loop;
   end loop;
   insert into cq.matches(room,title,minutes,problems) values(rid,trim(args->>'title'),(args->>'minutes')::int,problems) returning id into gid;
   return to_jsonb(gid);
 end if;
 if op in ('start','end') then
   if not owner_ok then raise exception 'denied'; end if;
   select * into g from cq.matches where id=gid and room=rid for update;
 else
   select * into g from cq.matches where id=gid and room=rid for share;
 end if;
 if g.id is null then raise exception 'denied'; end if;
 ts:=clock_timestamp();
 if op='start' and g.started is null and g.ends is null then
   update cq.matches set started=ts,ends=ts+make_interval(mins=>g.minutes) where id=gid;
   return 'true';
 elsif op='end' and (g.ends is null or ts<g.ends) then
   update cq.matches set ends=ts where id=gid;
   return 'true';
 elsif op='join' and not owner_ok then
   if ts>=g.ends then raise exception 'closed'; end if;
   insert into cq.entrants values(gid,rid,u) on conflict do nothing;
   return 'true';
 end if;
 joined:=exists(select from cq.entrants where game=gid and student=u);
 if op='submit' then
   if not joined then raise exception 'denied'; end if;
   if g.started is null or ts>=g.ends then raise exception 'closed'; end if;
   if idx is null or idx not between 0 and jsonb_array_length(g.problems)-1 or src is null or length(trim(src)) not between 1 and 20000 then raise exception 'invalid'; end if;
   suite:=g.problems->idx->'tests';
if jsonb_typeof(attempts) is distinct from 'array' or jsonb_array_length(attempts)<>jsonb_array_length(suite)
         then raise exception 'bad_tests'; end if;
       for position_idx in 0..jsonb_array_length(suite)-1 loop
         item:=attempts->position_idx;
         if jsonb_typeof(item->'output') is distinct from 'string' or length(item->>'output')>5000
           or jsonb_typeof(item->'error') is distinct from 'string' or length(item->>'error')>600
           then raise exception 'bad_tests'; end if;
         passed:=(item->>'error')='' and
           rtrim(replace(item->>'output',E'\r\n',E'\n'),E' \t\r\n')=
           rtrim(replace(suite->position_idx->>'expected',E'\r\n',E'\n'),E' \t\r\n');
         if passed then correct:=correct+1; end if;
         detail:=detail||jsonb_build_array(jsonb_build_object('output',item->>'output','error',item->>'error','passed',passed));
       end loop;
       points:=round(10.0*correct/jsonb_array_length(suite),2);
   insert into cq.bests values(gid,u,idx,points,ts,src)
    on conflict(game,student,problem) do update set score=excluded.score,reached=excluded.reached,source=excluded.source
    where excluded.score>cq.bests.score;
   return jsonb_build_object('auto_score',points,'report',detail);
 elsif op='state' then
   if owner_ok or joined then
     select coalesce(jsonb_agg(jsonb_build_object('name',nickname,'me',student=u,'total',total,
      'scores',scores,'rank',place,'seconds',elapsed) order by place,nickname),'[]') into board
     from (
       select *,rank() over(order by total desc,elapsed asc nulls last) as place from (
         select e.student,p.nickname,coalesce(sum(b.score),0) as total,
          floor(extract(epoch from (max(b.reached) filter(where b.score>0)-g.started)))::int as elapsed,
          coalesce(jsonb_object_agg(b.problem,b.score) filter(where b.problem is not null),'{}') as scores
         from cq.entrants e join cq.players p on p.id=e.student left join cq.bests b on b.game=e.game and b.student=e.student
         where e.game=gid group by e.student,p.nickname
       ) a
     ) ranked;
   end if;
   return jsonb_build_object('id',gid,'title',g.title,'minutes',g.minutes,'size',jsonb_array_length(g.problems),
    'now',ts,'started',g.started,'ends',g.ends,'joined',joined,'board',coalesce(board,'[]'),
    'problems',case when (owner_ok or (joined and g.started is not null)) and not coalesce((args->>'brief')::boolean,false) then g.problems end);
 end if;
 raise exception 'closed';
end $$;
revoke all on function cq.arena(text,jsonb) from public,anon;
grant execute on function cq.arena(text,jsonb) to authenticated;
create function public.contest(op text,args jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select cq.arena(op,args)
$$;
revoke all on function public.contest(text,jsonb) from public,anon;
grant execute on function public.contest(text,jsonb) to authenticated;
commit;
