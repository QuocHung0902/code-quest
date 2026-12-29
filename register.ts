// Supabase Edge Function. Only Supabase Auth stores the password.
import { createClient } from 'npm:@supabase/supabase-js@2'
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  const reply = (status: string) => Response.json({ status }, { headers })
  if (req.method !== 'POST') return reply('invalid')
  try {
    const { username, password, name, teacher } = await req.json()
    if (
      typeof username !== 'string' ||
      !/^[a-z0-9_]{4,24}$/.test(username) ||
      typeof password !== 'string' ||
      password.length < 10 ||
      new TextEncoder().encode(password).length > 72 ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 16 ||
      typeof teacher !== 'boolean'
    )
      return reply('invalid')
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    )
    const slot = await admin.rpc('cq_signup_slot')
    if (!slot.data) return reply(slot.error ? 'unavailable' : 'busy')
    const { data, error } = await admin.auth.admin.createUser({
      email: username + '@players.codequest.invalid',
      password,
      email_confirm: true,
      user_metadata: { name, teacher },
    })
    if (error)
      return reply(
        error.status === 422 || error.code === 'email_exists' ? 'unavailable_name' : 'unavailable',
      )
    return reply(data.user ? 'ok' : 'unavailable')
  } catch {
    return reply('invalid')
  }
})
