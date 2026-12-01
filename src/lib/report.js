import { readStoplight } from '../games/Stoplight.jsx'
import { readAnchor } from '../games/Extras.jsx'

// YOUTH VERDICT REPORT: turns saved, anonymous answers into totals.
// Only totals are shown. Any number based on fewer than MIN_GROUP players is hidden,
// so no single student's choices can be picked out.
export const MIN_GROUP = 5
export const PRACTICE_CASES = ['loadtest', 'demo']

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

export function buildReport({ rooms, players, answers }, cases, { from, to, caseId, includePractice }) {
  const inRange = (d) => (!from || d.slice(0, 10) >= from) && (!to || d.slice(0, 10) <= to)
  const okRooms = rooms.filter((r) =>
    (includePractice || !PRACTICE_CASES.includes(r.case_id)) &&
    (!caseId || r.case_id === caseId) && inRange(r.created_at || '') && cases[r.case_id])
  const roomSet = new Set(okRooms.map((r) => r.code))
  const realPlayers = players.filter((p) => roomSet.has(p.room_code) && p.role !== 'audience')
  const playerSet = new Set(realPlayers.map((p) => p.id))
  const ans = answers.filter((a) => playerSet.has(a.player_id))
  const byPlayer = {}
  ans.forEach((a) => { (byPlayer[a.player_id] ||= {})[a.step_id] = a.value })
  const roomOf = Object.fromEntries(realPlayers.map((p) => [p.id, p.room_code]))
  const caseOfRoom = Object.fromEntries(okRooms.map((r) => [r.code, r.case_id]))

  const shifts = []   // one per shift vote pair, per case
  const votes = []
  const extras = { stoplight: null, nowlater: null, anchor: [], memory: [] }
  let shiftBoth = 0, shiftChanged = 0
  let slBoth = 0, slMore = 0, slGoAlone = 0, slGoWatched = 0, slRounds = 0
  let nlTotal = 0, nlLater = 0

  for (const cid of new Set(okRooms.map((r) => r.case_id))) {
    const c = cases[cid]
    const ids = Object.keys(byPlayer).filter((pid) => caseOfRoom[roomOf[pid]] === cid)
    for (const step of c.steps) {
      if (step.kind === 'vote') {
        const counts = {}
        let n = 0
        ids.forEach((pid) => { const v = byPlayer[pid][step.id]; if (v) { counts[v] = (counts[v] || 0) + 1; n++ } })
        if (step.shiftFrom) {
          let both = 0, changed = 0
          const before = {}, moves = {}
          ids.forEach((pid) => {
            const a = byPlayer[pid][step.shiftFrom], b = byPlayer[pid][step.id]
            if (a && b) {
              both++; before[a] = (before[a] || 0) + 1
              if (a !== b) { changed++; moves[a + '|' + b] = (moves[a + '|' + b] || 0) + 1 }
            }
          })
          // A Hot round repeat measures time pressure, not brain evidence, so it is kept apart.
          const pressure = step.heat === 'hot'
          if (!pressure) { shiftBoth += both; shiftChanged += changed }
          shifts.push({ caseTitle: c.title, question: step.text, options: step.options, before, after: counts, both, changed, moves, pressure })
        } else if (!c.steps.some((s) => s.shiftFrom === step.id)) {
          votes.push({ caseTitle: c.title, question: step.text, options: step.options, counts, n })
        }
      }
      if (step.activity.game === 'stoplight' && step.activity.mode === 'alone') {
        const w = c.steps.find((s) => s.activity.game === 'stoplight' && s.activity.mode === 'watched')
        ids.forEach((pid) => {
          const a = readStoplight(byPlayer[pid][step.id]), b = w && readStoplight(byPlayer[pid][w.id])
          if (a && b) { slBoth++; if (b.g > a.g) slMore++; slGoAlone += a.g; slGoWatched += b.g; slRounds += 6 }
        })
      }
      if (step.activity.game === 'nowlater') {
        ids.forEach((pid) => { const v = byPlayer[pid][step.id]; if (typeof v === 'string') { nlTotal += v.length; nlLater += v.split('').filter((x) => x === 'L').length } })
      }
      if (step.activity.game === 'anchor') {
        const g = { high: [], low: [] }
        ids.forEach((pid) => { const r = readAnchor(byPlayer[pid][step.id]); if (r && g[r.g]) g[r.g].push(r.v) })
        const avg = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : 0)
        extras.anchor.push({ caseTitle: c.title, unit: step.range.unit, high: step.options[0], low: step.options[1], nHigh: g.high.length, nLow: g.low.length, avgHigh: avg(g.high), avgLow: avg(g.low) })
      }
      if (step.activity.game === 'memory' && step.activity.mode === 'ask') {
        let n = 0, right = 0
        ids.forEach((pid) => { const v = byPlayer[pid][step.id]; if (v) { n++; if (v === step.answer) right++ } })
        extras.memory.push({ caseTitle: c.title, question: step.text, n, right })
      }
    }
  }
  if (slBoth) extras.stoplight = { n: slBoth, more: slMore, alonePct: pct(slGoAlone, slRounds), watchedPct: pct(slGoWatched, slRounds) }
  if (nlTotal) extras.nowlater = { choices: nlTotal, laterPct: pct(nlLater, nlTotal) }

  return {
    games: okRooms.length,
    students: realPlayers.length,
    caseCount: new Set(okRooms.map((r) => r.case_id)).size,
    shiftBoth, shiftChanged, shiftPct: pct(shiftChanged, shiftBoth),
    shifts, votes, extras, pct,
  }
}
