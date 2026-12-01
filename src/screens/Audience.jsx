import { useEffect, useState } from 'react'
import { store } from '../store/index.js'
import { checkNickname } from '../lib/nickname.js'
import { useGame } from '../lib/useGame.js'
import { go } from '../lib/router.js'
import { Brand, ModeBadge, StepCard, Loading } from '../components/Bits.jsx'
import Brain from '../components/Brain.jsx'
import { LawLink, Timeline, NextCase, StruckNote, anchorText } from '../games/Extras.jsx'
import { MemoryFlash, WitnessReveal, ExpertAnswer, splitQA, shownAnswer, PredictPick } from '../games/Batch2.jsx'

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

// Audience members can join with a nickname to make predictions. They do not get a role or vote.
function useAudienceMe(code) {
  const key = 'mot_aud_' + code
  const [me, setMe] = useState(null)
  useEffect(() => {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (saved) store.getMe(saved.id, saved.passport).then((p) => setMe(p || null))
  }, [key])
  const join = async (nickname) => {
    const p = await store.joinRoom(code, nickname, [{ id: 'audience', max: 0 }])
    sessionStorage.setItem(key, JSON.stringify({ id: p.id, passport: p.passport }))
    setMe(p)
  }
  return [me, join]
}

function PredictJoin({ onJoin }) {
  const [nick, setNick] = useState('')
  const [err, setErr] = useState(null)
  return (
    <form className="game-box" onSubmit={async (e) => {
      e.preventDefault()
      const problem = checkNickname(nick)
      if (problem) { setErr(problem); return }
      try { await onJoin(nick) } catch (x) { setErr(x.message) }
    }}>
      <p><strong><span aria-hidden="true">🔮</span> Want to predict what the jury will do?</strong> Type a nickname.</p>
      <input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} aria-label="Nickname" />
      <button className="btn">Start predicting</button>
      {err && <p className="error" role="alert">{err}</p>}
    </form>
  )
}

function Watch({ code }) {
  const { room, caseData, step, error } = useGame(code)
  const [me, join] = useAudienceMe(code)
  const [guesses, setGuesses] = useState(() => JSON.parse(sessionStorage.getItem('mot_aud_guess_' + code) || '{}'))
  const guess = async (stepId, value) => {
    await store.submitAnswer(code, me.id, me.passport, 'predict:' + stepId, value)
    const next = { ...guesses, [stepId]: value }
    setGuesses(next)
    sessionStorage.setItem('mot_aud_guess_' + code, JSON.stringify(next))
  }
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
      {step?.activity?.game === 'memory' && step.activity.mode === 'show' && <MemoryFlash step={step} />}
      {step?.activity?.game === 'witness' && step.activity.mode === 'reveal' && <WitnessReveal versions={caseData.steps.find((x) => x.id === step.ref)?.options || []} />}
      {step?.activity?.game === 'expert' && shownAnswer(room.phase) >= 0 && step.options[shownAnswer(room.phase)] && <ExpertAnswer qa={splitQA(step.options[shownAnswer(room.phase)])} />}
      {step?.kind === 'vote' && step.predict && room.phase !== 'results' && (
        me ? <PredictPick step={step} saved={guesses[step.id]} onSave={(v) => guess(step.id, v)} /> : <PredictJoin onJoin={join} />
      )}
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
