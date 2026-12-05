import { useEffect, useMemo, useRef, useState } from 'react'
import { sfx } from './sfx.js'
import { readJSON } from './scoring.js'

// LEVEL 3 pieces: a pixel courtroom, Objection!, and Decrypt the Law.
export function CourtScene() {
  return (
    <svg viewBox="0 0 96 64" className="scene-svg" shapeRendering="crispEdges" role="img" aria-label="A pixel courtroom with a judge">
      <rect width="96" height="64" fill="#1e1230" />
      {Array.from({ length: 6 }, (_, i) => <rect key={i} x={8 + i * 16} y="4" width="4" height="30" fill="#2c1b42" />)}
      <rect x="34" y="6" width="28" height="8" fill="#3a2410" /><text x="48" y="12" fontSize="4.5" textAnchor="middle" fill="#ffc23a" fontFamily="monospace" fontWeight="bold">COURT</text>
      {/* judge */}
      <rect x="44" y="20" width="8" height="7" fill="#e0b48a" /><rect x="43" y="18" width="10" height="3" fill="#ddd" /><rect x="46" y="23" width="1" height="1" fill="#111" /><rect x="49" y="23" width="1" height="1" fill="#111" />
      <rect x="40" y="27" width="16" height="8" fill="#111" />
      {/* bench */}
      <rect x="22" y="33" width="52" height="16" fill="#6b4426" /><rect x="22" y="33" width="52" height="2" fill="#8a5a32" />
      <rect x="44" y="38" width="8" height="6" fill="#ffc23a" /><rect x="45" y="39" width="6" height="4" fill="#3a2410" />
      {/* gavel */}
      <rect x="60" y="29" width="6" height="3" fill="#a0683a" /><rect x="62" y="32" width="1.5" height="4" fill="#a0683a" />
      {/* floor and tables */}
      <rect x="0" y="49" width="96" height="15" fill="#2a1a3c" />
      <rect x="4" y="52" width="24" height="5" fill="#5a3a22" /><rect x="68" y="52" width="24" height="5" fill="#5a3a22" />
      <text x="16" y="62" fontSize="3.5" textAnchor="middle" fill="#ff6db3" fontFamily="monospace">STATE</text>
      <text x="80" y="62" fontSize="3.5" textAnchor="middle" fill="#3ee6ff" fontFamily="monospace">DEFENSE</text>
    </svg>
  )
}

