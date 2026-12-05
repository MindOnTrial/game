import { parseCsv } from './csv.js'

// Mini games that players play on their own device. More are added in later builds.
const GAMES = ['stoplight', 'nowlater', 'feedback', 'anchor', 'ruling']

const splitList = (v) => (v ? v.split('|').map((x) => x.trim()).filter(Boolean) : [])

function rangeOf(v) {
  const [min = '0', max = '100', unit = ''] = splitList(v)
  return { min: Number(min) || 0, max: Number(max) || 100, unit }
}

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
        kind: (GAMES.includes(activityOf(r).game) && activityOf(r).mode !== 'compare') || (activityOf(r).game === 'memory' && activityOf(r).mode === 'ask')
          ? 'game' : r.lens === 'vote' ? 'vote' : 'card',
        activity: activityOf(r),
        brain: r.brain ? r.brain.split('|').map((b) => b.trim().toLowerCase()).filter(Boolean) : [],
        title: r.title,
        text: r.text,
        options: r.options ? r.options.split('|').map((o) => o.trim()).filter(Boolean) : [],
        prompts,
        shiftFrom: r.shift_from || '',
        // Hot rounds have a countdown (timer, in seconds) and a heartbeat. Cold rounds are calm and private.
        heat: (r.heat || '').toLowerCase().trim(),
        timer: Number(r.timer) || 0,
        // Evidence that any player can object to, and the host can strike from the record.
        strikable: /^(y|yes|true|1)/i.test((r.strikable || '').trim()),
        // For number answers (Anchor Trap): "lowest|highest|unit", like "0|50|years".
        range: rangeOf(r.range),
        // Memory Trap: the correct choice. Unreliable Witness reveal: the id of the witness card (ref).
        answer: (r.answer || '').trim(),
        ref: (r.ref || '').trim(),
        // Predict the Jury: audience members guess which answer will win this vote.
        predict: /^(y|yes|true|1)/i.test((r.predict || '').trim()),
        backup: r.backup || '',
        sources: splitList(r.sources),
      }
    })
  // Sources: rows with type "source". id is the number, title is the citation, text is the full web address.
  const sources = rows
    .filter((r) => r.type === 'source')
    .map((r) => ({ num: r.id, citation: r.title, url: r.text }))
  // Secret Brain Cards: private cards for the accused (rows with type "secret").
  const secrets = rows.filter((r) => r.type === 'secret').map((r) => ({ id: r.id, title: r.title, text: r.text }))
  return {
    id: info.id,
    secrets,
    sources,
    caseSources: splitList(info.sources),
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
  // First try the team's Google Sheet (published as CSV). If it cannot be reached,
  // use the copy saved inside the game, so the game always works.
  let data = null
  // Arcade cases are JSON files. Old screens and the Youth Verdict Report see their votes as normal vote steps.
  if (entry.mode === 'arcade') {
    const res = await fetch(entry.url, { cache: 'no-store' })
    if (!res.ok) throw new Error('Could not load the Case File.')
    const a = await res.json()
    data = {
      ...a,
      mode: 'arcade',
      loadedFrom: 'copy',
      roles: a.roles.map((r) => ({ ...r, max: Number(r.max) || 0 })),
      arcadeSteps: a.steps,
      steps: a.steps.map((st) => ({
        id: st.id, act: 'Level ' + st.level, lens: st.type === 'vote' ? 'vote' : '', kind: st.type === 'vote' ? 'vote' : 'card',
        activity: { game: '', mode: '' }, brain: [], title: st.title || '', text: st.question || (st.lines || []).join(' '),
        options: st.options || [], prompts: {}, shiftFrom: '', backup: '', sources: st.sources || [], heat: '', timer: 0,
        strikable: false, range: { min: 0, max: 100, unit: '' }, answer: '', ref: '', predict: false,
      })),
      secrets: [],
      sources: a.sources || [],
    }
    cache[caseId] = data
    return data
  }
  if (entry.sheet) {
    try {
      const res = await fetch(entry.sheet, { cache: 'no-store' })
      if (res.ok) {
        const built = buildCase(parseCsv(await res.text()))
        if (built.steps.length) data = { ...built, loadedFrom: 'sheet' }
      }
    } catch (e) {
      console.warn('Could not read the Google Sheet, using the copy in the game.', e)
    }
  }
  if (!data) {
    const res = await fetch(entry.url, { cache: 'no-store' })
    if (!res.ok) throw new Error('Could not load the Case File.')
    data = { ...buildCase(parseCsv(await res.text())), loadedFrom: 'copy' }
  }
  cache[caseId] = data
  return data
}
