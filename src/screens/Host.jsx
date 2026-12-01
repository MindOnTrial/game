import { useEffect, useMemo, useState, useCallback } from 'react'
import { store } from '../store/index.js'
import { useGame } from '../lib/useGame.js'
import { joinLink, go } from '../lib/router.js'
import { Brand, ModeBadge, StepCard, VoteBars, Loading, Logo } from '../components/Bits.jsx'
import Brain from '../components/Brain.jsx'
import { StoplightLive, StoplightResults, StoplightCompare, NowLaterResults, VerdictShift } from '../games/Results.jsx'
import { ProfileSummary } from '../games/Closing.jsx'
import { useCountdown, HeatBanner, LawLink, Timeline, NextCase, StruckNote, AnchorResults, anchorText } from '../games/Extras.jsx'
import { MemoryFlash, MemoryResults, WitnessReveal, RevealedSecrets, ExpertHost, RulingsHost, PredictResult } from '../games/Batch2.jsx'
import { unlockSound, soundOn, setSoundOn, startCalm, stopCalm, startHeartbeat, stopHeartbeat, setHeartbeatRate } from '../lib/sound.js'

// Steps where players answer on their device, then the host shows the results.
const collects = (step) => step?.kind === 'vote' || step?.kind === 'game'

export default function Host({ code }) {
  const hostKey = localStorage.getItem('mot_host_' + code)
  const { room, caseData, step, error } = useGame(code)
  const [people, setPeople] = useState([])
  // Audience members join to make predictions. They are not players.
  const players = useMemo(() => people.filter((p) => p.role !== 'audience'), [people])
  const watchers = people.length - players.length
  const [answers, setAnswers] = useState([])
  const [showPlayers, setShowPlayers] = useState(false)
  const [actionError, setActionError] = useState(null)

  // Only the host screen listens to players and votes. Players never get every vote.
  useEffect(() => (hostKey ? store.watchPlayers(code, setPeople) : undefined), [code, hostKey])
  useEffect(() => (hostKey ? store.watchAnswers(code, setAnswers) : undefined), [code, hostKey])

  const total = caseData?.steps.length || 0
  const stepAnswers = useMemo(() => (step ? answers.filter((a) => a.step_id === step.id) : []), [answers, step])
  const counts = useMemo(() => {
    const c = {}
    stepAnswers.forEach((a) => { c[a.value] = (c[a.value] || 0) + 1 })
    return c
  }, [stepAnswers])
  const votedCount = stepAnswers.length

  // Hot rounds: a countdown on the host screen. When it ends, voting closes by itself.
  const hotActive = !!(step && step.kind === 'vote' && step.heat === 'hot' && step.timer && room?.phase === 'show')
  const left = useCountdown(step?.id, step?.timer, hotActive)
  const [sound, setSound] = useState(soundOn)

  const move = useCallback(async (nextStep, phase = 'show') => {
    setActionError(null)
    try { await store.setStep(code, hostKey, nextStep, phase) } catch (e) { setActionError(e.message) }
  }, [code, hostKey])

  const next = useCallback(() => {
    if (!room) return
    if (collects(step) && room.phase !== 'results') return move(room.step, 'results')
    if (room.step < total) move(room.step + 1)
  }, [room, step, total, move])
  const back = useCallback(() => {
    if (!room) return
    if (collects(step) && room.phase === 'results') return move(room.step, 'show')
    if (room.step > -1) move(room.step - 1)
  }, [room, step, move])

  useEffect(() => {
    if (hotActive && left === 0) move(room.step, 'results')
  }, [hotActive, left]) // eslint-disable-line react-hooks/exhaustive-deps

  // Sound: calm music most of the time, a heartbeat that speeds up in Hot rounds.
  useEffect(() => {
    if (!sound || !room || room.step < 0) { stopCalm(); stopHeartbeat(); return }
    if (hotActive) {
      stopCalm()
      startHeartbeat(70)
      if (left !== null && step.timer) setHeartbeatRate(70 + (1 - left / step.timer) * 80)
    } else {
      stopHeartbeat()
      startCalm()
    }
  }, [sound, hotActive, left, room?.step]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stopCalm(); stopHeartbeat() }, [])

  // Keyboard: right arrow or space goes forward, left arrow goes back.
  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return
      if (e.target.tagName === 'BUTTON' && e.key === ' ') return
      if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next() }
      if (e.key === 'ArrowLeft') { e.preventDefault(); back() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back])

  if (!hostKey) {
    return (
      <main className="page narrow">
        <h1>Not the host</h1>
        <p>This browser did not make room {code}. Only the browser that made the room can host it.</p>
        <button className="btn" onClick={() => go('host')}>Make a new room</button>
      </main>
    )
  }
  if (error) return <main className="page narrow"><p className="error">{error}</p></main>
  if (room === null) return <main className="page narrow"><p>Room {code} was not found.</p></main>
  if (!room || !caseData) return <main className="page narrow"><Loading /></main>

  const showingResults = collects(step) && room.phase === 'results'
  // When results show, the brain steps aside so the graph gets the whole screen.
  const showBrain = step?.brain?.length > 0 && !showingResults && !hotActive
  const inLobby = room.step < 0
  const finished = room.step >= total
  const nextLabel = inLobby ? 'Start the game'
    : step?.kind === 'vote' && room.phase !== 'results' ? 'Close voting and show results'
    : step?.kind === 'game' && room.phase !== 'results' ? 'Close the game and show results'
    : finished ? 'Done' : 'Next'

  return (
    <div className="host" onPointerDown={unlockSound} onKeyDown={unlockSound}>
      <header className="host-bar">
        <Brand small />
        <div className="host-code">Code: <strong>{code}</strong></div>
        <div className="host-count">{players.length} {players.length === 1 ? 'player' : 'players'}{watchers > 0 ? ', ' + watchers + ' watching' : ''}</div>
        {caseData.status === 'draft' && <div className="draft-badge">Draft case text: not checked yet</div>}
        {caseData.status === 'review' && <div className="draft-badge">Sources added: waiting for team review</div>}
        <ModeBadge />
      </header>

      <main className={'host-stage' + (showingResults ? ' compact' : '')}>
        {!inLobby && <RevealedSecrets secrets={caseData.secrets} answers={answers} />}
        {inLobby && <Lobby code={code} caseData={caseData} players={players} />}
        {step && (
          <div className={showBrain ? 'with-brain' : ''}>
            <div>
              <StepCard
                step={step.activity.game === 'anchor' ? { ...step, text: anchorText(step, null) } : step}
                struck={step.strikable && room.phase === 'struck'}
              />
              {step.kind === 'vote' && step.heat && room.phase === 'show' && <HeatBanner step={step} left={left} />}
              {step.strikable && <StrikeControls step={step} room={room} stepAnswers={stepAnswers} move={move} />}
              {step.activity.game === 'lawlink' && <LawLink options={step.options} />}
              {step.activity.game === 'memory' && step.activity.mode === 'show' && <MemoryFlash step={step} />}
              {step.activity.game === 'witness' && step.activity.mode !== 'reveal' && (
                <p className="host-vote muted">Players: read the witness statement on your own device.</p>
              )}
              {step.activity.game === 'witness' && step.activity.mode === 'reveal' && (
                <WitnessReveal versions={caseData.steps.find((x) => x.id === step.ref)?.options || []} />
              )}
              {step.activity.game === 'expert' && <ExpertHost step={step} phase={room.phase} stepAnswers={stepAnswers} move={move} room={room} />}
              {step.activity.game === 'timeline' && <Timeline options={step.options} />}
              {step.activity.game === 'nextcase' && <NextCase options={step.options} forHost />}
              {collects(step) && (
                <div className="host-vote">
                  <p className="voted">{votedCount} of {players.length} {step.kind === 'game' ? 'finished' : 'voted'}</p>
                  <StepExtra step={step} room={room} counts={counts} votedCount={votedCount} stepAnswers={stepAnswers} answers={answers} players={players} />
                </div>
              )}
              {step.activity.game === 'profile' && (
                <div className="host-vote"><ProfileSummary steps={caseData.steps} answers={answers} players={players} /></div>
              )}
              {step.activity.game === 'passport' && (
                <div className="host-vote host-stamp">
                  <span className="stamp stamp-new stamp-host"><span className="stamp-star" aria-hidden="true">*</span><span className="stamp-name">{step.options[0] || step.title}</span></span>
                  <p>Every player gets this stamp on their Passport now.</p>
                </div>
              )}
              {step.activity.game === 'stoplight' && step.activity.mode === 'compare' && (
                <div className="host-vote"><StoplightCompare steps={caseData.steps} answers={answers} /></div>
              )}
            </div>
            {showBrain && (
              <Brain
                lit={step.brain}
                jury={step.brain.includes('jury')}
                level={players.length ? votedCount / players.length : 0}
              />
            )}
          </div>
        )}
        {finished && <StepCard step={{ title: 'Thank you for playing!', text: 'See you at the next Mind on Trial event.' }} />}
      </main>

      <footer className="host-controls">
        <button className="btn secondary" onClick={back} disabled={inLobby}>Back</button>
        <span className="progress">{inLobby ? 'Lobby' : finished ? 'End' : 'Step ' + (room.step + 1) + ' of ' + total}</span>
        <button className="btn" onClick={next} disabled={finished}>{nextLabel}</button>
        <button className="btn ghost" onClick={() => { const on = !sound; setSound(on); setSoundOn(on) }} aria-pressed={sound}>
          {sound ? 'Sound: on' : 'Sound: off'}
        </button>
        <button className="btn ghost" onClick={() => setShowPlayers((s) => !s)} aria-expanded={showPlayers}>
          {showPlayers ? 'Hide players' : 'Players and roles'}
        </button>
        {actionError && <span className="error" role="alert">{actionError}</span>}
      </footer>

      {showPlayers && <PlayerPanel code={code} hostKey={hostKey} caseData={caseData} players={players} />}
    </div>
  )
}

