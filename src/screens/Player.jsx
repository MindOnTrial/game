import { useEffect, useState } from 'react'
import { store } from '../store/index.js'
import { useGame } from '../lib/useGame.js'
import { go } from '../lib/router.js'
import { showPassport } from '../lib/codes.js'
import { Brand, ModeBadge, StepCard, Loading } from '../components/Bits.jsx'
import Brain from '../components/Brain.jsx'
import Stoplight, { readStoplight, STOPLIGHT_ROUNDS } from '../games/Stoplight.jsx'
import NowOrLater from '../games/NowOrLater.jsx'
import { ProfileCard, PassportCard, FeedbackForm } from '../games/Closing.jsx'
import { MemoryFlash, MemoryAsk, WitnessStatement, WitnessReveal, SecretCards, ExpertPick, RulingWrite } from '../games/Batch2.jsx'
import { useCountdown, HeatBanner, LawLink, Timeline, NextCase, StruckNote, AnchorPlay, anchorText, anchorGroup } from '../games/Extras.jsx'

function useMe(code, room) {
  const saved = JSON.parse(sessionStorage.getItem('mot_me_' + code) || 'null')
  const [me, setMe] = useState(undefined)
  // Check who I am again when the step changes, in case the host changed my role.
  useEffect(() => {
    if (!saved) { go('join/' + code); return }
    store.getMe(saved.id, saved.passport).then((p) => {
      if (!p) { sessionStorage.removeItem('mot_me_' + code); go('join/' + code) } else setMe(p)
    })
  }, [code, room?.step]) // eslint-disable-line react-hooks/exhaustive-deps
  return me
}

