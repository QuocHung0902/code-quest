begin;
alter table cq.entrants add column away int not null default 0, add column pastes int not null default 0, add column last_signal timestamptz;
alter table cq.players add column last_judge timestamptz;
create function cq.samples(s jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(case when value->'hidden'='true'::jsonb then '{"hidden":true}'::jsonb else value end order by n),'[]')
 from jsonb_array_elements(s) with ordinality as x(value,n)
$$;
revoke all on function cq.samples(jsonb) from public,anon,authenticated;

create or replace function cq.classroom(op text, args jsonb default '{}')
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
     if (select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5 < cardinality(me.owned)*20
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
    'look',me.look,'hat',me.hat,'gear',me.gear,'checkins',me.checkins,
    'crystals',cq.crystals((select count(*)::int from cq.scores where player=u),cardinality(me.checkins),me.gear),
    'teacher',me.teacher,'days',me.days,'stars',progress,
    'gold',(select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5-(cardinality(me.owned)-1)*20);
end $$;


create or replace function cq.arena(op text,args jsonb) returns jsonb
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
 if op='signal' and joined and ts<g.ends and g.started is not null and args->>'kind' in ('away','paste') then
   update cq.entrants set away=away+((args->>'kind')='away')::int,
     pastes=pastes+((args->>'kind')='paste')::int, last_signal=ts where game=gid and student=u;
   return 'true';
 end if;
 if op='submit' then
   if not joined then raise exception 'denied'; end if;
   if g.started is null or ts>=g.ends then raise exception 'closed'; end if;
   if idx is null or idx not between 0 and jsonb_array_length(g.problems)-1 or src is null or length(trim(src)) not between 1 and 20000 then raise exception 'invalid'; end if;
   suite:=g.problems->idx->'tests';
if current_setting('cq.internal',true) is distinct from 'judge' then raise exception 'judge_required'; end if;
       if current_setting('cq.phase',true)='prepare' then return suite; end if;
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
         if suite->position_idx->'hidden'='true'::jsonb then
           detail:=detail||jsonb_build_array(jsonb_build_object('passed',passed,'hidden',true));
         else
           detail:=detail||jsonb_build_array(jsonb_build_object('output',item->>'output','error',item->>'error','passed',passed)); end if;
       end loop;
       points:=round(10.0*correct/jsonb_array_length(suite),2);
   insert into cq.bests values(gid,u,idx,points,ts,src)
    on conflict(game,student,problem) do update set score=excluded.score,reached=excluded.reached,source=excluded.source
    where excluded.score>cq.bests.score;
   return jsonb_build_object('auto_score',points,'report',detail);
 elsif op='state' then
   if owner_ok or joined then
     select coalesce(jsonb_agg(jsonb_build_object('name',nickname,'me',student=u,'total',total,
      'signals',case when owner_ok then signals end,'scores',scores,'rank',place,'seconds',elapsed) order by place,nickname),'[]') into board
     from (
       select *,rank() over(order by total desc,elapsed asc nulls last) as place from (
         select e.student,p.nickname,jsonb_build_object('away',max(e.away),'paste',max(e.pastes),'last',max(e.last_signal)) signals,coalesce(sum(b.score),0) as total,
          floor(extract(epoch from (max(b.reached) filter(where b.score>0)-g.started)))::int as elapsed,
          coalesce(jsonb_object_agg(b.problem,b.score) filter(where b.problem is not null),'{}') as scores
         from cq.entrants e join cq.players p on p.id=e.student left join cq.bests b on b.game=e.game and b.student=e.student
         where e.game=gid group by e.student,p.nickname
       ) a
     ) ranked;
   end if;
   return jsonb_build_object('id',gid,'title',g.title,'minutes',g.minutes,'size',jsonb_array_length(g.problems),
    'now',ts,'started',g.started,'ends',g.ends,'joined',joined,'board',coalesce(board,'[]'),
    'problems',case when (owner_ok or (joined and g.started is not null)) and not coalesce((args->>'brief')::boolean,false) then case when owner_ok then g.problems else (select jsonb_agg(jsonb_set(value,'{tests}',cq.samples(value->'tests')) order by n) from jsonb_array_elements(g.problems) with ordinality as x(value,n)) end end);
 end if;
 raise exception 'closed';
end $$;

create function public.judge_submission(actor uuid, payload jsonb, outputs jsonb default null)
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
 if payload ? 'game' then result:=cq.arena('submit',params);
 else result:=cq.classroom('submit',params); end if;
 if outputs is null then
   return (select jsonb_agg(value->>'input' order by n) from jsonb_array_elements(result) with ordinality as x(value,n));
 end if;
 return result;
end $$;
revoke all on function public.judge_submission(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.judge_submission(uuid,jsonb,jsonb) to service_role;
commit;
