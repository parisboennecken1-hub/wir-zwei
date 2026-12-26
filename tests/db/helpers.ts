import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { execFileSync } from 'node:child_process'

// Nur die lokale Test-Datenbank, niemals das echte Projekt.
const status = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  }),
) as Record<string, string>
export const url = status.API_URL
export const publishableKey = status.PUBLISHABLE_KEY
export const dbUrl = status.DB_URL
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url)) throw new Error('Tests laufen nur lokal')

const admin = createClient(url, status.SECRET_KEY, { auth: { persistSession: false } })

export function sql(query: string) {
  return execFileSync('psql', [dbUrl, '-X', '-At', '-v', 'ON_ERROR_STOP=1', '-c', query], {
    encoding: 'utf8',
  }).trim()
}

export function anonymous() {
  return createClient(url, publishableKey, { auth: { persistSession: false } })
}

let counter = 0
export async function person(name?: string, mascot = 'birne') {
  const email = `test-${process.pid}-${Date.now()}-${counter++}@example.com`
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw error
  const client = anonymous()
  const { error: failed } = await client.auth.verifyOtp({
    email, token: data.properties.email_otp, type: 'email',
  })
  if (failed) throw failed
  if (name) await call(client, 'save_profile', { p_name: name, p_mascot: mascot })
  return { client, id: data.user.id, email }
}

// oxlint-disable-next-line typescript/no-explicit-any
export async function call(client: SupabaseClient, name: string, args = {}): Promise<any> {
  const { data, error } = await client.rpc(name, args)
  if (error) throw new Error(`${name}: ${error.message}`)
  return data
}

export async function couple() {
  const [a, b] = await Promise.all([person('Ana', 'birne'), person('Đorđe', 'birne')])
  const { code } = await call(a.client, 'create_invite')
  await call(b.client, 'redeem_invite', { p_code: code })
  return { a, b }
}