export function ObjectionPlay({ step, closed, saved, onSave }) {
  const prior = readJSON(saved || '')
  const [marks, setMarks] = useState(prior?.marks || [])
  const [now, setNow] = useState(false) // objected to the current line
  const nowRef = useRef(false)
  const done = useRef(!!prior?.done)
  const list = useRef(marks)
  const k = marks.length
  const finished = done.current || k >= step.lines.length

  useEffect(() => {
    if (finished || closed) return
    setNow(false); nowRef.current = false
    const t = setTimeout(() => { if (!nowRef.current) commit(false) }, step.ms || 3500)
    return () => clearTimeout(t)
  }, [k, closed]) // eslint-disable-line react-hooks/exhaustive-deps

  function commit(obj) {
    if (done.current) return
    const next = [...list.current, obj]
    list.current = next; setMarks(next)
    const fin = next.length >= step.lines.length
    if (fin) done.current = true
    onSave(JSON.stringify({ marks: next, done: fin }))
  }
  const object = () => {
    if (finished || closed || now) return
    setNow(true); nowRef.current = true; sfx.wrong()
    setTimeout(() => commit(true), 600)
  }
  useEffect(() => { if (closed && !done.current) { done.current = true; onSave(JSON.stringify({ marks: list.current, done: true })) } }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (finished) return <p className="hunt-done px">LOCKED IN! WATCH THE BIG SCREEN</p>
  const line = step.lines[k]
  return (
    <div className="obj">
      <p className="px c-dim" style={{ fontSize: 11 }}>LINE {k + 1}/{step.lines.length}</p>
      <div className={'acard obj-line' + (now ? ' shake' : '')} key={k}>
        <p className="ap-q" style={{ margin: 0 }}>🗣️ "{line.text}"</p>
        <span className="obj-fuse" style={{ animationDuration: (step.ms || 3500) + 'ms' }} />
        {now && <span className="px obj-stamp pop">OBJECTION!</span>}
      </div>
      <button className="objbtn" onClick={object} disabled={now}>OBJECTION!</button>
      <p className="c-dim" style={{ textAlign: 'center', fontSize: 20 }}>Fair evidence? Let it pass.</p>
    </div>
  )
}

// Results: each line, whether it was fair, and how many players objected.
export function ObjectionKey({ step, answers, mine }) {
  const all = answers ? answers.map((a) => readJSON(a.value)?.marks || []) : null
  return (
    <div className="obj-key">
      {step.lines.map((l, i) => {
        const n = all ? all.filter((m) => m[i]).length : null
        const me = mine ? mine[i] : null
        return (
          <div key={i} className="obj-row pop" style={{ animationDelay: i * 0.12 + 's', borderColor: l.fair ? '#3dff8f' : '#ff4fa3' }}>
            <span className={'px ' + (l.fair ? 'c-green' : 'c-pink')} style={{ fontSize: 11, width: '6.5em', flex: 'none' }}>{l.fair ? 'FAIR' : 'THROW OUT'}</span>
            <span style={{ flex: 1 }}>"{l.text}" <span className="c-dim">{l.why}</span></span>
            {n !== null && <span className="c-amber">{n} objected</span>}
            {mine && <span className={me === !l.fair ? 'c-green' : 'c-pink'}>{me === !l.fair ? '✔' : '✖'}</span>}
          </div>
        )
      })}
    </div>
  )
}

function scramble(word, seed) {
  let h = 7; for (const ch of seed + word) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = word.split('').map((c, i) => ({ c, i }))
  for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  if (a.every((x, i) => x.i === i)) a.reverse()
  return a
}

export function DecryptPlay({ step, closed, saved, onSave, seed, startedAt }) {
  const prior = readJSON(saved || '')
  const [solved, setSolved] = useState(prior?.solved || 0)
  const [typed, setTyped] = useState([]) // tile indexes used for the current word
  const [miss, setMiss] = useState(prior?.miss || 0)
  const [bad, setBad] = useState(null)
  const done = useRef(!!prior?.done)
  const limit = (step.timer || 40) * 1000
  const word = step.words[solved]
  const tiles = useMemo(() => (word ? scramble(word, seed) : []), [word, seed])
  const send = (n, m, fin) => onSave(JSON.stringify({ solved: n, miss: m, ms: Math.min(Date.now() - startedAt, limit), done: fin }))
  useEffect(() => { if (closed && !done.current) { done.current = true; send(solved, miss, true) } }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (t, idx) => {
    if (done.current || closed || typed.includes(idx)) return
    if (t.c === word[typed.length]) {
      const nt = [...typed, idx]; sfx.blip()
      if (nt.length === word.length) {
        const n = solved + 1; sfx.found(); setTyped([]); setSolved(n)
        if (n === step.words.length) { done.current = true; sfx.correct(); send(n, miss, true) } else send(n, miss, false)
      } else setTyped(nt)
    } else { const m = miss + 1; setMiss(m); setBad(idx + ':' + Date.now()); sfx.nope() }
  }
  const shown = (i) => (i < solved ? step.words[i] : i === solved ? word.slice(0, typed.length) + '_'.repeat(word.length - typed.length) : '_'.repeat(step.words[i].length))
  return (
    <div className="dec">
      <div className="term">
        <p className="term-head">&gt; DECRYPTING_LAW.EXE</p>
        <p>{step.before} <b className={solved > 0 ? 'c-green' : 'c-amber'}>{shown(0)}</b> {step.join} <b className={solved > 1 ? 'c-green' : 'c-amber'}>{shown(1)}</b> {step.after}</p>
      </div>
      {!done.current && word && (
        <div className="dtiles">
          {tiles.map((t, i) => <button key={word + i} className={'dtile' + (typed.includes(i) ? ' dtile-used' : '') + (bad?.startsWith(i + ':') ? ' shake' : '')} disabled={typed.includes(i)} onClick={() => tap(t, i)}>{t.c}</button>)}
        </div>
      )}
      <p className="px hunt-count">{solved}/{step.words.length} WORDS{miss ? ' · ' + miss + ' MISS' : ''}</p>
      {done.current && <p className="hunt-done px">ACCESS GRANTED!</p>}
    </div>
  )
}

export function DecryptBoard({ step, res }) {
  const hide = (w) => w.replace(/./g, () => '▓')
  return (
    <div className="term term-big">
      <p className="term-head">&gt; {res ? 'ACCESS GRANTED' : 'DECRYPTING_LAW.EXE'}<span className="cursor" /></p>
      <p>{step.before} <b className={res ? 'c-green' : 'c-amber glitch'}>{res ? step.words[0] : hide(step.words[0])}</b> {step.join} <b className={res ? 'c-green' : 'c-amber glitch'}>{res ? step.words[1] : hide(step.words[1])}</b> {step.after}</p>
      <p className="c-dim" style={{ fontSize: '.6em' }}>The Eighth Amendment to the U.S. Constitution</p>
    </div>
  )
}
