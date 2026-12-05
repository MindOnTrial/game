import { useEffect, useRef, useState } from 'react'
import { sfx } from './sfx.js'
import { readJSON } from './scoring.js'
import { Avatar } from './ui.jsx'

// FINAL BOSS pieces: the Supreme Court scene, the boss, the battle, the wager, and the podium.
export function SupremeScene() {
  return (
    <svg viewBox="0 0 96 64" className="scene-svg" shapeRendering="crispEdges" role="img" aria-label="A pixel Supreme Court building at night">
      <rect width="96" height="64" fill="#160a2e" />
      {[[10, 6], [24, 3], [70, 5], [86, 9], [40, 2]].map(([x, y]) => <rect key={x} x={x} y={y} width="1" height="1" fill="#fff" />)}
      <polygon points="14,22 48,8 82,22" fill="#d9d2f2" /><polygon points="20,21 48,11 76,21" fill="#b9b0dc" />
      <rect x="14" y="22" width="68" height="4" fill="#e8e3fa" />
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={17 + i * 8.2} y="26" width="4" height="22" fill="#e8e3fa" />)}
      {Array.from({ length: 8 }, (_, i) => <rect key={'s' + i} x={18 + i * 8.2} y="26" width="1" height="22" fill="#b9b0dc" />)}
      <rect x="10" y="48" width="76" height="3" fill="#cfc7ee" /><rect x="6" y="51" width="84" height="3" fill="#b9b0dc" /><rect x="2" y="54" width="92" height="10" fill="#2a1a4c" />
      <text x="48" y="25.2" fontSize="2.6" textAnchor="middle" fill="#6b5fa8" fontFamily="monospace">EQUAL JUSTICE UNDER LAW</text>
    </svg>
  )
}

export function BossSprite({ hp, left, hurt }) {
  const pct = hp ? (left / hp) * 100 : 100
  return (
    <div className={'boss' + (hurt ? ' boss-hurt' : '') + (left === 0 ? ' boss-down' : '')}>
      <svg viewBox="0 0 32 28" shapeRendering="crispEdges" className="boss-svg" aria-hidden="true">
        <rect x="6" y="2" width="20" height="4" fill="#f2f2f2" /><rect x="4" y="6" width="24" height="3" fill="#f2f2f2" />
        <rect x="8" y="8" width="16" height="10" fill="#c79a74" />
        <rect x="10" y="11" width="4" height="2" fill={left === 0 ? '#555' : '#ff2d6f'} /><rect x="18" y="11" width="4" height="2" fill={left === 0 ? '#555' : '#ff2d6f'} />
        <rect x="9" y="10" width="5" height="1" fill="#2a1a10" /><rect x="18" y="10" width="5" height="1" fill="#2a1a10" />
        <rect x="12" y="15" width="8" height="1" fill="#2a1a10" />
        <rect x="4" y="18" width="24" height="10" fill="#1a1030" /><rect x="15" y="18" width="2" height="6" fill="#f2f2f2" />
        <rect x="26" y="14" width="6" height="3" fill="#a0683a" /><rect x="28" y="17" width="2" height="6" fill="#a0683a" />
      </svg>
      <p className="px boss-name">THE COURT</p>
      <div className="hpbar" role="meter" aria-label={'Boss health ' + left + ' of ' + hp} aria-valuenow={left} aria-valuemin={0} aria-valuemax={hp}><span style={{ width: pct + '%' }} /></div>
      <p className="px boss-hp">HP {left}/{hp}</p>
    </div>
  )
}

