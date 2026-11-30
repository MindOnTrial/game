import { readStoplight, STOPLIGHT_ROUNDS } from './Stoplight.jsx'
import { splitChoice } from './NowOrLater.jsx'

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

function SplitBar({ left, right, leftLabel, rightLabel }) {
  const total = left + right
  const l = pct(left, total)
  return (
    <div className="split">
      <div className="split-bar" aria-hidden="true">
        <span className="split-left" style={{ width: l + '%' }} />
        <span className="split-right" style={{ width: 100 - l + '%' }} />
      </div>
      <div className="split-labels">
        <span><span className="key key-left" aria-hidden="true" />{leftLabel}: {l}%</span>
        <span><span className="key key-right" aria-hidden="true" />{rightLabel}: {total ? 100 - l : 0}%</span>
      </div>
    </div>
  )
}

function stoplightSummary(answers) {
  const runs = answers.map((a) => readStoplight(a.value)).filter(Boolean)
  const go = runs.reduce((n, r) => n + r.g, 0)
  const crashes = runs.reduce((n, r) => n + r.c, 0)
  return { players: runs.length, go, stop: runs.length * STOPLIGHT_ROUNDS - go, crashes, goPct: pct(go, runs.length * STOPLIGHT_ROUNDS) }
}

// While the game is played. In watched mode, everyone sees each player's result as they finish.
export function StoplightLive({ mode, answers, players }) {
  if (mode !== 'watched') return <p className="muted">Results stay private in this round.</p>
  const names = Object.fromEntries(players.map((p) => [p.id, p.nickname]))
  const done = answers.map((a) => ({ name: names[a.player_id] || 'Player', r: readStoplight(a.value) })).filter((x) => x.r)
  if (!done.length) return <p className="watched-banner"><span aria-hidden="true">👀</span> Everyone is watching! Results appear here as players finish.</p>
  return (
    <ul className="watch-list">
      {done.map((d, i) => (
        <li key={i}><strong>{d.name}</strong> went on yellow {d.r.g} of {STOPLIGHT_ROUNDS}{d.r.c ? ', crashed ' + d.r.c : ''}</li>
      ))}
    </ul>
  )
}

export function StoplightResults({ answers }) {
  const s = stoplightSummary(answers)
  if (!s.players) return <p>No one finished this round.</p>
  return (
    <div>
      <SplitBar left={s.go} right={s.stop} leftLabel="Went on yellow" rightLabel="Stopped" />
      <p>{s.crashes} {s.crashes === 1 ? 'crash' : 'crashes'} in total.</p>
    </div>
  )
}

// Alone vs watched, side by side.
export function StoplightCompare({ steps, answers }) {
  const alone = steps.filter((s) => s.activity.game === 'stoplight' && s.activity.mode === 'alone').map((s) => s.id)
  const watched = steps.filter((s) => s.activity.game === 'stoplight' && s.activity.mode === 'watched').map((s) => s.id)
  const a = stoplightSummary(answers.filter((x) => alone.includes(x.step_id)))
  const w = stoplightSummary(answers.filter((x) => watched.includes(x.step_id)))
  const byPlayer = {}
  answers.forEach((x) => {
    const r = readStoplight(x.value); if (!r) return
    const k = alone.includes(x.step_id) ? 'a' : watched.includes(x.step_id) ? 'w' : null
    if (k) byPlayer[x.player_id] = { ...byPlayer[x.player_id], [k]: r.g }
  })
  const both = Object.values(byPlayer).filter((p) => p.a !== undefined && p.w !== undefined)
  const more = both.filter((p) => p.w > p.a).length

  return (
    <div className="compare">
      <div className="compare-row">
        <span className="compare-label"><span aria-hidden="true">🤫</span> Alone</span>
        <span className="bar-track"><span className="bar-fill" style={{ width: a.goPct + '%', background: '#0072B2' }} /></span>
        <span className="bar-num">{a.goPct}%</span>
      </div>
      <div className="compare-row">
        <span className="compare-label"><span aria-hidden="true">👀</span> Watched</span>
        <span className="bar-track"><span className="bar-fill" style={{ width: w.goPct + '%', background: '#E69F00' }} /></span>
        <span className="bar-num">{w.goPct}%</span>
      </div>
      <p className="small muted">How often players went on yellow. Crashes: {a.crashes} alone, {w.crashes} watched.</p>
      {both.length > 0 && <p><strong>{more} of {both.length}</strong> players took more risks when others were watching.</p>}
    </div>
  )
}

