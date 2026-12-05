import { useEffect, useRef, useState } from 'react'
import { sfx } from './sfx.js'
import { Avatar } from './ui.jsx'
import { driveResult, readJSON } from './scoring.js'

// STOPLIGHT RUN: based on the driving game scientists used to study teen risk taking.
// Each light turns yellow: GO is fast but may crash, STOP is safe but costs time.
const DECIDE_MS = 2000

export function DrivePlay({ step, closed, saved, onSave, watched }) {
  const prior = readJSON(saved || '')
  const [lights, setLights] = useState(prior?.lights || [])
  const [mode, setMode] = useState(prior?.done ? 'done' : 'drive') // drive, yellow, out, done
  const [last, setLast] = useState(null)
  const yellowAt = useRef(0)
  const done = useRef(!!prior?.done)
  const list = useRef(lights)

  const send = (next, fin) => onSave(JSON.stringify({ lights: next, done: fin }))
  const finish = () => { if (done.current) return; done.current = true; setMode('done'); send(list.current, true) }
  useEffect(() => { if (closed) finish() }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (c) => {
    if (mode !== 'yellow' || done.current) return
    const crash = c === 'go' && Math.random() < step.crash
    const entry = { c, crash, ms: Math.min(Date.now() - yellowAt.current, DECIDE_MS) }
    const next = [...list.current, entry]
    list.current = next; setLights(next); setLast(entry); setMode('out')
    if (crash) sfx.wrong(); else if (c === 'go') sfx.coin(); else sfx.nope()
    if (next.length >= step.lights) { done.current = true; send(next, true) } else send(next, false)
  }
  const chooseRef = useRef(choose); chooseRef.current = choose

  useEffect(() => {
    if (closed || done.current && mode !== 'out') return
    let t
    if (mode === 'drive') t = setTimeout(() => { yellowAt.current = Date.now(); setMode('yellow'); sfx.tick() }, 700 + Math.random() * 900)
    if (mode === 'yellow') t = setTimeout(() => chooseRef.current('stop'), DECIDE_MS) // too slow: you stop
    if (mode === 'out') t = setTimeout(() => setMode(list.current.length >= step.lights ? 'done' : 'drive'), last?.c === 'go' && !last.crash ? 500 : 1100)
    return () => clearTimeout(t)
  }, [mode, closed]) // eslint-disable-line react-hooks/exhaustive-deps

  const r = driveResult(step, { lights })
  const light = mode === 'yellow' ? 'y' : mode === 'out' && last?.c === 'stop' ? 'r' : 'g'
  const moving = mode === 'drive' || (mode === 'out' && last?.c === 'go' && !last.crash)
  return (
    <div className="drive">
      {watched && <p className="px watching">👀 EVERYONE IS WATCHING</p>}
      <div className={'drv-road' + (moving ? ' drv-road-move' : '') + (mode === 'out' && last?.crash ? ' shake drv-road-crash' : '')}>
        <div className="drv-road-grass drv-road-l" /><div className="drv-road-grass drv-road-r" /><div className="drv-road-lines" />
        <div className={'tlight tl-' + light} aria-label={light === 'y' ? 'Yellow light' : light === 'r' ? 'Red light' : 'Green light'}><i /><i /><i /></div>
        <svg className="drv-car" viewBox="0 0 12 20" shapeRendering="crispEdges" aria-hidden="true">
          <rect x="1" y="3" width="10" height="15" fill="#ff4fa3" /><rect x="2" y="1" width="8" height="3" fill="#ff4fa3" />
          <rect x="3" y="5" width="6" height="3" fill="#7fe7ff" /><rect x="3" y="13" width="6" height="2" fill="#7fe7ff" />
          <rect x="0" y="4" width="1" height="4" fill="#111" /><rect x="11" y="4" width="1" height="4" fill="#111" /><rect x="0" y="13" width="1" height="4" fill="#111" /><rect x="11" y="13" width="1" height="4" fill="#111" />
          <rect x="2" y="1" width="2" height="1" fill="#fff6b0" /><rect x="8" y="1" width="2" height="1" fill="#fff6b0" />
        </svg>
        {mode === 'out' && <span className="px pop drv-road-msg">{last.crash ? 'CRASH! +' + step.crashCost + 's' : last.c === 'go' ? 'MADE IT!' : 'WAIT +' + step.stopCost + 's'}</span>}
        {mode === 'done' && <span className="px pop drv-road-msg c-green">FINISH! 🏁</span>}
      </div>
      <p className="px drive-count">LIGHT {Math.min(lights.length + 1, step.lights)}/{step.lights} · {r.time}s</p>
      <div className="drive-btns">
        <button className="abtn abtn-green drive-go" disabled={mode !== 'yellow'} onClick={() => choose('go')}>GO!</button>
        <button className="abtn abtn-pink drive-stop" disabled={mode !== 'yellow'} onClick={() => choose('stop')}>STOP</button>
      </div>
      <p className="c-dim" style={{ fontSize: 20, textAlign: 'center' }}>GO can crash (+{step.crashCost}s). STOP is safe (+{step.stopCost}s).</p>
    </div>
  )
}

// Big screen: in the watched run, everyone's car races live. Alone, the screen shows nothing.
export function DriveRace({ step, players, stepAnswers, res }) {
  const byP = Object.fromEntries(stepAnswers.map((a) => [a.player_id, readJSON(a.value)]))
  const rows = players.map((p) => ({ p, v: byP[p.id], r: driveResult(step, byP[p.id] || { lights: [] }) }))
  if (res) rows.sort((a, b) => a.r.time - b.r.time)
  if (!step.watched && !res) return <div className="alone-box"><p style={{ fontSize: 90, margin: 0 }}>🙈</p><p className="ahost-big">Screen off. Everyone is driving ALONE.</p></div>
  return (
    <div className="race">
      {rows.slice(0, 12).map(({ p, v, r }, i) => {
        const pos = ((v?.lights?.length || 0) / step.lights) * 100
        return (
          <div key={p.id} className="lane">
            {res && <span className="px" style={{ width: 30, fontSize: 14 }}>{i + 1}</span>}
            <Avatar id={p.id} size={30} /><span className="lane-name">{p.nickname}</span>
            <span className="lane-track"><span className="lane-car" style={{ left: 'calc(' + pos + '% - ' + pos * 0.3 + 'px)' }}>{v?.lights?.at(-1)?.crash && !res ? '💥' : '🚗'}</span><span className="lane-flag">🏁</span></span>
            <span className="lane-stat">{r.go} GO{r.crashes ? ' · 💥' + r.crashes : ''}{res ? ' · ' + r.time + 's' : ''}</span>
          </div>
        )
      })}
    </div>
  )
}
