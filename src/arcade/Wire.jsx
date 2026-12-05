import { useEffect, useMemo, useRef, useState } from 'react'
import { sfx } from './sfx.js'
import { readJSON } from './scoring.js'

// BRAIN WIRING: tap a brain area, then tap its job. Wrong links cost a little.
const COLORS = { pfc: '#3ee6ff', striatum: '#ffc23a', amygdala: '#ff4fa3' }

function shuffled(list, seed) {
  let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = h % (i + 1); [a[i], a[j]] = [a[j], a[i]] }
  if (a.every((x, i) => x === list[i])) a.push(a.shift()) // never in the same order as the areas
  return a
}

export function WirePlay({ step, closed, saved, onSave, seed, startedAt }) {
  const prior = readJSON(saved || '')
  const [linked, setLinked] = useState(prior?.linked || [])
  const [miss, setMiss] = useState(prior?.miss || 0)
  const [sel, setSel] = useState(null)
  const [bad, setBad] = useState(null)
  const done = useRef(!!prior?.done)
  const jobs = useMemo(() => shuffled(step.pairs, seed), [step, seed])
  const limit = (step.timer || 25) * 1000
  const send = (l, m, fin) => onSave(JSON.stringify({ linked: l, ok: l.length, miss: m, ms: Math.min(Date.now() - startedAt, limit), done: fin }))
  useEffect(() => { if (closed && !done.current) { done.current = true; send(linked, miss, true) } }, [closed]) // eslint-disable-line react-hooks/exhaustive-deps

  const tapJob = (area) => {
    if (!sel || done.current || closed || linked.includes(area)) return
    if (sel === area) {
      const l = [...linked, area]; setLinked(l); setSel(null); sfx.found()
      if (l.length === step.pairs.length) { done.current = true; sfx.correct(); send(l, miss, true) } else send(l, miss, false)
    } else { const m = miss + 1; setMiss(m); setBad(area + Date.now()); setSel(null); sfx.nope(); send(linked, m, false) }
  }
  return (
    <div className="wire">
      <div className="wire-cols">
        <div>{step.pairs.map((p) => {
          const on = linked.includes(p.area)
          return <button key={p.area} className={'wire-node' + (sel === p.area ? ' wire-sel' : '') + (on ? ' wire-ok' : '')} style={{ '--wc': COLORS[p.area] }}
            disabled={on || done.current || closed} onClick={() => { sfx.select(); setSel(p.area) }}>{p.label}</button>
        })}</div>
        <div>{jobs.map((p) => {
          const on = linked.includes(p.area)
          return <button key={p.area} className={'wire-node wire-job' + (on ? ' wire-ok' : '') + (bad?.startsWith(p.area) ? ' shake' : '')} style={on ? { '--wc': COLORS[p.area] } : undefined}
            disabled={on || !sel || done.current || closed} onClick={() => tapJob(p.area)}>{p.job}</button>
        })}</div>
      </div>
      <p className="px hunt-count">{linked.length}/{step.pairs.length} WIRED{miss ? ' · ' + miss + ' MISS' : ''}</p>
      {done.current && <p className="hunt-done px">LOCKED IN!</p>}
    </div>
  )
}

export function WireAnswer({ step }) {
  return (
    <div className="wire-key">
      {step.pairs.map((p, i) => <div key={p.area} className="acard pop" style={{ borderColor: COLORS[p.area], animationDelay: i * 0.3 + 's' }}><b style={{ color: COLORS[p.area] }}>{p.label}</b><br />{p.job}</div>)}
    </div>
  )
}