export function NowLaterResults({ options, answers }) {
  const picks = answers.map((a) => a.value).filter((v) => typeof v === 'string')
  return (
    <div className="nl-results">
      {options.map((o, i) => {
        const now = picks.filter((p) => p[i] === 'N').length
        const later = picks.filter((p) => p[i] === 'L').length
        const { now: n, later: l } = splitChoice(o)
        return (
          <div key={i} className="nl-row">
            <p className="nl-row-title">{n} <span className="muted">or</span> {l}</p>
            <SplitBar left={now} right={later} leftLabel="Now" rightLabel="Later" />
          </div>
        )
      })}
    </div>
  )
}

// VERDICT SHIFT: players voted, saw new brain evidence, then voted again on the same question.
// Shows the votes before and after, and how many players changed their mind.
export function VerdictShift({ options, beforeAnswers, afterAnswers, live = false }) {
  const before = Object.fromEntries(beforeAnswers.map((a) => [a.player_id, a.value]))
  const after = Object.fromEntries(afterAnswers.map((a) => [a.player_id, a.value]))
  const both = Object.keys(after).filter((id) => before[id] !== undefined)
  const changed = both.filter((id) => before[id] !== after[id])
  const moves = {}
  changed.forEach((id) => { const k = before[id] + '|' + after[id]; moves[k] = (moves[k] || 0) + 1 })
  const count = (map) => { const c = {}; Object.values(map).forEach((v) => { c[v] = (c[v] || 0) + 1 }); return c }
  const cb = count(before)
  const ca = count(after)
  const tb = Object.keys(before).length
  const ta = Object.keys(after).length
  const max = Math.max(1, ...options.flatMap((o) => [cb[o] || 0, ca[o] || 0]))

  return (
    <div className="shift">
      <p className="shift-big">
        <strong>{changed.length} of {both.length}</strong> {both.length === 1 ? 'player' : 'players'} changed their mind{live ? ' so far' : ''}.
      </p>
      <div className="shift-legend" aria-hidden="true">
        <span><span className="key key-before" />Before</span>
        <span><span className="key key-after" />After</span>
      </div>
      <div className="shift-rows">
        {options.map((o) => (
          <div key={o} className="shift-row">
            <span className="bar-label">{o}</span>
            <div className="shift-bars">
              <div className="shift-line">
                <span className="shift-tag">Before</span>
                <span className="bar-track"><span className="bar-fill fill-before" style={{ width: ((cb[o] || 0) / max) * 100 + '%' }} /></span>
                <span className="bar-num">{cb[o] || 0} ({pct(cb[o] || 0, tb)}%)</span>
              </div>
              <div className="shift-line">
                <span className="shift-tag">After</span>
                <span className="bar-track"><span className="bar-fill fill-after" style={{ width: ((ca[o] || 0) / max) * 100 + '%' }} /></span>
                <span className="bar-num">{ca[o] || 0} ({pct(ca[o] || 0, ta)}%)</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {Object.keys(moves).length > 0 && (
        <ul className="moves">
          {Object.entries(moves).sort((x, y) => y[1] - x[1]).map(([k, n]) => {
            const [from, to] = k.split('|')
            return <li key={k}><strong>{from}</strong> <span aria-label="changed to">→</span> <strong>{to}</strong>: {n} {n === 1 ? 'player' : 'players'}</li>
          })}
        </ul>
      )}
    </div>
  )
}
