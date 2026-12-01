import { useEffect, useState } from 'react'
import { store } from '../store/index.js'
import { buildProfile, answersByPlayer } from '../lib/profile.js'
import { PROFILE_TEXT } from '../content/profileText.js'
import { showPassport } from '../lib/codes.js'
import { Asterisk } from '../components/Bits.jsx'

// DECISION PROFILE (player): a short, fun result from the player's own choices.
export function ProfileCard({ steps, answers, nickname }) {
  const items = buildProfile(steps, answers)
  return (
    <div className="game-box profile">
      <h3><Asterisk /> {nickname}'s Decision Profile</h3>
      {items.length === 0 && <p>You did not play all the games tonight, so we cannot make your profile. Next time!</p>}
      <ul className="profile-list">
        {items.map((it) => (
          <li key={it.group} className={it.group === 'juror' ? 'juror-type' : ''}>
            <span className="profile-emoji" aria-hidden="true">{it.emoji}</span>
            <span>
              <span className="profile-heading">{it.heading}</span>
              <strong className="profile-name">{it.name}</strong>
              <span className="profile-text">{it.text}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted">{PROFILE_TEXT.note}</p>
    </div>
  )
}

// DECISION PROFILE (host): how many players got each result. No names are shown.
export function ProfileSummary({ steps, answers, players }) {
  const byPlayer = answersByPlayer(answers)
  const tally = {}
  players.forEach((p) => buildProfile(steps, byPlayer[p.id] || {}).forEach((it) => {
    const k = it.group + '.' + it.key
    tally[k] = tally[k] || { ...it, n: 0 }
    tally[k].n++
  }))
  const groups = ['juror', 'peer', 'patience', 'mind']
  return (
    <div className="profile-summary">
      {groups.map((g) => {
        const rows = Object.values(tally).filter((t) => t.group === g)
        if (!rows.length) return null
        return (
          <div key={g} className="profile-group">
            <h3>{PROFILE_TEXT[g].heading}</h3>
            <ul>{rows.sort((a, b) => b.n - a.n).map((r) => (
              <li key={r.key}><span aria-hidden="true">{r.emoji}</span> {r.name}: <strong>{r.n}</strong></li>
            ))}</ul>
          </div>
        )
      })}
      <p className="small muted">{PROFILE_TEXT.note}</p>
    </div>
  )
}

// PASSPORT: shows the player's code and gives this event's stamp.
export function PassportCard({ code, me, stamp }) {
  const [stamps, setStamps] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    store.addStamp(code, me.id, me.passport, stamp).then(setStamps).catch((e) => setError(e.message))
  }, [code, me.id, me.passport, stamp])

  return (
    <div className="game-box passport-card">
      <h3><Asterisk /> Mind on Trial Passport</h3>
      <p className="passport-code-big">{showPassport(me.passport)}</p>
      <p className="small">Write this code down or take a photo. Bring it to the next event to collect more stamps. Your Passport has no name or email in it.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {stamps && (
        <>
          <p className="stamp-count"><strong>{stamps.length}</strong> {stamps.length === 1 ? 'stamp' : 'stamps'}</p>
          <ul className="stamps">
            {stamps.map((s, i) => (
              <li key={i} className={'stamp' + (s.room_code === code && s.stamp === stamp ? ' stamp-new' : '')}>
                <span className="stamp-star" aria-hidden="true">*</span>
                <span className="stamp-name">{s.stamp}</span>
                <span className="stamp-date">{new Date(s.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

// FEEDBACK: questions from the Case File, like "stars:How much fun was tonight?" or "text:What should we change?"
export function parseQuestions(options) {
  return options.map((o) => {
    const m = o.match(/^(stars|text)\s*:\s*(.*)$/i)
    return m ? { type: m[1].toLowerCase(), q: m[2] } : { type: 'text', q: o }
  })
}

export function FeedbackForm({ options, closed, saved, onSubmit }) {
  const questions = parseQuestions(options)
  const [values, setValues] = useState({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  if (saved) return <div className="game-box" role="status"><h3>Thank you!</h3><p>Your answers help us make the next game better.</p></div>
  if (closed) return <div className="game-box"><p>The questions are closed. Thank you!</p></div>

  async function send(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      await onSubmit(questions.map((q, i) => ({ q: q.q, a: String(values[i] ?? '') })))
    } catch (err) { setError(err.message) }
    setBusy(false)
  }
  return (
    <form className="game-box feedback" onSubmit={send}>
      {questions.map((q, i) => (
        <fieldset key={i} className="fb-q">
          <legend>{i + 1}. {q.q}</legend>
          {q.type === 'stars' ? (
            <div className="stars" role="radiogroup">
              {[1, 2, 3, 4, 5].map((n) => (
                <label key={n} className={'star' + ((values[i] || 0) >= n ? ' on' : '')}>
                  <input type="radio" name={'q' + i} value={n} checked={values[i] === n} onChange={() => setValues({ ...values, [i]: n })} />
                  <span aria-hidden="true">★</span>
                  <span className="sr-only">{n} out of 5</span>
                </label>
              ))}
              <span className="star-words muted">{values[i] ? values[i] + ' out of 5' : 'Tap a star'}</span>
            </div>
          ) : (
            <textarea rows={3} maxLength={500} value={values[i] || ''} onChange={(e) => setValues({ ...values, [i]: e.target.value })} placeholder="Type here (optional). Please do not write your real name." />
          )}
        </fieldset>
      ))}
      <button className="btn big" disabled={busy}>{busy ? 'Sending...' : 'Send my answers'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  )
}

export function FeedbackSummary({ answers }) {
  return <p className="muted">Players are answering the questions on their own devices.</p>
}
