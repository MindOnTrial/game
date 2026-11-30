import { parseCsv } from './csv.js'

// Mini games that players play on their own device. More are added in later builds.
const GAMES = ['stoplight', 'nowlater', 'feedback']

// The activity column holds a game name and a mode, like "stoplight alone".
function activityOf(r) {
  const [game = '', mode = ''] = (r.activity || '').toLowerCase().trim().split(/\s+/)
  return { game, mode }
}

// Turns Case File rows into one object the game can use.
// All case text lives in the Case File, never in the code.
export function buildCase(rows) {
  const info = rows.find((r) => r.type === 'case') || {}
  const roles = rows
    .filter((r) => r.type === 'role')
    .map((r) => ({
      id: r.id,
      name: r.title || r.id,
      instructions: r.text,
      max: Number(r.max_players) || 0, // 0 means no limit
    }))
  const steps = rows
    .filter((r) => r.type === 'step')
    .map((r) => {
      const prompts = {}
      for (const key of Object.keys(r)) {
        if (key.startsWith('prompt_') && r[key]) prompts[key.slice(7)] = r[key]
      }
      return {
        id: r.id,
        act: r.act,
        lens: r.lens,
        kind: GAMES.includes(activityOf(r).game) && activityOf(r).mode !== 'compare' ? 'game' : r.lens === 'vote' ? 'vote' : 'card',
        activity: activityOf(r),
        brain: r.brain ? r.brain.split('|').map((b) => b.trim().toLowerCase()).filter(Boolean) : [],
        title: r.title,
        text: r.text,
        options: r.options ? r.options.split('|').map((o) => o.trim()).filter(Boolean) : [],
        prompts,
        shiftFrom: r.shift_from || '',
        backup: r.backup || '',
        sources: r.sources,
      }
    })
  return {
    id: info.id,
    title: info.title,
    summary: info.text,
    status: info.status,
    roles,
    steps,
  }
}

export async function listCases() {
  const res = await fetch('cases/cases.json', { cache: 'no-store' })
  if (!res.ok) throw new Error('Could not load the list of cases.')
  return res.json()
}

const cache = {}
export async function loadCase(caseId) {
  if (cache[caseId]) return cache[caseId]
  const list = await listCases()
  const entry = list.find((c) => c.id === caseId)
  if (!entry) throw new Error('This case was not found: ' + caseId)
  const res = await fetch(entry.url, { cache: 'no-store' })
  if (!res.ok) throw new Error('Could not load the Case File.')
  const data = buildCase(parseCsv(await res.text()))
  cache[caseId] = data
  return data
}
