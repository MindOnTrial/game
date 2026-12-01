import { useEffect, useState } from 'react'

// ---------- Countdown for Hot rounds ----------
// Counts down from when this device first saw the step.
export function useCountdown(stepId, seconds, active) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (!active || !seconds) return
    const start = Date.now()
    setLeft(seconds)
    const t = setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - start) / 1000))
      setLeft(l)
      if (l <= 0) clearInterval(t)
    }, 250)
    return () => clearInterval(t)
  }, [stepId, seconds, active])
  return active && seconds ? left : null
}

export function HeatBanner({ step, left }) {
  if (step.heat === 'hot') {
    const pct = step.timer ? Math.max(0, (left / step.timer) * 100) : 0
    return (
      <div className="heat heat-hot" role="status">
        <p><span aria-hidden="true">🔥</span> <strong>Hot round:</strong> decide fast, everyone can see the votes.</p>
        {left !== null && (
          <>
            <div className="countdown" aria-hidden="true"><span style={{ width: pct + '%' }} /></div>
            <p className="countdown-num" aria-live="off">{left > 0 ? left + ' seconds left' : 'Time is up!'}</p>
          </>
        )}
      </div>
    )
  }
  if (step.heat === 'cold') {
    return (
      <div className="heat heat-cold" role="status">
        <p><span aria-hidden="true">🧊</span> <strong>Cold round:</strong> take your time. Your vote is private.</p>
      </div>
    )
  }
  return null
}

// ---------- Law Link card: three parts ----------
const LAW_LINK_PARTS = ['What just happened in your brain', 'What the law does today', 'What should change']
export function LawLink({ options }) {
  return (
    <div className="lawlink">
      {options.slice(0, 3).map((o, i) => (
        <div key={i} className={'lawlink-part lawlink-' + i}>
          <span className="lawlink-label">{LAW_LINK_PARTS[i]}</span>
          <p>{o}</p>
        </div>
      ))}
    </div>
  )
}

// ---------- Ten Years Later: a timeline ----------
// Each option looks like "2012: Graham was resentenced."
export function Timeline({ options }) {
  return (
    <ol className="timeline">
      {options.map((o, i) => {
        const at = o.indexOf(':')
        const when = at > 0 && at < 20 ? o.slice(0, at) : ''
        const what = at > 0 && at < 20 ? o.slice(at + 1).trim() : o
        return (
          <li key={i}>
            {when && <span className="tl-when">{when}</span>}
            <span className="tl-what">{what}</span>
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Next Case teaser and Join buttons ----------
// Each option looks like "Join Mind on Trial https://mindontrial.org"
export function splitLink(o) {
  const m = o.match(/^(.*?)\s+(https?:\/\/\S+)$/)
  return m ? { label: m[1], url: m[2] } : { label: o, url: '' }
}
export function NextCase({ options, forHost }) {
  const links = options.map(splitLink)
  return (
    <div className="nextcase">
      <p className="nextcase-lock"><span aria-hidden="true">🔒</span> Unlocks at the next event</p>
      <div className="nextcase-links">
        {links.map((l, i) => (forHost || !l.url
          ? <span key={i} className="btn secondary nextcase-btn">{l.label}{forHost && l.url ? <small> {l.url.replace(/^https?:\/\//, '')}</small> : null}</span>
          : <a key={i} className="btn big nextcase-btn" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>))}
      </div>
    </div>
  )
}

// ---------- Strike From the Record ----------
export function StruckNote({ forHost }) {
  return (
    <p className="struck-note" role="status">
      <strong>Stricken from the record.</strong>{' '}
      {forHost ? 'Jurors must ignore this evidence. Can they?' : 'The judge says: ignore this evidence. Can you really forget it?'}
    </p>
  )
}

// ---------- Anchor Trap ----------
// Half the players see a high number, half see a low one. The split comes from the player's id,
// so it stays the same if they reload. options: "high|low", like "40|4".
export function anchorGroup(playerId) {
  let h = 0
  for (const ch of playerId) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h % 2 === 0 ? 'high' : 'low'
}
export const anchorNumber = (step, group) => step.options[group === 'high' ? 0 : 1] || ''
export const anchorText = (step, group) => step.text.replaceAll('{anchor}', group ? anchorNumber(step, group) : '???')

export function readAnchor(value) {
  try { const v = JSON.parse(value); return typeof v.v === 'number' ? v : null } catch { return null }
}

export function AnchorPlay({ step, playerId, closed, saved, onSave }) {
  const group = anchorGroup(playerId)
  const prev = readAnchor(saved)
  const { min, max, unit } = step.range
  const [value, setValue] = useState(prev ? prev.v : Math.round((min + max) / 2))
  if (closed) {
    return <div className="game-box"><p>{prev ? <>You chose <strong>{prev.v} {unit}</strong>. </> : null}Look at the main screen for the results.</p></div>
  }
  return (
    <div className="game-box anchor">
      <p className="anchor-says">{anchorText(step, group)}</p>
      <label className="field">
        <span>Your choice: <strong className="anchor-value">{value} {unit}</strong></span>
        <input type="range" min={min} max={max} step="1" value={value} onChange={(e) => setValue(Number(e.target.value))} />
      </label>
      <div className="anchor-scale" aria-hidden="true"><span>{min}</span><span>{max}</span></div>
      <button className="btn big" onClick={() => onSave(JSON.stringify({ g: group, v: value }))}>
        {prev ? 'Change my answer' : 'Submit'}
      </button>
      {prev && <p className="small muted" role="status">Saved: {prev.v} {unit}. You can change it until the host closes it.</p>}
    </div>
  )
}

export function AnchorResults({ step, answers }) {
  const { unit } = step.range
  const by = { high: [], low: [] }
  answers.forEach((a) => { const r = readAnchor(a.value); if (r && by[r.g]) by[r.g].push(r.v) })
  const avg = (xs) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : 0)
  const hi = avg(by.high), lo = avg(by.low)
  const max = Math.max(1, hi, lo, step.range.max)
  return (
    <div className="compare">
      {[['high', hi, by.high.length, '#E69F00'], ['low', lo, by.low.length, '#0072B2']].map(([g, v, n, color]) => (
        <div className="compare-row" key={g}>
          <span className="compare-label">Saw {anchorNumber(step, g)}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: (v / max) * 100 + '%', background: color }} /></span>
          <span className="bar-num">{v} {unit}</span>
          <span className="small muted anchor-n">{n} {n === 1 ? 'player' : 'players'}</span>
        </div>
      ))}
      <p>Same facts, different first number. {by.high.length && by.low.length
        ? hi > lo ? <>The group that saw the high number chose <strong>{Math.round((hi - lo) * 10) / 10} {unit} more</strong> on average. That is the anchoring effect.</>
          : <>This time the first number did not pull the answers up. Anchoring does not fool every group.</>
        : 'Not enough answers yet.'}</p>
    </div>
  )
}
