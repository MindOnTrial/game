import { PROFILE_TEXT } from '../content/profileText.js'
import { readStoplight } from '../games/Stoplight.jsx'
import { readAnchor, anchorNumber } from '../games/Extras.jsx'

// Builds a Decision Profile from one player's answers.
// `answers` is an object: step id -> saved value.
export function buildProfile(steps, answers) {
  const items = []
  const find = (game, mode) => steps.find((s) => s.activity.game === game && (!mode || s.activity.mode === mode))

  const alone = find('stoplight', 'alone')
  const watched = find('stoplight', 'watched')
  const a = alone && readStoplight(answers[alone.id])
  const w = watched && readStoplight(answers[watched.id])
  if (a && w) {
    const key = w.g > a.g ? 'more' : w.g < a.g ? 'less' : 'same'
    items.push({ group: 'peer', key, heading: PROFILE_TEXT.peer.heading, ...PROFILE_TEXT.peer[key] })
  }

  const nl = find('nowlater')
  const picks = nl && answers[nl.id]
  if (typeof picks === 'string' && picks.length) {
    const share = picks.split('').filter((p) => p === 'L').length / picks.length
    const key = share >= 0.7 ? 'high' : share >= 0.4 ? 'mid' : 'low'
    items.push({ group: 'patience', key, heading: PROFILE_TEXT.patience.heading, ...PROFILE_TEXT.patience[key] })
  }

  // Only "new evidence" votes count here. A Hot round repeat measures pressure, not evidence.
  const pairs = steps.filter((s) => s.kind === 'vote' && s.shiftFrom && s.heat !== 'hot')
    .map((s) => [answers[s.shiftFrom], answers[s.id]])
    .filter(([before, after]) => before && after)
  if (pairs.length) {
    const key = pairs.some(([before, after]) => before !== after) ? 'changed' : 'stayed'
    items.push({ group: 'mind', key, heading: PROFILE_TEXT.mind.heading, ...PROFILE_TEXT.mind[key] })
  }
  // Juror Type is only shown when the profile card's options include "juror".
  const wantJuror = steps.some((s) => s.activity.game === 'profile' && s.options.some((o) => o.toLowerCase() === 'juror'))
  const juror = wantJuror && jurorType(steps, answers)
  if (juror) items.unshift(juror)
  return items
}

// JUROR TYPE: one type per player, only when the Case File has Verdict Shift votes or an Anchor Trap.
// No points: just how you decided. Changer if any vote changed, else Anchor if the first number pulled
// you, else Rock.
export function jurorType(steps, answers) {
  const pairs = steps.filter((s) => s.kind === 'vote' && s.shiftFrom && s.heat !== 'hot')
    .map((s) => [answers[s.shiftFrom], answers[s.id]]).filter(([a, b]) => a && b)
  const anchors = steps.filter((s) => s.activity.game === 'anchor')
    .map((s) => ({ s, r: readAnchor(answers[s.id]) })).filter((x) => x.r)
  if (!pairs.length && !anchors.length) return null
  let key = 'rock'
  if (pairs.some(([a, b]) => a !== b)) key = 'changer'
  else if (anchors.some(({ s, r }) => {
    // Anchored: the answer stayed close to the number this player saw (within a quarter of the scale).
    const seen = Number(anchorNumber(s, r.g))
    return Math.abs(r.v - seen) <= (s.range.max - s.range.min) / 4
  })) key = 'anchor'
  return { group: 'juror', key, heading: PROFILE_TEXT.juror.heading, ...PROFILE_TEXT.juror[key] }
}

// Groups all answers by player, for the host screen.
export function answersByPlayer(answers) {
  const out = {}
  answers.forEach((a) => { (out[a.player_id] ||= {})[a.step_id] = a.value })
  return out
}