export function BossPlay({ step, closed, saved, onSave, startedAt }) {
  const prior = readJSON(saved || '')
  const [ans, setAns] = useState(prior?.ans || [])
  const [flash, setFlash] = useState(null)
  const done = useRef(!!prior?.done)
  const limit = (step.timer || 35) * 1000
  const send = (a, fin) => onSave(JSON.stringify({ ans: a, ms: Math.min(Date.now() - startedAt, limit), done: fin }))
  useEffect(() => { if (closed && !done.current) { done.current = true; send(ans, true) } }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps
  const k = ans.length
  const pick = (x) => {
    if (done.current || closed || flash) return
    const ok = x === step.questions[k].a
    const next = [...ans, x]
    setAns(next); setFlash({ ok, at: Date.now() })
    if (ok) sfx.found(); else sfx.nope()
    const fin = next.length >= step.questions.length
    if (fin) done.current = true
    send(next, fin)
    setTimeout(() => setFlash(null), 450)
  }
  if (done.current && !flash) {
    const right = ans.filter((x, i) => x === step.questions[i].a).length
    return <div className="ap-center pop"><p className="px glow c-green" style={{ fontSize: 16 }}>{right} HITS!</p><p className="c-dim">Watch the boss on the big screen<span className="cursor" /></p></div>
  }
  const q = step.questions[Math.min(k, step.questions.length - 1)]
  return (
    <div className="bossplay">
      <p className="px c-dim" style={{ fontSize: 11 }}>QUESTION {Math.min(k + 1, step.questions.length)}/{step.questions.length}</p>
      <div className={'acard boss-q' + (flash && !flash.ok ? ' shake' : '')} style={{ borderColor: '#b57bff' }}>
        <p className="ap-q" style={{ margin: 0 }}>{flash ? step.questions[k - 1].q : q.q}</p>
        {flash && <span className={'px obj-stamp pop ' + (flash.ok ? 'stamp-hit' : 'stamp-miss')}>{flash.ok ? 'HIT! ⚡' : 'MISS!'}</span>}
      </div>
      <div className="drive-btns">
        <button className="abtn abtn-green tf" onClick={() => pick(true)}>TRUE</button>
        <button className="abtn abtn-pink tf" onClick={() => pick(false)}>FALSE</button>
      </div>
    </div>
  )
}

const PCTS = [[0.1, '10%'], [0.25, '25%'], [0.5, '50%'], [1, 'ALL IN']]
export function WagerPlay({ step, score, saved, onSave, playing }) {
  const prior = readJSON(saved || '')
  const [pick, setPick] = useState(prior?.pick ?? null)
  const [pct, setPct] = useState(prior?.pct ?? 0.25)
  if (prior) return <p className="px c-green pop" style={{ fontSize: 13, textAlign: 'center', lineHeight: 1.8 }}>LOCKED IN!<br />{Math.round(score * prior.pct)} POINTS ON<br /><span className="c-amber">{step.options[prior.pick].toUpperCase()}</span></p>
  return (
    <div>
      {step.options.map((o, i) => <button key={o} className={'abtn abtn-' + ['cyan', 'amber', 'pink'][i % 3] + (pick === i ? ' abtn-on' : '')} disabled={!playing} onClick={() => { sfx.select(); setPick(i) }}><b className="abtn-letter">{'ABC'[i]}</b><span>{o}</span></button>)}
      <p className="px c-dim" style={{ fontSize: 11, margin: '6px 0 0' }}>BET YOUR POINTS (YOU HAVE {score})</p>
      <div className="coins">{PCTS.map(([v, l]) => <button key={l} className={'coin' + (pct === v ? ' on' : '') + (v === 1 ? ' allin' : '')} onClick={() => { sfx.coin(); setPct(v) }}>{l}</button>)}</div>
      <p className="c-amber" style={{ textAlign: 'center', margin: '0 0 10px' }}>Right: win {Math.round(score * pct)} · Wrong: lose {Math.round(score * pct)}</p>
      <button className="bigbtn bigbtn-purple" disabled={pick === null || !playing} onClick={() => { sfx.tap(); onSave({ pick, pct }) }}>LOCK IT IN!</button>
    </div>
  )
}

export function Podium({ ranked }) {
  const top = ranked.slice(0, 3)
  const order = [1, 0, 2].filter((i) => top[i])
  return (
    <div className="podium">
      {order.map((i) => (
        <div key={top[i].p.id} className={'pod pod-' + (i + 1) + ' pop'} style={{ animationDelay: (2 - i) * 0.5 + 's' }}>
          {i === 0 && <span className="crown">👑</span>}
          <Avatar id={top[i].p.id} size={i === 0 ? 84 : 64} />
          <p className="pod-name">{top[i].p.nickname}</p>
          <p className="px pod-pts">{top[i].s.score}</p>
          <div className="pod-block px">{i + 1}</div>
        </div>
      ))}
    </div>
  )
}
