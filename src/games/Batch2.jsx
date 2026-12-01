import { useEffect, useState } from 'react'

// ---------- Memory Trap ----------
// "memory show": a picture flashes for a few seconds (timer column), then disappears.
// "memory ask": later, players answer a question about a detail. The answer column holds the correct choice.
export function MemoryFlash({ step }) {
  const seconds = step.timer || 5
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    setLeft(seconds)
    const start = Date.now()
    const t = setInterval(() => {
      const l = Math.max(0, seconds - Math.floor((Date.now() - start) / 1000))
      setLeft(l)
      if (l <= 0) clearInterval(t)
    }, 200)
    return () => clearInterval(t)
  }, [step.id, seconds])
  const src = step.options[0]
  return left > 0 ? (
    <figure className="memory-flash">
      <img src={src} alt="A scene to remember. Look closely before it disappears." />
      <figcaption>Look closely: {left}</figcaption>
    </figure>
  ) : (
    <div className="memory-gone" role="status"><span aria-hidden="true">👀</span> Gone! Try to remember what you saw.</div>
  )
}

export function MemoryResults({ step, answers }) {
  const n = answers.length
  const right = answers.filter((a) => a.value === step.answer).length
  const pct = n ? Math.round((right / n) * 100) : 0
  return (
    <div>
      <p className="shift-big"><strong>{right} of {n}</strong> remembered correctly ({pct}%).</p>
      <p>The right answer: <strong>{step.answer}</strong></p>
    </div>
  )
}

export function MemoryAsk({ step, closed, saved, onSave }) {
  if (closed) {
    return (
      <div className="game-box" role="status">
        {saved ? <p>You said <strong>{saved}</strong>. {saved === step.answer ? 'You were right!' : <>The right answer was <strong>{step.answer}</strong>. Memory rebuilds itself, so this happens to everyone.</>}</p>
          : <p>The right answer was <strong>{step.answer}</strong>.</p>}
      </div>
    )
  }
  return (
    <div className="vote-options">
      {step.options.map((o) => (
        <button key={o} className={'btn vote' + (saved === o ? ' chosen' : '')} aria-pressed={saved === o} onClick={() => onSave(o)}>
          {saved === o ? 'Chosen: ' : ''}{o}
        </button>
      ))}
    </div>
  )
}

// ---------- Unreliable Witness ----------
// The statement changes a little each time a player opens it again. options: each version, in order.
export function WitnessStatement({ step }) {
  const key = 'mot_witness_' + step.id
  const [opens, setOpens] = useState(() => Number(sessionStorage.getItem(key)) || 0)
  const [open, setOpen] = useState(false)
  const version = step.options[Math.min(Math.max(opens - 1, 0), step.options.length - 1)]
  const toggle = () => {
    if (!open) {
      const n = opens + 1
      setOpens(n)
      sessionStorage.setItem(key, String(n))
    }
    setOpen(!open)
  }
  return (
    <div className="game-box witness">
      <button className="btn secondary" onClick={toggle} aria-expanded={open}>
        {open ? 'Close the statement' : opens ? 'Read the statement again' : 'Read the witness statement'}
      </button>
      {open && <blockquote className="witness-text">{version}</blockquote>}
      {opens > 1 && <p className="small muted">You have read it {opens} times.</p>}
    </div>
  )
}

export function WitnessReveal({ versions }) {
  return (
    <ol className="witness-versions">
      {versions.map((v, i) => <li key={i}><span className="tl-when">Version {i + 1}</span> {v}</li>)}
    </ol>
  )
}

// ---------- Secret Brain Cards ----------
// The accused sees their secret cards on every screen and chooses when to reveal each one.
export function SecretCards({ secrets, revealed, onReveal }) {
  if (!secrets.length) return null
  return (
    <section className="secret-panel" aria-label="Your Secret Brain Cards">
      <h3><span aria-hidden="true">🃏</span> Your Secret Brain Cards</h3>
      <p className="small">Only you can see these. You choose when to show them to everyone.</p>
      {secrets.map((s) => (
        <div key={s.id} className={'secret-card' + (revealed.includes(s.id) ? ' secret-shown' : '')}>
          <strong>{s.title}</strong>
          <p>{s.text}</p>
          {revealed.includes(s.id)
            ? <p className="small">You revealed this card.</p>
            : <button className="btn" onClick={() => onReveal(s.id)}>Reveal to everyone</button>}
        </div>
      ))}
    </section>
  )
}

export function RevealedSecrets({ secrets, answers }) {
  const shown = secrets.filter((s) => answers.some((a) => a.step_id === 'secret:' + s.id && a.value === 'reveal'))
  if (!shown.length) return null
  return (
    <div className="secret-reveal" role="status">
      {shown.map((s) => (
        <p key={s.id}><span aria-hidden="true">🃏</span> <strong>The accused revealed a Secret Brain Card: {s.title}.</strong> {s.text}</p>
      ))}
    </div>
  )
}

// ---------- Question the Expert ----------
// options: "Question :: Answer". Players pick the question they want asked.
// The host shows an answer by setting the room phase to "a0", "a1", and so on.
export const splitQA = (o) => { const i = o.indexOf('::'); return i < 0 ? { q: o, a: '' } : { q: o.slice(0, i).trim(), a: o.slice(i + 2).trim() } }
export const shownAnswer = (phase) => (/^a\d+$/.test(phase || '') ? Number(phase.slice(1)) : -1)

