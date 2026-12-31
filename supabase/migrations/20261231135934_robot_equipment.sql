begin;
alter table cq.players add column equipment int[] not null default '{0,0,0}'
  check (array_dims(equipment)='[1:3]' and array_position(equipment,null) is null and 0<=all(equipment) and 5>=all(equipment));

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
    'look',me.look,'hat',me.hat,'gear',me.gear,'equipment',me.equipment,'checkins',me.checkins,
    'crystals',cq.crystals((select count(*)::int from cq.scores where player=u),cardinality(me.checkins),me.gear),
    'teacher',me.teacher,'days',me.days,'stars',progress,
    'gold',(select count(*)*10 from cq.scores where player=u)+(cardinality(me.days)+cardinality(me.checkins))*5-(cardinality(me.owned)-1)*20);
end $$;
commit;