function Lobby({ code, caseData, players }) {
  const link = joinLink(code)
  return (
    <section className="lobby">
      <Logo size={150} />
      <h1 className="lobby-title">{caseData.title}</h1>
      <p className="lobby-join">Join at <strong>{link.replace(/^https?:\/\//, '').split('#')[0]}</strong></p>
      <p className="lobby-code" aria-label={'Room code ' + code.split('').join(' ')}>{code}</p>
      <div className="lobby-roles">
        {caseData.roles.map((r) => {
          const list = players.filter((p) => p.role === r.id)
          return (
            <div key={r.id} className="lobby-role">
              <h3>{r.name} <span className="muted">({list.length})</span></h3>
              <p>{list.map((p) => p.nickname).join(', ') || 'Waiting...'}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function PlayerPanel({ code, hostKey, caseData, players }) {
  const [err, setErr] = useState(null)
  return (
    <aside className="player-panel" aria-label="Players and roles">
      <h2>Players and roles</h2>
      <p className="small muted">Players join at: {joinLink(code)}</p>
      {err && <p className="error">{err}</p>}
      <ul>
        {players.map((p) => (
          <li key={p.id}>
            <span>{p.nickname}</span>
            <select
              aria-label={'Role for ' + p.nickname}
              value={p.role}
              onChange={(e) => store.setRole(code, hostKey, p.id, e.target.value).catch((x) => setErr(x.message))}
            >
              {caseData.roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </aside>
  )
}

function StepExtra({ step, room, counts, votedCount, stepAnswers, answers, players }) {
  const results = room.phase === 'results'
  if (step.kind === 'vote' && step.heat === 'hot' && !results) {
    // Hot round: everyone can see the votes as they come in.
    return (
      <>
        <VoteBars options={step.options} counts={counts} total={votedCount} />
        {step.shiftFrom && <ShiftSoFar before={answers.filter((a) => a.step_id === step.shiftFrom)} after={stepAnswers} />}
      </>
    )
  }
  if (step.kind === 'vote' && step.shiftFrom) {
    const before = answers.filter((a) => a.step_id === step.shiftFrom)
    return results
      ? <><VerdictShift options={step.options} beforeAnswers={before} afterAnswers={stepAnswers} />{step.predict && <PredictResult step={step} counts={counts} answers={answers} />}</>
      : (
        <>
          <ul className="option-list">{step.options.map((o) => <li key={o}>{o}</li>)}</ul>
          <ShiftSoFar before={before} after={stepAnswers} />
        </>
      )
  }
  if (step.activity.game === 'memory') {
    return results ? <MemoryResults step={step} answers={stepAnswers} /> : <ul className="option-list">{step.options.map((o) => <li key={o}>{o}</li>)}</ul>
  }
  if (step.activity.game === 'ruling') {
    return <RulingsHost stepAnswers={stepAnswers} players={players} />
  }
  if (step.activity.game === 'anchor') {
    return results
      ? <AnchorResults step={step} answers={stepAnswers} />
      : <p className="muted">Half of the players see a high number, half see a low one. Nobody knows which half they are in.</p>
  }
  if (step.kind === 'vote') {
    return results
      ? <><VoteBars options={step.options} counts={counts} total={votedCount} />{step.predict && <PredictResult step={step} counts={counts} answers={answers} />}</>
      : <ul className="option-list">{step.options.map((o) => <li key={o}>{o}</li>)}</ul>
  }
  if (step.activity.game === 'stoplight') {
    return results
      ? <StoplightResults answers={stepAnswers} />
      : <StoplightLive mode={step.activity.mode} answers={stepAnswers} players={players} />
  }
  if (step.activity.game === 'feedback') {
    return <p className="muted">Players are answering on their own devices.</p>
  }
  if (step.activity.game === 'nowlater') {
    return results
      ? <NowLaterResults options={step.options} answers={stepAnswers} />
      : <p className="muted">Players are choosing on their own devices.</p>
  }
  return null
}

// During the second vote: a live count of how many players changed their mind so far.
function ShiftSoFar({ before, after }) {
  const b = Object.fromEntries(before.map((a) => [a.player_id, a.value]))
  const both = after.filter((a) => b[a.player_id] !== undefined)
  const changed = both.filter((a) => b[a.player_id] !== a.value).length
  return <p className="shift-live">Verdict Shift so far: <strong>{changed}</strong> of {both.length} changed their mind</p>
}

// Strike From the Record: players press Objection on their device. The host decides to strike it.
function StrikeControls({ step, room, stepAnswers, move }) {
  const objections = stepAnswers.filter((a) => a.value === 'objection').length
  const struck = room.phase === 'struck'
  return (
    <div className="host-vote strike-box">
      {struck ? <StruckNote forHost /> : (
        <p><strong>{objections}</strong> {objections === 1 ? 'objection' : 'objections'} so far.</p>
      )}
      <button className="btn secondary" onClick={() => move(room.step, struck ? 'show' : 'struck')}>
        {struck ? 'Undo strike' : 'Strike from the record'}
      </button>
    </div>
  )
}