export default function Player({ code }) {
  const { room, caseData, step, error } = useGame(code)
  const me = useMe(code, room)
  const votesKey = 'mot_votes_' + code
  const [votes, setVotes] = useState(() => JSON.parse(sessionStorage.getItem(votesKey) || '{}'))
  const [sending, setSending] = useState(null)
  const [voteError, setVoteError] = useState(null)
  // Hot rounds: each device counts down from when it saw the card.
  const hotActive = !!(step && step.kind === 'vote' && step.heat === 'hot' && step.timer && room?.phase === 'show')
  const left = useCountdown(step?.id, step?.timer, hotActive)

  if (error) return <main className="page narrow"><p className="error">{error}</p></main>
  if (room === null) return <main className="page narrow"><p>This game was not found.</p></main>
  if (!room || !caseData || !me) return <main className="page narrow"><Loading /></main>

  const role = caseData.roles.find((r) => r.id === me.role)
  const prompt = step?.prompts?.[me.role]

  // Saves a vote or a game result. Games keep their result here even if saving fails, so the player can try again.
  async function save(stepId, value) {
    setSending(value); setVoteError(null)
    try {
      await store.submitAnswer(code, me.id, me.passport, stepId, value)
      setVotes((v) => {
        const next = { ...v, [stepId]: value }
        sessionStorage.setItem(votesKey, JSON.stringify(next))
        return next
      })
    } catch (e) {
      setVoteError({ message: e.message, stepId, value })
    }
    setSending(null)
  }
  const vote = (option) => save(step.id, option)
  const closed = room.phase === 'results'
  const timeUp = hotActive && left === 0
  const struck = step?.strikable && room.phase === 'struck'
  const lightBrain = step?.brain?.length > 0 && !step.brain.includes('jury')

  return (
    <main className="page player">
      <ModeBadge />
      <header className="player-head">
        <Brand small />
        <div className="me">
          <strong>{me.nickname}</strong>
          <span className={'role-chip role-' + me.role}>{role?.name || me.role}</span>
        </div>
      </header>

      {room.step < 0 && (
        <section className="step-card">
          <h2 className="step-title">You are in!</h2>
          <p className="step-text">Your role: <strong>{role?.name || me.role}</strong></p>
          {role?.instructions && <p className="role-card">{role.instructions}</p>}
          <p className="small">Your Passport code: <strong className="passport">{showPassport(me.passport)}</strong></p>
          <p className="muted">Wait for the host to start. Watch the main screen on Zoom.</p>
        </section>
      )}

      {step && (
        <StepCard
          step={step.activity.game === 'anchor' ? { ...step, text: anchorText(step, anchorGroup(me.id)) } : step}
          struck={struck}
        />
      )}
      {step?.kind === 'vote' && step.heat && !closed && <HeatBanner step={step} left={left} />}
      {struck && <StruckNote />}
      {step?.strikable && !struck && (
        votes[step.id] === 'objection'
          ? <p className="game-box" role="status">You objected. The judge decides if this evidence stays.</p>
          : <button className="btn big objection-btn" onClick={() => save(step.id, 'objection')}>Objection!</button>
      )}
      {room.step >= 0 && me.role === 'accused' && caseData.secrets.length > 0 && (
        <SecretCards
          secrets={caseData.secrets}
          revealed={caseData.secrets.filter((x) => votes['secret:' + x.id] === 'reveal').map((x) => x.id)}
          onReveal={(id) => save('secret:' + id, 'reveal')}
        />
      )}
      {step?.activity?.game === 'memory' && step.activity.mode === 'show' && <MemoryFlash step={step} />}
      {step?.kind === 'game' && step.activity.game === 'memory' && (
        <MemoryAsk step={step} closed={closed} saved={votes[step.id]} onSave={(v) => save(step.id, v)} />
      )}
      {step?.activity?.game === 'witness' && step.activity.mode !== 'reveal' && <WitnessStatement step={step} />}
      {step?.activity?.game === 'witness' && step.activity.mode === 'reveal' && (
        <WitnessReveal versions={caseData.steps.find((x) => x.id === step.ref)?.options || []} />
      )}
      {step?.activity?.game === 'expert' && <ExpertPick step={step} phase={room.phase} saved={votes[step.id]} onSave={(v) => save(step.id, v)} />}
      {step?.kind === 'game' && step.activity.game === 'ruling' && (
        <RulingWrite key={step.id} step={step} closed={closed} saved={votes[step.id]} onSave={(v) => save(step.id, v)} />
      )}
      {step?.activity?.game === 'lawlink' && <LawLink options={step.options} />}
      {step?.activity?.game === 'timeline' && <Timeline options={step.options} />}
      {step?.activity?.game === 'nextcase' && <NextCase options={step.options} />}
      {step?.kind === 'game' && step.activity.game === 'anchor' && (
        <AnchorPlay key={step.id} step={step} playerId={me.id} closed={closed} saved={votes[step.id]} onSave={(v) => save(step.id, v)} />
      )}

      {lightBrain && <Brain lit={step.brain} compact />}

      {step?.kind === 'game' && step.activity.game === 'stoplight' && (
        <Stoplight key={step.id} mode={step.activity.mode} closed={closed} saved={votes[step.id]} onDone={(v) => save(step.id, v)} />
      )}
      {step?.kind === 'game' && step.activity.game === 'nowlater' && (
        <NowOrLater key={step.id} options={step.options} closed={closed} saved={votes[step.id]} onDone={(v) => save(step.id, v)} />
      )}
      {step?.kind === 'game' && voteError && (
        <p className="error" role="alert">
          Your result was not saved: {voteError.message}{' '}
          <button className="btn secondary" onClick={() => save(voteError.stepId, voteError.value)}>Try again</button>
        </p>
      )}
      {step?.kind === 'game' && step.activity.game === 'feedback' && (
        <FeedbackForm
          key={step.id} options={step.options} closed={closed} saved={votes[step.id]}
          onSubmit={async (list) => {
            await store.submitFeedback(code, me.id, me.passport, step.id, list)
            setVotes((v) => {
              const next = { ...v, [step.id]: 'done' }
              sessionStorage.setItem(votesKey, JSON.stringify(next))
              return next
            })
          }}
        />
      )}
      {step?.activity?.game === 'profile' && <ProfileCard steps={caseData.steps} answers={votes} nickname={me.nickname} />}
      {step?.activity?.game === 'passport' && <PassportCard code={code} me={me} stamp={step.options[0] || step.title} />}
      {step?.kind === 'vote' && step.shiftFrom && closed && votes[step.shiftFrom] && votes[step.id] && (
        <p className="game-box" role="status">
          {votes[step.shiftFrom] === votes[step.id]
            ? <>You kept your vote: <strong>{votes[step.id]}</strong>.</>
            : <>You changed your mind: <strong>{votes[step.shiftFrom]}</strong> <span aria-label="to">→</span> <strong>{votes[step.id]}</strong>.</>}
        </p>
      )}
      {step?.activity?.game === 'stoplight' && step.activity.mode === 'compare' && (
        <MyStoplight steps={caseData.steps} votes={votes} />
      )}

      {prompt && (
        <div className="prompt" role="status">
          <span className="prompt-label">Your job now</span>
          {prompt}
        </div>
      )}

      {step?.kind === 'vote' && (
        <section className="vote-box" aria-label="Your vote">
          {room.phase === 'results' || timeUp ? (
            <p className="muted">
              {timeUp && room.phase !== 'results' ? 'Time is up! ' : 'Voting is closed. '}{votes[step.id] ? <>You voted <strong>{votes[step.id]}</strong>. </> : null}
              Look at the main screen for the results.
            </p>
          ) : (
            <>
              <div className="vote-options">
                {step.options.map((o) => (
                  <button
                    key={o}
                    className={'btn vote' + (votes[step.id] === o ? ' chosen' : '')}
                    aria-pressed={votes[step.id] === o}
                    disabled={!!sending}
                    onClick={() => vote(o)}
                  >
                    {votes[step.id] === o ? 'Chosen: ' : ''}{o}
                  </button>
                ))}
              </div>
              <p className="small muted" role="status">
                {sending ? 'Saving your vote...' : votes[step.id] ? 'Vote saved. You can change it until the host closes voting.' : 'Tap your choice.'}
              </p>
              {voteError && <p className="error" role="alert">{voteError.message}</p>}
            </>
          )}
        </section>
      )}

      {room.step >= caseData.steps.length && (
        <section className="step-card"><h2 className="step-title">The game is over. Thank you!</h2></section>
      )}
    </main>
  )
}

// The player's own alone and watched results, side by side.
function MyStoplight({ steps, votes }) {
  const find = (mode) => {
    const s = steps.find((x) => x.activity.game === 'stoplight' && x.activity.mode === mode)
    return s ? readStoplight(votes[s.id]) : null
  }
  const a = find('alone')
  const w = find('watched')
  if (!a && !w) return null
  return (
    <div className="game-box">
      <h3>Your results</h3>
      <p><span aria-hidden="true">🤫</span> Alone: you went on yellow <strong>{a ? a.g : '?'} of {STOPLIGHT_ROUNDS}</strong></p>
      <p><span aria-hidden="true">👀</span> Watched: you went on yellow <strong>{w ? w.g : '?'} of {STOPLIGHT_ROUNDS}</strong></p>
    </div>
  )
}
