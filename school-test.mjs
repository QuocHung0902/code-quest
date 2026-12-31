import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const people = Array.from({ length: 10 }, () => crypto.randomUUID())
await db.exec(`create schema auth; create role authenticated; create role anon; create role service_role;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
insert into auth.users values ${people.map((p) => "('" + p + "')").join(',')};`)
await db.exec(readFileSync('school.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261229134637_classroom_grading.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261229135635_python_test_suites.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261230122444_quest_rewards.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261230124525_live_competitions.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261230125407_server_judge.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261230130411_submission_review.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261231135934_robot_equipment.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20261231140649_team_raids.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20261231144043_team_tournaments.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20261231152328_championship.sql','utf8'))
await db.exec(readFileSync('supabase/migrations/20261231155725_interclass.sql','utf8'))
await db.exec('set role anon')
await assert.rejects(db.query("select public.codequest('load')"), /permission denied/)
await db.exec('set role authenticated')
await assert.rejects(db.query('select * from cq.players'), /permission denied/)
async function rpc(i, op, args = {}) {
  await db.query("select set_config('test.uid',$1,false)", [people[i]])
  return (await db.query('select public.codequest($1,$2::jsonb) as result', [op, JSON.stringify(args)]))
    .rows[0].result
}
for (let i = 0; i < 4; i++) await rpc(i, 'init', { name: 'User' + i, teacher: i < 2 })
await rpc(0, 'create', { title: '7A' })
const [{ id: room, code }] = await rpc(0, 'rooms')
await assert.rejects(rpc(1, 'assign', { room, level: 10 }), /denied/)
await assert.rejects(rpc(2, 'create', { title: 'abc' }), /denied/)
await assert.rejects(rpc(2, 'win', { level: 10, stars: 3 }), /locked/)
await rpc(0, 'assign', { room, level: 10, note: 'Nộp bài' })
for (let i of [2, 3]) await rpc(i, 'join', { code })
async function duel(i, op, params = {}) {
  await db.query("select set_config('test.uid',$1,false)", [people[i]])
  return (
    await db.query('select public.contest($1,$2::jsonb) as result', [
      op,
      JSON.stringify({ room, ...params }),
    ])
  ).rows[0].result
}
async function raid(i,op,args={}){
 if(op==='join'||op==='cup_join')await new Promise(resolve=>setTimeout(resolve,5))
 await db.query("select set_config('test.uid',$1,false)",[people[i]])
 return (await db.query('select public.team_raid($1,$2::jsonb) as r',[op,JSON.stringify({room,...args})])).rows[0].r
}
async function raidJudge(i,g,outputs,slot=i-2,classId=room){
 await db.query("select set_config('test.uid',$1,false)",[people[i]])
 await db.exec('set role service_role')
 try{
  return (await db.query('select public.judge_submission($1,$2,$3) as r',[people[i],
   JSON.stringify({game:g,room:classId,index:slot,source:'print(0)'}),
   outputs&&JSON.stringify(outputs.map(output=>({output,error:''})))])).rows[0].r
 }finally{await db.exec('set role authenticated').catch(e=>{if(e.code!=='25P02')throw e})}
}
const raidGold=(await rpc(2,'load')).gold
for(let round=0;round<2;round++){
 const game=await raid(2,'create',{boss:0})
 await assert.rejects(raid(1,'state',{game}),/denied/)
 await assert.rejects(raid(2,'start',{game}),/size/)
 await raid(3,'join',{game})
 await raid(0,'start',{game})
 await assert.rejects(raid(2,'submit',{game}),/judge_required/)
 await assert.rejects(raid(2,'help',{game,slot:0}),/unavailable/)
 await raid(3,'help',{game,slot:0})
 await assert.rejects(raid(3,'help',{game,slot:0}),/unavailable/)
 if(!round)assert.equal((await raidJudge(2,game,null)).length,4)
 const bad=['0','0','0','0']
 await raidJudge(2,game,bad)
 assert.equal((await raid(0,'state',{game})).hp,100)
 await raidJudge(2,game,bad)
 assert.equal((await raid(0,'state',{game})).hp,80)
 assert.equal((await raidJudge(2,game,['5','-4','0','32'])).auto_score,10)
 await assert.rejects(raidJudge(2,game,bad),/closed/)
 await raidJudge(3,game,['CHAN','LE','CHAN','LE'])
 assert.equal((await raid(0,'state',{game})).phase,'won')
 assert.equal((await rpc(2,'load')).gold,raidGold+10)
}
for(let i=4;i<7;i++){
 await rpc(i,'init',{name:'Squad'+i,teacher:false})
 await rpc(i,'join',{code})
}
const setup={boss:0,title:'Python',minutes:1,seats:2}
await assert.rejects(raid(2,'cup_create',setup),/denied/)
const cup=await raid(0,'cup_create',setup)
const standings=()=>raid(0,'cup_state',{cup})
await assert.rejects(raid(1,'cup_state',{cup}),/denied/)
await raid(2,'cup_team',{cup,name:'A'})
await raid(4,'cup_team',{cup,name:'B'})
const [alpha,beta]=(await standings()).teams.map(t=>t.id)
await assert.rejects(raid(0,'cup_start',{cup}),/teams/)
await assert.rejects(raid(2,'cup_join',{cup,game:beta}),/already/)
await assert.rejects(raid(3,'join',{game:alpha}),/denied/)
await raid(3,'cup_join',{cup,game:alpha})
await raid(5,'cup_join',{cup,game:beta})
await assert.rejects(raid(2,'cup_start',{cup}),/denied/)
await raid(0,'cup_start',{cup})
await raidJudge(4,beta,['5','-4','0','32'],0)
assert.equal((await standings()).teams[0].name,'B')
const running=await standings()
assert.equal(Date.parse(running.ends)-Date.parse(running.started),60000)
await db.exec("reset role; update cq.cups set ends=now()-interval '1 second'; set role authenticated")
assert.equal((await standings()).phase,'closed')
await assert.rejects(raidJudge(2,alpha,['5','-4','0','32']),/closed/)
await db.exec("reset role; update cq.cups set ends=now()+interval '1 minute'; set role authenticated")
await raid(0,'cup_end',{cup})
await assert.rejects(raidJudge(2,alpha,['5','-4','0','32']),/closed/)
assert.equal((await standings()).phase,'closed')
console.log('PASS class tournaments, balanced teams, ranking, server timeout and early finish')
const full=await raid(0,'create',{boss:1})
for(let i=2;i<6;i++)await raid(i,'join',{game:full})
await assert.rejects(raid(6,'join',{game:full}),/full/)
await raid(0,'start',{game:full})
const suites=[[{"input":"2\n3","expected":"5"},{"input":"-9\n5","expected":"-4"},{"input":"0\n0","expected":"0"},{"input":"15\n17","expected":"32"}],[{"input":"0","expected":"CHAN"},{"input":"-7","expected":"LE"},{"input":"12","expected":"CHAN"},{"input":"5","expected":"LE"}],[{"input":"65","expected":"0 1 5"},{"input":"3600","expected":"1 0 0"},{"input":"7329","expected":"2 2 9"},{"input":"0","expected":"0 0 0"}],[{"input":"1","expected":"1"},{"input":"8","expected":"16"},{"input":"9","expected":"25"},{"input":"0","expected":"0"}]]
for(let i=2;i<6;i++)await raidJudge(i,full,suites[i-2].map(t=>t.expected))
assert.equal((await raid(0,'state',{game:full})).phase,'won')
{
await db.exec('begin')
for(let i=7;i<10;i++){
 await rpc(i,'init',{name:'User'+i,teacher:false})
 await rpc(i,'join',{code})
}
const series=await raid(0,'cup_create',{...setup,multi:true})
const board=()=>raid(0,'cup_state',{cup:series})
for(let i=2;i<10;i+=2){
 const name='Team'+i
 await raid(i,'cup_team',{cup:series,name})
 await raid(i+1,'cup_join',{cup:series,game:(await board()).teams.find(t=>t.name===name).id})
}
await raid(0,'cup_start',{cup:series})
const groups=(await board()).teams
assert.deepEqual(groups.map(t=>t.pool),[1,1,2,2])
await db.exec('savepoint check_error')
await assert.rejects(raid(2,'cup_next',{cup:series,stage:1}),/closed/)
await db.exec('rollback to savepoint check_error')
for(let i=2;i<10;i+=2)await raidJudge(i,groups.find(t=>t.name==='Team'+i).id,['5','-4','0','32'],0)
await raid(0,'cup_next',{cup:series,stage:1})
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_next',{cup:series,stage:1}),/closed/)
await db.exec('rollback to savepoint check_error')
await db.exec('savepoint check_error')
await assert.rejects(raidJudge(3,groups.find(t=>t.name==='Team2').id,['CHAN','LE','CHAN','LE']),/closed/)
await db.exec('rollback to savepoint check_error')
assert.equal((await board()).teams.filter(t=>t.leg===2).length,4)
await raid(0,'cup_next',{cup:series,stage:2})
const finals=(await board()).teams.filter(t=>t.leg===3)
assert.equal(finals.length,2)
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_award',{cup:series,stage:3}),/empty_final/)
await db.exec('rollback to savepoint check_error')
const winner=Number(finals[1].name.slice(4))
const beforePrize=(await rpc(winner,'load')).gold
await raidJudge(winner,finals[1].id,["YES","NO","NO","YES"],0)
await raid(0,'cup_award',{cup:series,stage:3})
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_award',{cup:series,stage:3}),/closed/)
await db.exec('rollback to savepoint check_error')
assert.equal((await rpc(winner,'load')).gold,beforePrize+50)
assert.deepEqual((await board()).teams.filter(t=>t.medal).map(t=>t.medal),[1,2,3,3])
console.log('PASS multi-round tournament, advancement, locked old rounds and unique medal payouts')

await db.exec('rollback')
}
{
await db.exec('begin')
await rpc(1,'create',{title:'8B'})
const [guestClass]=await rpc(1,'rooms')
const guestRaid=(i,op,params={})=>raid(i,op,{room:guestClass.id,...params})
for(let i=6;i<10;i++){
 if(i>6)await rpc(i,'init',{name:'User'+i,teacher:false})
 await rpc(i,'join',{code:guestClass.code})
}
const series=await raid(0,'cup_create',{...setup,inter:true})
await raid(0,'cup_invite',{cup:series,code:guestClass.code})
assert.equal((await guestRaid(1,'cup_inbox'))[0].id,series)
assert.equal((await guestRaid(6,'cup_list')).length,0)
await db.exec('savepoint blocked')
await assert.rejects(guestRaid(6,'cup_reply',{cup:series,accept:true}),/denied/)
await db.exec('rollback to savepoint blocked')
await guestRaid(1,'cup_reply',{cup:series,accept:true})
assert.equal((await guestRaid(6,'cup_list'))[0].id,series)
await db.exec('savepoint blocked')
await assert.rejects(guestRaid(1,'cup_start',{cup:series}),/denied/)
await db.exec('rollback to savepoint blocked')
const board=()=>raid(0,'cup_state',{cup:series})
for(let i=2;i<10;i+=2){
 const name='Team'+i
 await (i>=6?guestRaid:raid)(i,'cup_team',{cup:series,name})
 await (i>=6?guestRaid:raid)(i+1,'cup_join',{cup:series,game:(await board()).teams.find(t=>t.name===name).id})
}
assert.equal((await board()).teams.filter(t=>!t.local&&t.players==='Đội khách').length,2)
await raid(0,'cup_start',{cup:series})
const groups=(await board()).teams
assert.deepEqual(groups.map(t=>t.pool),[1,1,2,2])
await db.exec('savepoint check_error')
await assert.rejects(raid(2,'cup_next',{cup:series,stage:1}),/closed/)
await db.exec('rollback to savepoint check_error')
for(let i=2;i<10;i+=2)await raidJudge(i,groups.find(t=>t.name==='Team'+i).id,['5','-4','0','32'],0,i>=6?guestClass.id:room)
await raid(0,'cup_next',{cup:series,stage:1})
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_next',{cup:series,stage:1}),/closed/)
await db.exec('rollback to savepoint check_error')
await db.exec('savepoint check_error')
await assert.rejects(raidJudge(3,groups.find(t=>t.name==='Team2').id,['CHAN','LE','CHAN','LE']),/closed/)
await db.exec('rollback to savepoint check_error')
assert.equal((await board()).teams.filter(t=>t.leg===2).length,4)
await raid(0,'cup_next',{cup:series,stage:2})
const finals=(await board()).teams.filter(t=>t.leg===3)
assert.equal(finals.length,2)
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_award',{cup:series,stage:3}),/empty_final/)
await db.exec('rollback to savepoint check_error')
const winner=Number(finals[1].name.slice(4))
const beforePrize=(await rpc(winner,'load')).gold
await raidJudge(winner,finals[1].id,["YES","NO","NO","YES"],0,winner>=6?guestClass.id:room)
await raid(0,'cup_award',{cup:series,stage:3})
await db.exec('savepoint check_error')
await assert.rejects(raid(0,'cup_award',{cup:series,stage:3}),/closed/)
await db.exec('rollback to savepoint check_error')
assert.equal((await rpc(winner,'load')).gold,beforePrize+50)
assert.deepEqual((await board()).teams.filter(t=>t.medal).map(t=>t.medal),[1,2,3,3])

const tables=await guestRaid(6,'cup_school')
assert.equal(tables[0].rows.length,2)
assert.equal(tables[0].history[0].name,'Team'+winner)
assert.equal(tables[0].rows.reduce((sum,t)=>sum+t.points,0),10)
await db.exec('rollback')
console.log('PASS invitation, cross-class judging, medals, school totals and history')
}
const lost=await raid(4,'create',{boss:2})
await raid(5,'join',{game:lost})
await raid(4,'start',{game:lost})
const beforeLoss=(await rpc(4,'load')).gold
for(let i=0;i<5;i++)await raidJudge(4,lost,['?','?','?','?'],0)
assert.equal((await raid(4,'state',{game:lost})).phase,'lost')
assert.equal((await rpc(4,'load')).gold,beforeLoss)
for(let i=4;i<7;i++)await rpc(i,'leave',{room})
console.log('PASS four students, room limit, defeat without reward')
console.log('PASS team guards, shared damage, access, server grading and one reward per Boss')
const spec = {
  title: 'Python',
  minutes: 5,
  problems: [
    { caption: 'X', instructions: 'Test', starter: '', tests: [{ input: '2', expected: '4',hidden:true }] },
  ],
}
await assert.rejects(duel(2, 'create', spec), /denied/)
const game = await duel(0, 'create', spec)
await assert.rejects(duel(1, 'state', { game }), /denied/)
await assert.rejects(duel(2, 'start', { game }), /denied/)
await duel(2, 'join', { game })
const entry = { game, index: 0, source: 'print(4)', attempts: [{ output: '4', error: '' }] }
assert.equal((await duel(2, 'state', { game })).problems, null)
await assert.rejects(duel(2, 'submit', entry), /closed/)
await duel(0, 'start', { game })
await assert.rejects(duel(3, 'submit', entry), /denied/)
await duel(3, 'join', { game })
await assert.rejects(duel(2,'submit',entry),/judge_required/)
assert.deepEqual((await duel(2,'state',{game})).problems[0].tests,[{hidden:true}])
await duel(2,'signal',{game,kind:'away'})
assert.equal((await duel(0,'state',{game})).board.find(r=>r.name==='User2').signals.away,1)
await duel(2,'state',{game})
assert.equal((await trusted(entry.attempts,{...entry,room})).auto_score,10)
await trusted([{output:'0',error:''}],{...entry,room})
await assert.rejects(duel(2,'history',{game}),/denied/)
await assert.rejects(duel(1,'history',{game}),/denied/)
assert.deepEqual((await duel(0,'history',{game})).map(x=>x.score),[0,10])
const board = (await duel(3, 'state', { game })).board
assert.equal(board[0].signals,null)
assert.equal(board[0].total, 10)
assert.equal(board[1].rank, 2)
assert.equal(board[1].me, true)
await duel(0, 'end', { game })
await assert.rejects(duel(2, 'submit', entry), /closed/)
await assert.rejects(duel(0, 'start', { game }), /closed/)
console.log('PASS arena permissions, clock, best score, standings')