export function ExpertPick({ step, phase, saved, onSave }) {
  const qa = step.options.map(splitQA)
  const shown = shownAnswer(phase)
  return (
    <div className="game-box expert">
      {shown >= 0 && qa[shown] && <ExpertAnswer qa={qa[shown]} />}
      <p><strong>Which question should we ask the expert?</strong></p>
      <div className="vote-options">
        {qa.map((x, i) => (
          <button key={i} className={'btn vote' + (saved === String(i) ? ' chosen' : '')} aria-pressed={saved === String(i)} onClick={() => onSave(String(i))}>
            {saved === String(i) ? 'Chosen: ' : ''}{x.q}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ExpertAnswer({ qa }) {
  return (
    <div className="expert-answer" role="status">
      <p className="expert-q">{qa.q}</p>
      <p className="expert-a"><span aria-hidden="true">🎓</span> {qa.a}</p>
    </div>
  )
}

export function ExpertHost({ step, phase, stepAnswers, move, room }) {
  const qa = step.options.map(splitQA)
  const shown = shownAnswer(phase)
  const count = (i) => stepAnswers.filter((a) => a.value === String(i)).length
  return (
    <div className="host-vote">
      {shown >= 0 && qa[shown] && <ExpertAnswer qa={qa[shown]} />}
      <ul className="expert-list">
        {qa.map((x, i) => (
          <li key={i}>
            <span><strong>{count(i)}</strong> {count(i) === 1 ? 'vote' : 'votes'}: {x.q}</span>
            <button className="btn secondary" onClick={() => move(room.step, shown === i ? 'show' : 'a' + i)}>{shown === i ? 'Hide answer' : 'Show answer'}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Write the Ruling ----------
export const RULING_MAX = 1200
export function RulingWrite({ step, closed, saved, onSave }) {
  const [text, setText] = useState(saved || '')
  if (closed) return <div className="game-box" role="status"><p>{saved ? 'Your ruling was saved. Thank you, Judge!' : 'Writing time is over.'}</p></div>
  return (
    <div className="game-box ruling">
      <label className="field">
        <span>Your ruling</span>
        <textarea rows={8} maxLength={RULING_MAX} value={text} onChange={(e) => setText(e.target.value)}
          placeholder="I rule that... because..." />
      </label>
      <p className="small muted">{text.length} of {RULING_MAX} letters. Please do not write your real name. The best rulings may get expert feedback; we will ask permission before publishing anything.</p>
      <button className="btn big" disabled={text.trim().length < 20} onClick={() => onSave(text.trim())}>{saved ? 'Save changes' : 'Submit my ruling'}</button>
      {saved && <p className="small" role="status">Saved. You can still edit it until the host closes writing.</p>}
    </div>
  )
}

export function RulingsHost({ stepAnswers, players }) {
  const names = Object.fromEntries(players.map((p) => [p.id, p.nickname]))
  const [starred, setStarred] = useState(() => JSON.parse(localStorage.getItem('mot_stars') || '{}'))
  const [featured, setFeatured] = useState(null)
  const toggleStar = (id) => {
    const next = { ...starred, [id]: !starred[id] }
    setStarred(next)
    localStorage.setItem('mot_stars', JSON.stringify(next))
  }
  const download = () => {
    const esc = (v) => '"' + String(v).replaceAll('"', '""') + '"'
    const csv = 'nickname,starred,ruling\n' + stepAnswers.map((a) => [esc(names[a.player_id] || ''), starred[a.id] ? 'yes' : '', esc(a.value)].join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const link = document.createElement('a')
    link.href = url; link.download = 'rulings.csv'; link.click()
    URL.revokeObjectURL(url)
  }
  const feat = stepAnswers.find((a) => a.id === featured)
  return (
    <div className="rulings">
      {feat && (
        <blockquote className="ruling-featured">
          {feat.value}
          <footer>Judge {names[feat.player_id] || ''}</footer>
        </blockquote>
      )}
      {stepAnswers.length > 0 && (
        <details>
          <summary>See all {stepAnswers.length} rulings (host only)</summary>
          <ul className="ruling-list">
            {stepAnswers.map((a) => (
              <li key={a.id}>
                <p><strong>{names[a.player_id] || 'Player'}:</strong> {a.value}</p>
                <button className="btn ghost" onClick={() => toggleStar(a.id)} aria-pressed={!!starred[a.id]}>{starred[a.id] ? '★ Starred' : '☆ Star for feedback'}</button>
                <button className="btn ghost" onClick={() => setFeatured(featured === a.id ? null : a.id)}>{featured === a.id ? 'Stop showing' : 'Show on screen'}</button>
              </li>
            ))}
          </ul>
          <button className="btn secondary" onClick={download}>Download rulings (CSV)</button>
        </details>
      )}
    </div>
  )
}

// ---------- Predict the Jury (audience) ----------
export function PredictPick({ step, saved, onSave }) {
  return (
    <div className="game-box predict">
      <p><strong><span aria-hidden="true">🔮</span> Predict the Jury:</strong> which answer will win this vote?</p>
      <div className="vote-options">
        {step.options.map((o) => (
          <button key={o} className={'btn vote' + (saved === o ? ' chosen' : '')} aria-pressed={saved === o} onClick={() => onSave(o)}>
            {saved === o ? 'My guess: ' : ''}{o}
          </button>
        ))}
      </div>
    </div>
  )
}

export function PredictResult({ step, counts, answers }) {
  const guesses = answers.filter((a) => a.step_id === 'predict:' + step.id)
  if (!guesses.length) return null
  const top = Math.max(0, ...step.options.map((o) => counts[o] || 0))
  const winners = step.options.filter((o) => (counts[o] || 0) === top && top > 0)
  const right = guesses.filter((g) => winners.includes(g.value)).length
  return (
    <p className="predict-result"><span aria-hidden="true">🔮</span> <strong>{right} of {guesses.length}</strong> audience members predicted the jury correctly.</p>
  )
}
