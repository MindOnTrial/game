import { useEffect, useRef, useState } from 'react'
import { sfx } from './sfx.js'

// EVIDENCE HUNT: a pixel art crime scene. Tap the clues before time runs out.
// The scene art is part of the game; the Case File says which clues count and what they mean.
const DECOYS = ['dumpster', 'cat', 'crate', 'puddle', 'moon']

export function RestaurantScene({ found, onTap, showAll }) {
  const hit = (id, x, y, w, h) => (
    <rect x={x} y={y} width={w} height={h} fill="transparent" className="hitbox" role="button" tabIndex={0}
      aria-label={id} onClick={() => onTap?.(id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onTap?.(id)} />
  )
  const mark = (id, x, y, w, h) => (found.includes(id) || (showAll && !DECOYS.includes(id))) && (
    <rect x={x - 1} y={y - 1} width={w + 2} height={h + 2} fill="none" stroke={found.includes(id) ? '#3dff8f' : '#ffc23a'} strokeWidth="0.8" className="found-mark" />
  )
  return (
    <svg viewBox="0 0 96 64" className="scene-svg" shapeRendering="crispEdges" role="img" aria-label="A restaurant's back alley at night">
      <rect width="96" height="64" fill="#140f33" />
      {[[8, 4], [30, 7], [52, 3], [74, 6], [88, 10], [18, 12]].map(([x, y]) => <rect key={x} x={x} y={y} width="1" height="1" fill="#fff" />)}
      <rect x="80" y="2" width="8" height="8" fill="#f6f1c7" /><rect x="82" y="2" width="6" height="6" fill="#140f33" opacity=".25" />
      {/* building */}
      <rect x="0" y="14" width="66" height="34" fill="#4a2a5e" />
      {Array.from({ length: 8 }, (_, r) => <rect key={r} x="0" y={14 + r * 4} width="66" height="0.6" fill="#3a1f4c" />)}
      <rect x="6" y="18" width="18" height="6" fill="#200f2c" /><text x="15" y="23" fontSize="5" textAnchor="middle" fill="#ff4fa3" fontFamily="monospace" fontWeight="bold">BBQ</text>
      {/* back door, open a crack */}
      <rect x="32" y="26" width="12" height="22" fill="#2b1a10" /><rect x="32" y="26" width="10" height="22" fill="#6b4426" /><rect x="40" y="36" width="1.5" height="1.5" fill="#ffc23a" />
      <rect x="42" y="27" width="2" height="21" fill="#ffd97a" opacity=".8" />
      {/* ground */}
      <rect x="0" y="48" width="96" height="16" fill="#2a3060" />
      {Array.from({ length: 12 }, (_, c) => <rect key={c} x={c * 8} y="48" width="0.6" height="16" fill="#232850" />)}
      {/* dumpster + cat */}
      <rect x="50" y="38" width="14" height="10" fill="#2e6b4f" /><rect x="49" y="37" width="16" height="2" fill="#24543e" />
      <rect x="56" y="33" width="5" height="4" fill="#111" /><rect x="56" y="31" width="1" height="2" fill="#111" /><rect x="60" y="31" width="1" height="2" fill="#111" /><rect x="57" y="34" width="1" height="1" fill="#ffc23a" /><rect x="59" y="34" width="1" height="1" fill="#ffc23a" />
      {/* crate */}
      <rect x="4" y="40" width="9" height="8" fill="#8a6234" /><rect x="4" y="43.5" width="9" height="0.8" fill="#5e4222" />
      {/* metal bar on the ground */}
      <rect x="17" y="54" width="12" height="1.6" fill="#b8c0d4" transform="rotate(-10 23 55)" />
      {/* mask */}
      <rect x="40" y="55" width="6" height="4" fill="#0a0a0a" /><rect x="41" y="56" width="1.5" height="1" fill="#555" /><rect x="43.5" y="56" width="1.5" height="1" fill="#555" />
      {/* puddle */}
      <rect x="54" y="57" width="10" height="2" fill="#3c5ea8" opacity=".7" />
      {/* getaway car, driving off */}
      <rect x="72" y="44" width="22" height="7" fill="#c23b3b" /><rect x="76" y="40" width="12" height="5" fill="#a32f2f" /><rect x="78" y="41" width="8" height="3" fill="#7fc7ff" />
      <rect x="74" y="50" width="4" height="4" fill="#111" /><rect x="88" y="50" width="4" height="4" fill="#111" /><rect x="70" y="46" width="2" height="2" fill="#ffd97a" />
      <rect x="66" y="45" width="5" height="0.6" fill="#ffffff" opacity=".5" /><rect x="64" y="47.5" width="6" height="0.6" fill="#ffffff" opacity=".5" />
      {mark('door', 32, 26, 12, 22)}{mark('bar', 17, 52, 12, 5)}{mark('mask', 40, 55, 6, 4)}{mark('car', 70, 40, 24, 14)}
      {hit('door', 31, 25, 14, 24)}{hit('bar', 15, 50, 16, 8)}{hit('mask', 38, 53, 10, 8)}{hit('car', 69, 38, 27, 17)}
      {hit('dumpster', 49, 37, 16, 11)}{hit('cat', 55, 30, 7, 7)}{hit('crate', 3, 39, 11, 10)}{hit('puddle', 53, 56, 12, 4)}{hit('moon', 79, 1, 10, 10)}
    </svg>
  )
}

export function HuntPlay({ step, closed, saved, onSave, startedAt }) {
  const prior = saved ? JSON.parse(saved) : null
  const [found, setFound] = useState(prior?.found || [])
  const [pop, setPop] = useState(null)
  const done = useRef(!!prior)
  const clueIds = step.clues.map((c) => c.id)
  const finish = (list) => {
    if (done.current) return
    done.current = true
    onSave(JSON.stringify({ found: list, ms: Math.min(Date.now() - startedAt, (step.timer || 30) * 1000), done: true }))
  }
  useEffect(() => { if (closed && !done.current) finish(found) }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (id) => {
    if (done.current || closed) return
    if (clueIds.includes(id) && !found.includes(id)) {
      const next = [...found, id]
      setFound(next); sfx.found(); setPop({ id, at: Date.now() })
      if (next.length === clueIds.length) { sfx.correct(); finish(next) }
      // Save progress after every clue, so no points are lost if time runs out.
      else onSave(JSON.stringify({ found: next, ms: Math.min(Date.now() - startedAt, (step.timer || 30) * 1000), done: false }))
    } else if (!clueIds.includes(id)) { sfx.nope(); setPop({ id: 'nope', at: Date.now() }) }
  }
  return (
    <div className="hunt">
      <div className={'scene' + (pop?.id === 'nope' ? ' shake' : '')} key={pop?.at}>
        <RestaurantScene found={found} onTap={tap} showAll={closed} />
        {pop && pop.id !== 'nope' && <span className="px pop-pts">+150</span>}
        <span className="scan-sweep" aria-hidden="true" />
      </div>
      <p className="px hunt-count">{found.length}/{clueIds.length} CLUES</p>
      <ul className="hunt-list">
        {step.clues.map((c) => <li key={c.id} className={found.includes(c.id) ? 'got' : ''}>{found.includes(c.id) ? '[OK] ' + c.label : '[??] ' + '?'.repeat(Math.min(10, c.label.length))}</li>)}
      </ul>
      {done.current && <p className="hunt-done px">LOCKED IN!</p>}
    </div>
  )
}
