import { PROFILE_TEXT } from '../content/profileText.js'
import { readStoplight } from '../games/Stoplight.jsx'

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

  const pairs = steps.filter((s) => s.kind === 'vote' && s.shiftFrom)
    .map((s) => [answers[s.shiftFrom], answers[s.id]])
    .filter(([before, after]) => before && after)
  if (pairs.length) {
    const key = pairs.some(([before, after]) => before !== after) ? 'changed' : 'stayed'
    items.push({ group: 'mind', key, heading: PROFILE_TEXT.mind.heading, ...PROFILE_TEXT.mind[key] })
  }
  return items
}

// Groups all answers by player, for the host screen.
export function answersByPlayer(answers) {
  const out = {}
  answers.forEach((a) => { (out[a.player_id] ||= {})[a.step_id] = a.value })
  return out
}
