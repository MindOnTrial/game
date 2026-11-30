// LOAD TEST: pretends to be many players at once, using the real Supabase database.
// Run it from the game folder:   npm run loadtest
// Options:  --players 200   --no-realtime   --concurrency 50
// It makes one test room (case "loadtest"). Delete test rooms later with supabase/clear_test_data.sql.
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { makeSupabaseStore } from '../src/store/supabase.js'

const args = process.argv.slice(2)
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? Number(args[i + 1]) : def }
const PLAYERS = opt('players', 200)
const CONCURRENCY = opt('concurrency', 50)
const REALTIME = !args.includes('--no-realtime')

const env = Object.fromEntries(readFileSync('.env.production', 'utf8').split('\n')
  .filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.split('=')[0].trim(), l.slice(l.indexOf('=') + 1).trim()]))
const URL = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY
const client = () => createClient(URL, KEY, { auth: { persistSession: false } })
const db = client()
const ROLES = [{ id: 'judge', max: 1 }, { id: 'prosecution', max: 2 }, { id: 'defense', max: 2 }, { id: 'juror', max: 0 }]
const OPTIONS = ['Yes', 'Partly', 'No']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? Math.round(s[Math.floor(s.length * 0.95) - (s.length > 1 ? 1 : 0)]) : 0 }
async function pool(items, fn) {
  const out = []; let i = 0
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) }
  }))
  return out
}
async function timed(fn) {
  const t = Date.now()
  try { const r = await fn(); if (r?.error) throw r.error; return { ok: true, ms: Date.now() - t, data: r?.data } }
  catch (e) { return { ok: false, ms: Date.now() - t, err: e.message || String(e) } }
}
const report = []
const line = (name, results) => {
  const bad = results.filter((r) => !r.ok)
  const msg = `${name}: ${results.length - bad.length} of ${results.length} worked, slowest 5% took over ${p95(results.map((r) => r.ms))} ms`
  report.push(msg); console.log(msg)
  if (bad.length) console.log('   first error:', bad[0].err)
}

console.log(`Load test with ${PLAYERS} pretend players...\n`)
const room = await db.rpc('create_room', { p_case_id: 'loadtest' })
if (room.error) { console.log('Could not make a room:', room.error.message); process.exit(1) }
const { code, host_key: hostKey } = room.data
console.log('Test room:', code)

// 1. Everyone joins at about the same time
const joins = await pool([...Array(PLAYERS).keys()], async (i) => {
  await sleep(Math.random() * 2000)
  return timed(() => db.rpc('join_room', { p_code: code, p_nickname: 'Bot' + (i + 1), p_roles: ROLES }))
})
line('1. Join', joins)
const players = joins.filter((j) => j.ok).map((j) => j.data)
const roleCount = {}
players.forEach((p) => { roleCount[p.role] = (roleCount[p.role] || 0) + 1 })
const rolesOk = roleCount.judge === 1 && roleCount.prosecution <= 2 && roleCount.defense <= 2
const roleMsg = `   Roles: ${JSON.stringify(roleCount)} ${rolesOk ? '(correct)' : '(WRONG)'}`
report.push(roleMsg); console.log(roleMsg)

// 2. Live updates: every player listens for the next card (needs WebSocket, like a real browser)
if (REALTIME) {
  const listeners = []
  const subs = await pool(players, async (p) => {
    const c = client()
    let resolveGot
    const got = new Promise((r) => { resolveGot = r })
    const ok = await new Promise((resolve) => {
      const t = setTimeout(() => resolve(false), 15000)
      c.channel('room_' + code).on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: 'code=eq.' + code },
        (m) => { if (m.new.step === 1) resolveGot(Date.now()) })
        .subscribe((s) => { if (s === 'SUBSCRIBED') { clearTimeout(t); resolve(true) } })
    })
    listeners.push({ c, got })
    return { ok, ms: 0, err: ok ? null : 'could not open a live connection in 15 s' }
  })
  line('2a. Open live connections', subs)
  await sleep(1000)
  const t0 = Date.now()
  await db.rpc('set_step', { p_code: code, p_host_key: hostKey, p_step: 1, p_phase: 'show' })
  const arrivals = await Promise.all(listeners.map(({ got }) => Promise.race([got, sleep(10000).then(() => null)])))
  const res = arrivals.map((t) => (t ? { ok: true, ms: t - t0 } : { ok: false, ms: 10000, err: 'no live update within 10 s (the backup check would still catch it)' }))
  line('2b. Next card arrives live', res)
  await Promise.all(listeners.map(({ c }) => c.removeAllChannels()))
} else {
  await db.rpc('set_step', { p_code: code, p_host_key: hostKey, p_step: 1, p_phase: 'show' })
  const msg = '2. Live connections: skipped (--no-realtime)'
  report.push(msg); console.log(msg)
}

// 3. Everyone votes at about the same time
const votes = await pool(players, async (p) => {
  await sleep(Math.random() * 3000)
  return timed(() => db.rpc('submit_answer', { p_code: code, p_player_id: p.id, p_passport: p.passport, p_step_id: 'vote1', p_value: OPTIONS[Math.floor(Math.random() * 3)] }))
})
line('3. Vote', votes)

// 4. The host counts the votes
const counted = await timed(() => db.from('answers').select('player_id', { count: 'exact' }).eq('room_code', code).eq('step_id', 'vote1'))
const countMsg = `4. Host counts votes: ${counted.ok ? 'saw ' + (counted.data?.length ?? 0) + ' of ' + votes.filter((v) => v.ok).length : 'ERROR ' + counted.err}`
report.push(countMsg); console.log(countMsg)

// 5. Backup checks: every player checks the room every 3 seconds for 30 seconds
const checks = []
await pool(players, async () => {
  await sleep(Math.random() * 3000)
  for (let k = 0; k < 10; k++) {
    checks.push(await timed(() => db.from('rooms').select('step, phase').eq('code', code).maybeSingle()))
    await sleep(3000)
  }
})
line('5. Backup checks (every 3 s)', checks)

// 6. A whole game's worth of answers (8 per player). The host screen must still see every one.
const STEPS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7']
const more = await pool(players, async (p) => {
  for (const s of STEPS) {
    const r = await timed(() => db.rpc('submit_answer', { p_code: code, p_player_id: p.id, p_passport: p.passport, p_step_id: s, p_value: 'x' }))
    if (!r.ok) return r
  }
  return { ok: true, ms: 0 }
})
line('6a. Save a full game of answers', more)
const expected = votes.filter((v) => v.ok).length + more.filter((m) => m.ok).length * STEPS.length
const hostSaw = await new Promise((resolve) => {
  const store = makeSupabaseStore(URL, KEY)
  let stop = () => {}
  const t = setTimeout(() => { stop(); resolve(-1) }, 20000)
  stop = store.watchAnswers(code, (list) => { if (list.length >= expected) { clearTimeout(t); stop(); resolve(list.length) } })
})
const fullMsg = `6b. Host screen sees all answers: ${hostSaw === expected ? hostSaw + ' of ' + expected + ' (correct)' : 'WRONG, saw ' + hostSaw + ' of ' + expected}`
report.push(fullMsg); console.log(fullMsg)

const failed = report.some((l) => l.includes('WRONG') || / (\d+) of (\d+) worked/.test(l) && (() => { const [, a, b] = l.match(/ (\d+) of (\d+) worked/); return a !== b })())
console.log('\n' + (failed ? 'Some steps had problems. See above.' : `All good: the game handled ${PLAYERS} players.`))
console.log(`Test room ${code} can be deleted with supabase/clear_test_data.sql.`)
process.exit(0)
