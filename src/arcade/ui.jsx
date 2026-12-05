import { useEffect, useRef, useState } from 'react'
import { sfx } from './sfx.js'
import { avatarOf } from './scoring.js'

// Text that types out one letter at a time, with a blip sound.
export function Typewriter({ text, speed = 28, sound = true, className = '' }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    setN(0)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(text.length); return }
    let i = 0
    const t = setInterval(() => {
      i += 1
      setN(i)
      if (sound && i % 3 === 0) sfx.blip()
      if (i >= text.length) clearInterval(t)
    }, speed)
    return () => clearInterval(t)
  }, [text, speed, sound])
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden="true">{text.slice(0, n)}</span>
      {n < text.length && <span className="cursor" aria-hidden="true" />}
    </span>
  )
}

const COLORS = ['cyan', 'amber', 'pink', 'green']
export function ArcadeButton({ letter, label, index = 0, selected, disabled, onClick, small }) {
  return (
    <button
      className={'abtn abtn-' + COLORS[index % COLORS.length] + (selected ? ' abtn-on' : '') + (small ? ' abtn-small' : '')}
      disabled={disabled}
      aria-pressed={selected}
      onClick={() => { sfx.select(); onClick?.() }}
    >
      {letter && <b className="abtn-letter">{letter}</b>}
      <span>{label}</span>
    </button>
  )
}

export function BigButton({ children, onClick, disabled, color = 'purple' }) {
  return <button className={'bigbtn bigbtn-' + color} disabled={disabled} onClick={() => { sfx.tap(); onClick?.() }}>{children}</button>
}

export function TimerBar({ left, total }) {
  const pct = total ? Math.max(0, (left / total) * 100) : 0
  const prev = useRef(left)
  useEffect(() => { if (left !== prev.current && left <= 5 && left > 0) sfx.tick(); prev.current = left }, [left])
  return (
    <div className={'timerbar' + (left <= 5 ? ' timer-low' : '')} role="timer" aria-label={left + ' seconds left'}>
      <span className="px timer-num">{String(Math.max(0, left)).padStart(2, '0')}</span>
      <div className="timer-track"><span style={{ width: pct + '%' }} /></div>
    </div>
  )
}

export function Avatar({ id, size = 34 }) {
  const a = avatarOf(id)
  return <span className="avatar" style={{ background: a.color, width: size, height: size, fontSize: size * 0.6 }} aria-hidden="true">{a.emoji}</span>
}

// A pixel brain. "lit" names the glowing area. Always labeled as an illustration, not a scan.
const BRAIN = [
  '......XXXXXX........', '....XXXXXXXXXXX.....', '...XXXXXXXXXXXXXX...', '..XXXXXXXXXXXXXXXX..', '.XXXXXXXXXXXXXXXXXX.',
  '.XXXXXXXXXXXXXXXXXX.', 'XXXXXXXXXXXXXXXXXXXX', 'XXXXXXXXXXXXXXXXXXX.', '.XXXXXXXXXXXXXXXXX..', '..XXXXXXXXXXXXXXX...',
  '....XXXXXXXXXXX.....', '..........XXX.......', '..........XX........',
]
const AREAS = {
  pfc: [[4, 2], [4, 3], [5, 1], [5, 2], [5, 3], [6, 1], [6, 2], [7, 1], [7, 2]],
  striatum: [[6, 8], [6, 9], [7, 8], [7, 9], [5, 9]],
  amygdala: [[8, 10], [8, 11], [9, 10]],
}
const AREA_COLORS = { pfc: '#3ee6ff', striatum: '#ffc23a', amygdala: '#ff4fa3' }
export function PixelBrain({ lit, size = 220 }) {
  const list = Array.isArray(lit) ? lit : lit ? [lit] : []
  const color = {}
  list.forEach((a) => (AREAS[a] || []).forEach(([y, x]) => { color[y + ',' + x] = list.length > 1 ? AREA_COLORS[a] : '#ffc23a' }))
  const on = new Set(Object.keys(color))
  return (
    <figure className="pbrain">
      <svg width={size} height={size * 0.65} viewBox="0 0 200 130" shapeRendering="crispEdges" role="img" aria-label={'Pixel brain with the ' + (list.join(' and ') || 'whole brain') + ' lit up'}>
        {BRAIN.flatMap((row, y) => row.split('').map((c, x) => c === 'X' && (
          <rect key={y + '-' + x} x={x * 10} y={y * 10} width="9" height="9"
            fill={color[y + ',' + x] || '#3dff8f'} fillOpacity={on.has(y + ',' + x) ? 1 : (x + y) % 5 === 0 ? 0.55 : 0.32}
            className={on.has(y + ',' + x) ? 'pb-lit' : ''} />
        )))}
      </svg>
      <figcaption>an illustration, not a scan</figcaption>
    </figure>
  )
}

export function LevelMap({ levels, current, cleared = [], stars = {} }) {
  return (
    <div className="lmap">
      {levels.map((l, i) => {
        const state = cleared.includes(l.n) ? 'done' : l.n === current ? 'now' : 'lock'
        return (
          <div key={l.n} className={'lnode lnode-' + state + (l.boss ? ' lnode-boss' : '')}>
            {i > 0 && <span className="lpath" aria-hidden="true" />}
            <div className="ltile" aria-hidden="true">{state === 'lock' && !l.boss ? '🔒' : l.icon}</div>
            <div className="px lstate">{state === 'done' ? 'CLEARED' : state === 'now' ? 'PLAY' : l.boss ? 'FINAL BOSS' : 'LOCKED'}</div>
            <div className="lname">{l.name}</div>
            {state === 'done' && <div className="lstars" aria-label={(stars[l.n] || 0) + ' stars'}>{'★'.repeat(stars[l.n] || 0)}{'☆'.repeat(3 - (stars[l.n] || 0))}</div>}
          </div>
        )
      })}
    </div>
  )
}

// Pixel confetti: squares that fall once.
export function Confetti({ count = 26 }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  const colors = ['#ffc23a', '#3ee6ff', '#ff4fa3', '#3dff8f', '#b57bff', '#ffffff']
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ left: ((i * 37) % 100) + '%', background: colors[i % colors.length], animationDelay: (i % 7) * 0.08 + 's', width: 6 + (i % 3) * 3, height: 6 + (i % 3) * 3 }} />
      ))}
    </div>
  )
}

export function Sources({ nums, all }) {
  if (!nums?.length) return null
  return <p className="asrc">Sources: {nums.map((n) => '[' + n + ']').join(' ')}{all ? '' : ''}</p>
}
