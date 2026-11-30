import { useState } from 'react'

// NOW OR LATER
// Each choice in the Case File looks like "20 points now or 30 points in 1 month".
// The player picks one side each time. The answer is saved as letters: N for now, L for later.
export function splitChoice(text) {
  const [now, later] = text.split(/\s+or\s+/i)
  return { now: now || text, later: later || '' }
}

export default function NowOrLater({ options, closed, saved, onDone }) {
  const [picks, setPicks] = useState(saved || '')

  if (picks.length >= options.length) {
    const laterCount = picks.split('').filter((p) => p === 'L').length
    return (
      <div className="game-box" role="status">
        <h3>Finished!</h3>
        <p>You chose <strong>later {laterCount} of {options.length}</strong> times.</p>
        <p className="muted">Look at the main screen to see what everyone chose.</p>
      </div>
    )
  }
  if (closed) return <div className="game-box"><p>Time is up for this game. Look at the main screen.</p></div>

  const { now, later } = splitChoice(options[picks.length])
  const pick = (p) => {
    const next = picks + p
    setPicks(next)
    if (next.length >= options.length) onDone(next)
  }
  return (
    <div className="game-box">
      <p className="game-count">Choice {picks.length + 1} of {options.length}</p>
      <p className="nl-question">Which would you rather have?</p>
      <div className="nl-choices">
        <button className="btn big nl-now" onClick={() => pick('N')}><span className="nl-tag">Now</span>{now}</button>
        <span className="nl-or" aria-hidden="true">or</span>
        <button className="btn big nl-later" onClick={() => pick('L')}><span className="nl-tag">Later</span>{later}</button>
      </div>
    </div>
  )
}
