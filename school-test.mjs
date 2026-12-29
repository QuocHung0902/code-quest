import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const db = new PGlite()
const people = Array.from({ length: 4 }, () => crypto.randomUUID())
await db.exec(`create schema auth; create role authenticated; create role anon;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
insert into auth.users values ${people.map((p) => "('" + p + "')").join(',')};`)
await db.exec(readFileSync('school.sql', 'utf8'))
await db.exec(readFileSync('supabase/migrations/20261229134637_classroom_grading.sql', 'utf8'))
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
const builtin = (await rpc(2, 'rooms'))[0].tasks[0].id
await rpc(2, 'win', { level: 10, stars: 3, task: builtin, source: 'print(22)' })
const profile = await rpc(2, 'win', { level: 10, stars: 1 })
assert.equal(profile.gold, 15)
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
await rpc(0, 'rotate', { room })
await rpc(0, 'remove', { room, student: people[2] })
assert.deepEqual(await rpc(2, 'rooms'), [])
await assert.rejects(rpc(2, 'join', { code }), /bad_invite/)
await rpc(3, 'leave', { room })
await rpc(0, 'unassign', { room, task: view.tasks[0].id })
assert.deepEqual((await rpc(0, 'rooms'))[0].tasks, [])
await db.close()
console.log('OK: roles, isolation, assignments, scores, revocation')
