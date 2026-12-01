import { useState } from 'react'
import { useGame } from '../lib/useGame.js'
import { go } from '../lib/router.js'
import { Brand, ModeBadge, StepCard, Loading } from '../components/Bits.jsx'
import Brain from '../components/Brain.jsx'
import { LawLink, Timeline, NextCase, StruckNote, anchorText } from '../games/Extras.jsx'

export default function Audience({ code }) {
  if (!code) return <PickRoom />
  return <Watch code={code} />
}

function PickRoom() {
  const [code, setCode] = useState('')
  return (
    <main className="page narrow">
      <ModeBadge />
      <Brand />
      <h1>Watch a game</h1>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (code.length === 5) go('watch/' + code) }}>
        <label className="field">
          <span>Room code</span>
          <input className="code-input" value={code} maxLength={5} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </label>
        <button className="btn big">Watch</button>
      </form>
    </main>
  )
}

function Watch({ code }) {
  const { room, caseData, step, error } = useGame(code)
  if (error) return <main className="page narrow"><p className="error">{error}</p></main>
  if (room === null) return <main className="page narrow"><p>This game was not found.</p></main>
  if (!room || !caseData) return <main className="page narrow"><Loading /></main>
  return (
    <main className="page player">
      <ModeBadge />
      <header className="player-head">
        <Brand small />
        <span className="role-chip">Audience</span>
      </header>
      {room.step < 0 && (
        <section className="step-card">
          <h2 className="step-title">{caseData.title}</h2>
          <p className="step-text">The game starts soon. Watch the main screen on Zoom.</p>
        </section>
      )}
      {step && <StepCard step={step.activity.game === 'anchor' ? { ...step, text: anchorText(step, null) } : step} struck={step.strikable && room.phase === 'struck'} />}
      {step?.strikable && room.phase === 'struck' && <StruckNote forHost />}
      {step?.activity?.game === 'lawlink' && <LawLink options={step.options} />}
      {step?.activity?.game === 'timeline' && <Timeline options={step.options} />}
      {step?.activity?.game === 'nextcase' && <NextCase options={step.options} />}
      {step?.brain?.length > 0 && !step.brain.includes('jury') && <Brain lit={step.brain} compact />}
      {step?.kind === 'game' && (
        <p className="muted">{room.phase === 'results' ? 'Look at the main screen for the results.' : 'The players are playing a mini game now.'}</p>
      )}
      {step?.kind === 'vote' && (
        <p className="muted">
          {room.phase === 'results' ? 'Look at the main screen for the results.' : 'The players are voting now.'}
        </p>
      )}
      <button className="btn secondary" onClick={() => go('join/' + code)}>Join as a player</button>
    </main>
  )
}