const builtin = (await rpc(2, 'rooms'))[0].tasks[0].id
await rpc(2, 'win', { level: 10, stars: 3, task: builtin, source: 'print(22)' })
const profile = await rpc(2, 'win', { level: 10, stars: 1 })
assert.equal(profile.gold, 35)
assert.equal(profile.stars[10], 3)
assert.equal((await rpc(2, 'rooms'))[0].members.length, 1)
assert.deepEqual(await rpc(1, 'rooms'), [])
const [view] = await rpc(0, 'rooms')
assert.equal(view.members.length, 2)
assert.equal(view.members[0].results[view.tasks[0].id].stars, 3)
assert.deepEqual(view.members[1].results, {})
await rpc(0, 'custom', { room, caption: 'Test', instructions: 'Solve', starter: 'print(2)' })
const task = (await rpc(2, 'rooms'))[0].tasks.find((x) => x.caption).id
const student = people[2]
await rpc(2, 'submit', { task, source: 'print(3)' })
const old = await rpc(0, 'read_code', { task, student })
assert.equal(old.source, 'print(3)')
await assert.rejects(rpc(1, 'read_code', { task, student }), /denied/)
await assert.rejects(rpc(3, 'read_code', { task, student }), /denied/)
await assert.rejects(rpc(3, 'grade', { task, student, grade: 6 }), /denied/)
await rpc(2, 'submit', { task, source: 'print(4)' })
await assert.rejects(rpc(0, 'grade', { task, student, grade: 6, submitted: old.submitted }), /changed/)
const { submitted } = await rpc(0, 'read_code', { task, student })
await assert.rejects(rpc(0, 'grade', { task, student, grade: 11, submitted }), /bad_mark/)
await rpc(0, 'grade', { task, student, grade: 8.5, feedback: 'Good', submitted })
await assert.rejects(rpc(2, 'submit', { task, source: 'print(1)' }), /graded/)
assert.equal((await rpc(2, 'rooms'))[0].members[0].results[task].grade, 8.5)
await db.exec("reset role; update cq.tasks set due_at=now()-interval '1 minute'; set role authenticated")
await assert.rejects(rpc(3, 'submit', { task, source: 'print(0)' }), /expired/)
await assert.rejects(
  rpc(3, 'win', { task: builtin, level: 10, stars: 3, source: 'print(0)' }),
  /expired/,
)
await rpc(0, 'deadline', { task, due: null })
await rpc(3, 'submit', { task, source: 'print(0)' })
await rpc(0, 'unassign', { room, task })
const tests = ['4', '0', '6'].map((expected) => ({ input: '2', expected }))
const custom = { room, caption: 'Triple', instructions: 'Example', tests }
await assert.rejects(rpc(0, 'custom', { ...custom, tests: Array(11).fill(tests[0]) }), /bad_tests/)
tests[0].hidden=true
await rpc(0, 'custom', custom)
const auto = (await rpc(2, 'rooms'))[0].tasks.find((t) => t.caption === 'Triple').id
const send = { task: auto, source: 'print(4)', grade: 10 }
await assert.rejects(rpc(2, 'submit', send), /judge_required/)
const attempts = ['4\n', '0', '6'].map((output) => ({ output, error: '' }))
attempts[2].error = 'timeout'
assert.deepEqual((await rpc(2,'rooms'))[0].tasks.find(t=>t.id===auto).tests[0],{hidden:true})
await assert.rejects(rpc(2,'submit',{...send,attempts}),/judge_required/)
await assert.rejects(db.query("select public.judge_submission(null,'{}')"),/permission denied/)
async function trusted(list,payload=send){
 await db.query("select set_config('test.uid',$1,false)",[people[2]])
 await db.exec('set role service_role')
 try{return (await db.query('select public.judge_submission($1,$2,$3) as r',[people[2],JSON.stringify(payload),list && JSON.stringify(list)])).rows[0].r}
 finally{await db.exec('set role authenticated')}
}
await new Promise(resolve=>setTimeout(resolve,2100))
assert.equal((await trusted(null)).length,3)
const result = await trusted(attempts)
assert.deepEqual(result.report[0],{hidden:true,passed:true})
assert.equal(result.auto_score, 6.67)
assert.deepEqual(
  result.report.map((t) => t.passed),
  [true, true, false],
)
attempts[2].error = ''
assert.equal((await trusted(attempts)).auto_score, 10)
assert.equal((await duel(0,'history',{task:auto})).length,2)
await assert.rejects(duel(2,'history',{task:auto}),/denied/)
const review = await rpc(0, 'read_code', { task: auto, student })
assert.equal(review.report[2].passed, true)
await rpc(0, 'grade', { task: auto, student, submitted: review.submitted, grade: 9 })
await assert.rejects(trusted(attempts), /graded/)
await rpc(0, 'unassign', { room, task: auto })
await rpc(0, 'rotate', { room })
await rpc(0, 'remove', { room, student: people[2] })
assert.deepEqual(await rpc(2, 'rooms'), [])
await assert.rejects(rpc(2, 'join', { code }), /bad_invite/)
await rpc(3, 'leave', { room })
await rpc(0, 'unassign', { room, task: view.tasks[0].id })
assert.deepEqual((await rpc(0, 'rooms'))[0].tasks, [])
assert.deepEqual((await rpc(1,'upgrade',{slot:0,rank:1})).equipment,[1,0,0])
assert.deepEqual((await rpc(1,'upgrade',{slot:0,rank:1})).equipment,[1,0,0])
await assert.rejects(rpc(1,'upgrade',{slot:2,rank:1}),/cores/)
await assert.rejects(rpc(1,'upgrade',{slot:1,rank:3}),/invalid_item/)
await assert.rejects(rpc(1,'upgrade',{slot:3,rank:1}),/invalid_item/)
assert.deepEqual((await rpc(0,'load')).equipment,[0,0,0])
const first = await rpc(1, 'checkin')
assert.equal(first.gold, 5)
assert.equal(first.crystals, 1)
assert.equal(first.stars.length, 80)
assert.deepEqual(await rpc(1, 'checkin'), first)
await assert.rejects(rpc(1, 'redeem', { hat: 2 }), /crystals/)
await assert.rejects(rpc(1, 'profile', { hat: 2 }), /invalid_item/)
const bought = await rpc(1, 'redeem', { hat: 1 })
assert.equal(bought.crystals, 0)
assert.deepEqual(await rpc(1, 'redeem', { hat: 1 }), bought)
assert.equal((await rpc(1, 'profile', { look: 71 })).look, 71)
await assert.rejects(rpc(1, 'win', { level: 51, stars: 3 }), /locked/)
assert.equal((await rpc(1, 'win', { level: 50, stars: 3 })).crystals, 3)
assert.equal((await rpc(1, 'win', { level: 50, stars: 3 })).crystals, 3)
await assert.rejects(rpc(1, 'win', { level: 1, stars: 3 }), /locked/)
for (let level = 51; level < 80; level++) await rpc(1, 'win', { level, stars: 3 })
assert.equal((await rpc(1, 'load')).crystals, 15)
for(let rank=1;rank<=5;rank++)await rpc(1,'upgrade',{slot:1,rank})
await assert.rejects(rpc(1,'upgrade',{slot:1,rank:6}),/invalid_item/)
assert.deepEqual((await rpc(1,'load')).equipment,[1,5,0])
await db.close()
console.log('OK: roles, isolation, assignments, scores, revocation')
