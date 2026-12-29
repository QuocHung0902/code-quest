import { createClient } from '@supabase/supabase-js'
import { url, anon } from './config.js'
import assert from 'node:assert/strict'
const client = () =>
  createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
const pass = crypto.randomUUID()
const prefix = 'cqtest_' + crypto.randomUUID().slice(0, 8)
const email = (i) => prefix + i + '@players.codequest.invalid'
async function rpc(c, op, args = {}) {
  const { data, error } = await c.rpc('codequest', { op, args })
  if (error) throw Error(error.message)
  return data
}
async function login(i, create) {
  const c = client()
  if (create) {
    const { data, error } = await c.functions.invoke('register-player', {
      body: { username: prefix + i, password: pass, name: 'Test ' + i, teacher: !i },
    })
    if (error) throw Error(error.message + ' ' + (await error.context?.text()))
    assert.equal(data.status, 'ok')
  }
  const { error } = await c.auth.signInWithPassword({ email: email(i), password: pass })
  if (error) throw error
  if (create) await rpc(c, 'init', { teacher: !i, name: 'Test ' + i })
  return c
}
console.log('Test records:', prefix)
const t = await login(0, true),
  s = await login(1, true)
await rpc(t, 'create', { title: 'Test' })
const [{ id: room, code }] = await rpc(t, 'rooms')
await rpc(t, 'assign', { room, level: 10, note: 'Test' })
await rpc(s, 'join', { code })
const task = (await rpc(s, 'rooms'))[0].tasks[0].id
await rpc(s, 'win', { level: 10, stars: 2, source: 'print(15+7)', task })
const second = await login(1, false)
assert.equal((await rpc(second, 'load')).stars[10], 2)
const [r] = await rpc(t, 'rooms')
assert.equal(r.members[0].results[r.tasks[0].id].stars, 2)
await assert.rejects(rpc(s, 'assign', { room, level: 20 }), /denied/)
await Promise.all([t, s, second].map((c) => c.auth.signOut({ scope: 'local' })))
console.log('Online integration OK')
