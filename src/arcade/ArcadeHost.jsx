import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/vt323/400.css'
import './arcade.css'
import { store } from '../store/index.js'
import { useGame } from '../lib/useGame.js'
import { joinLink, go } from '../lib/router.js'
import { useCountdown } from '../games/Extras.jsx'
import { computeBoard, winners, starsFor, readJSON, EVENT_TYPES, PROGRESSIVE, compareResult, shiftOf, bossResult } from './scoring.js'
import { DriveRace } from './Drive.jsx'
import { WireAnswer } from './Wire.jsx'
import { CourtScene, ObjectionKey, DecryptBoard } from './Court.jsx'
import { SupremeScene, BossSprite, Podium } from './Boss.jsx'
import { sfx, unlockSfx, sfxOn, setSfxOn } from './sfx.js'
import { Typewriter, ArcadeButton, BigButton, TimerBar, Avatar, PixelBrain, LevelMap, Confetti, Sources } from './ui.jsx'
import { RestaurantScene } from './Hunt.jsx'

export const TIMED = ['hunt', 'predict', 'vote', 'quiz', 'drive', 'wire', 'objection', 'decrypt', 'boss', 'bosswager']
const EVENTS = EVENT_TYPES
const OPT_COLORS = ['#3ee6ff', '#ffc23a', '#ff6db3', '#3dff8f']
const LETTERS = ['A', 'B', 'C', 'D']
export const parsePhase = (p) => { const v = readJSON(p); return v && typeof v === 'object' ? v : { s: p === 'results' ? 'res' : 'play' } }

export default function ArcadeHost({ code }) {
  const hostKey = localStorage.getItem('mot_host_' + code)
  const { room, caseData, error } = useGame(code)
  const [people, setPeople] = useState([])
  const [answers, setAnswers] = useState([])
  const [sound, setSound] = useState(sfxOn)
  useEffect(() => (hostKey ? store.watchPlayers(code, setPeople) : undefined), [code, hostKey])
  useEffect(() => (hostKey ? store.watchAnswers(code, setAnswers) : undefined), [code, hostKey])

  const steps = caseData?.arcadeSteps || []
  const players = useMemo(() => people.filter((p) => p.role !== 'audience'), [people])
  const phase = parsePhase(room?.phase)
  const idx = room?.step ?? -1
  const step = idx >= 0 ? steps[idx] : null
  const timed = !!step && TIMED.includes(step.type)
  const playing = timed && phase.s === 'play'
  const left = useCountdown(step?.id, step?.timer, playing)
  const stepAnswers = useMemo(() => (step ? answers.filter((a) => a.step_id === step.id) : []), [answers, step])
  // In the Evidence Hunt, phones save after every clue; a player is "done" only when they finish.
  const doneCount = PROGRESSIVE.includes(step?.type) ? stepAnswers.filter((a) => readJSON(a.value)?.done).length : stepAnswers.length
  const resolvedUpTo = phase.s === 'res' || step?.type === 'compare' ? idx : idx - 1
  const full = useMemo(() => computeBoard(steps, answers, players, resolvedUpTo), [steps, answers, players, resolvedUpTo])
  const before = useMemo(() => computeBoard(steps, answers, players, Math.max(-1, full.lastEventStep - 1)), [steps, answers, players, full.lastEventStep])

  const move = useCallback(async (nextIdx, s, extra = {}) => {
    try { await store.setStep(code, hostKey, nextIdx, JSON.stringify({ s, b: extra.b ?? phase.b ?? {}, r: extra.r ?? {} })) } catch (e) { console.warn(e) }
  }, [code, hostKey, phase.b])

  // Close a timed step: work out scores and results, and send them to every phone.
  const close = useCallback(() => {
    if (!step) return
    const b = EVENTS.includes(step.type) ? computeBoard(steps, answers, players, idx).board : phase.b
    const r = {}
    if (step.type === 'vote') r.top = winners(step.options, stepAnswers).top
    move(idx, 'res', { b, r })
  }, [step, steps, answers, players, idx, phase.b, stepAnswers, move])

  const next = useCallback(() => {
    if (!room) return
    if (playing) return close()
    if (idx >= steps.length - 1) return
    const nextStep = steps[idx + 1]
    if (nextStep?.type === 'compare') {
      const c = compareResult(steps, answers, nextStep)
      return move(idx + 1, 'play', { b: computeBoard(steps, answers, players, idx + 1).board, r: { top: [c.truth] } })
    }
    const r = nextStep?.type === 'complete' ? { stars: starsFor(full.levelAcc[nextStep.level] ?? full.accuracy) } : {}
    move(idx + 1, 'play', { r })
  }, [room, playing, close, idx, steps, move, full, answers, players])
  const back = () => { if (idx > -1) move(idx - 1, 'play') }

  // Late answers (sent just as time ran out) still count: recount and resend the scores if they change.
  useEffect(() => {
    if (phase.s !== 'res' || !step || !EVENTS.includes(step.type)) return
    const t = setTimeout(() => {
      const b = computeBoard(steps, answers, players, idx).board
      if (JSON.stringify(b) !== JSON.stringify(phase.b || {})) {
        const r = step.type === 'vote' ? { top: winners(step.options, stepAnswers).top } : phase.r
        move(idx, 'res', { b, r })
      }
    }, 1200)
    return () => clearTimeout(t)
  }, [answers, phase.s, step?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Close by itself when time runs out or everyone has answered.
  const closing = useRef(null)
  useEffect(() => {
    if (!playing) return
    const all = players.length > 0 && doneCount >= players.length
    if ((left === 0 || all) && closing.current !== step.id) {
      closing.current = step.id
      setTimeout(close, all ? 800 : 300)
    }
  }, [playing, left, doneCount, players.length, step, close])

  // Sounds for the room (shared through Zoom).
  useEffect(() => {
    if (!step) return
    if (step.type === 'map' || step.type === 'complete') sfx.levelUp(); else sfx.whoosh()
  }, [step?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if ((phase.s === 'res' && EVENTS.includes(step?.type)) || step?.type === 'compare') sfx.correct() }, [phase.s, step?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); next() } if (e.key === 'ArrowLeft') back() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!hostKey) return <div className="arcade"><div className="arcade-inner aplayer"><p className="px c-pink">NOT THE HOST</p><p>This browser did not make room {code}.</p><BigButton onClick={() => go('host')}>MAKE A NEW ROOM</BigButton></div></div>
  if (error) return <div className="arcade"><p>{error}</p></div>
  if (!room || !caseData) return <div className="arcade"><p className="px" style={{ padding: 40 }}>LOADING...</p></div>

  const level = caseData.levels.find((l) => l.n === step?.level) || caseData.levels[0]
  const starsOf = Object.fromEntries(Object.entries(full.levelAcc).map(([n, a]) => [n, starsFor(a)]))
  const topRows = full.ranked.slice(0, step?.type === 'complete' ? 5 : 3)
  const rankBefore = Object.fromEntries(before.ranked.map((r, i) => [r.p.id, i + 1]))

  return (
    <div className={'arcade lvl' + (step?.level || 1)} onPointerDown={unlockSfx}>
      <div className="stars" />
      <div className="arcade-inner ahost">
        <header className="ahost-top">
          <img src="logo.webp" alt="" />
          <span className="px glow c-cyan" style={{ fontSize: 14 }}>{step ? 'LEVEL ' + level.n + ': ' + level.name.toUpperCase() : 'VERDICT LAB'}</span>
          <span className="apill c-amber" style={{ marginLeft: 'auto' }}>ROOM {code}</span>
          <span className="apill c-green">{players.length} PLAYING</span>
        </header>

        <main className="ahost-stage">
          {!step && <Lobby code={code} caseData={caseData} players={players} />}
          {step?.type === 'map' && (
            <div className="pop" style={{ textAlign: 'center' }}>
              <p className="px glow c-cyan ahost-title">LEVEL {level.n}: {level.name.toUpperCase()}</p>
              <LevelMap levels={caseData.levels} current={level.n} cleared={caseData.levels.filter((l) => l.n < level.n).map((l) => l.n)} stars={starsOf} />
            </div>
          )}
          {step?.type === 'brief' && (
            <div className="ahost-cols">
              <div><p className="px glow c-amber ahost-title">{step.title.toUpperCase()}</p>
                {step.lines.map((l, i) => <p key={i} className="ahost-big">&gt; <Typewriter text={l} speed={34} /></p>)}
                <Sources nums={step.sources} /></div>
              {step.brain ? <PixelBrain lit={step.brain} size={380} /> : step.scene === 'court' ? <div className="scene court-scene"><CourtScene /></div> : step.scene === 'supreme' ? <div className="scene supreme-scene"><SupremeScene /></div> : <div className="scene"><RestaurantScene found={[]} /></div>}
            </div>
          )}
          {step?.type === 'drive' && (
            <div>
              <p className={'px glow ahost-title ' + (step.watched ? 'c-pink' : 'c-green')}>{step.title.toUpperCase()}</p>
              <p className="ahost-big" style={{ margin: '6px 0' }}>{step.prompt}</p>
              {playing && <TimerBar left={left} total={step.timer} />}
              <p className="px c-green" style={{ fontSize: 14 }}>{doneCount}/{players.length} FINISHED</p>
              <DriveRace step={step} players={players} stepAnswers={stepAnswers} res={phase.s === 'res'} />
            </div>
          )}
          {step?.type === 'objection' && (phase.s === 'res' ? (
            <div><p className="px glow c-pink ahost-title">{step.title.toUpperCase()}</p><ObjectionKey step={step} answers={stepAnswers} /><Sources nums={step.sources} /></div>
          ) : (
            <div className="ahost-cols">
              <div><p className="px glow c-pink ahost-title">{step.title.toUpperCase()}</p>
                <p className="ahost-big">{step.prompt}</p><p className="c-dim">{step.note}</p>
                {playing && <TimerBar left={left} total={step.timer} />}
                <p className="px c-green" style={{ fontSize: 14 }}>{doneCount}/{players.length} DONE</p></div>
              <div className="scene court-scene"><CourtScene /></div>
            </div>))}
          {step?.type === 'boss' && (() => { const b = bossResult(step, stepAnswers, players.length); return (
            <div className="ahost-cols">
              <div>
                <p className="px glow c-purple ahost-title">FINAL BOSS: {step.title.toUpperCase()}</p>
                <p className="ahost-big">{step.prompt}</p>
                {playing && <TimerBar left={left} total={step.timer} />}
                <p className="px c-green" style={{ fontSize: 14 }}>{doneCount}/{players.length} DONE · {b.hits} HITS</p>
                {phase.s === 'res' && <p className={'px glow pop ' + (b.defeated ? 'c-green' : 'c-pink')} style={{ fontSize: 'clamp(20px,2.4vw,40px)' }}>{b.defeated ? 'BOSS DEFEATED! +500 EACH' : 'THE BOSS SURVIVED!'}</p>}
              </div>
              <BossSprite hp={b.hp} left={b.left} hurt={b.hits} />
              {phase.s === 'res' && b.defeated && <Confetti count={40} />}
            </div>) })()}
          {step?.type === 'final' && (
            <div style={{ textAlign: 'center' }}>
              <Confetti count={60} />
              <p className="px glow c-amber pop" style={{ fontSize: 'clamp(22px,2.8vw,46px)', margin: 0 }}>{step.title.toUpperCase()}</p>
              <Podium ranked={full.ranked} />
              <LevelMap levels={caseData.levels} current={99} cleared={caseData.levels.map((l) => l.n)} stars={starsOf} />
              <p className="c-dim" style={{ margin: 0 }}>{step.next}</p>
            </div>
          )}
          {step?.type === 'decrypt' && (
            <div>
              <p className="px glow c-green ahost-title">{step.title.toUpperCase()}</p>
              <p className="ahost-big" style={{ margin: '4px 0' }}>{step.prompt}</p>
              {playing && <TimerBar left={left} total={step.timer} />}
              <p className="px c-green" style={{ fontSize: 14 }}>{doneCount}/{players.length} HACKED</p>
              <DecryptBoard step={step} res={phase.s === 'res'} /><Sources nums={step.sources} />
            </div>
          )}
          {step?.type === 'compare' && <Compare step={step} steps={steps} answers={answers} phase={phase} />}
          {step?.type === 'wire' && (
            <div className="ahost-cols">
              <div>
                <p className="px glow c-green ahost-title">{step.title.toUpperCase()}</p>
                <p className="ahost-big">{step.prompt}</p>
                {playing && <TimerBar left={left} total={step.timer} />}
                <p className="px c-green" style={{ fontSize: 14 }}>{doneCount}/{players.length} DONE</p>
              </div>
              <div>{phase.s === 'res' ? <WireAnswer step={step} /> : <PixelBrain lit={step.pairs.map((p) => p.area)} size={380} />}</div>
            </div>
          )}
          {step?.type === 'hunt' && (
            <div className="ahost-cols">
              <div className="scene"><RestaurantScene found={[]} showAll={phase.s === 'res'} />{phase.s === 'play' && <span className="scan-sweep" />}</div>
              <div>
                <p className="px glow c-cyan ahost-title">{step.title.toUpperCase()}</p>
                <p className="ahost-big">{step.prompt}</p>
                {playing && <TimerBar left={left} total={step.timer} />}
                <p className="px c-green" style={{ fontSize: 16 }}>{doneCount}/{players.length} DONE</p>
                {phase.s === 'res' && <p className="ahost-big pop">Average: {avgClues(stepAnswers, step)} of {step.clues.length} clues</p>}
              </div>
            </div>
          )}
          {step?.type === 'clues' && (() => { const hunt = steps.find((x) => x.id === step.of); return (
            <div><p className="px glow c-amber ahost-title">{step.title.toUpperCase()}</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 12 }}>
                {hunt.clues.map((c, i) => <div key={c.id} className="acard pop" style={{ animationDelay: i * 0.25 + 's' }}><p className="px c-green" style={{ fontSize: 13 }}>[OK] {c.label.toUpperCase()}</p><p style={{ margin: '8px 0 0' }}>{c.fact}</p></div>)}
              </div><Sources nums={step.sources} /></div>) })()}
          {step?.type === 'card' && (
            <div className={step.brain || step.scene ? 'ahost-cols' : ''}>
              <div className={'acard acard-' + step.lens}><p className={'px glow ahost-title ' + (step.lens === 'law' ? 'c-amber' : 'c-green')}>{step.title.toUpperCase()}</p>
                {step.lines.map((l, i) => <p key={i} className="ahost-big">&gt; <Typewriter text={l} speed={30} /></p>)}
                <Sources nums={step.sources} /></div>
              {step.brain && <PixelBrain lit={step.brain} size={380} />}
              {step.scene === 'supreme' && <div className="scene supreme-scene"><SupremeScene /></div>}
            </div>
          )}
          {['predict', 'vote', 'quiz', 'bosswager'].includes(step?.type) && (
            <QuestionView step={step} phase={phase} playing={playing} left={left} stepAnswers={stepAnswers} players={players} steps={steps} answers={answers} />
          )}
          {step?.type === 'clash' && <Clash step={step} players={players} />}
          {step?.type === 'complete' && (
            <div style={{ textAlign: 'center' }}>
              <Confetti count={40} />
              <p className="px glow c-green pop" style={{ fontSize: 'clamp(24px,3vw,48px)', margin: 0 }}>LEVEL {level.n} COMPLETE!</p>
              <p className="pop" style={{ fontSize: 60, color: '#ffc23a', margin: '10px 0' }}>{'★'.repeat(phase.r?.stars || 1)}{'☆'.repeat(3 - (phase.r?.stars || 1))}</p>
              <LevelMap levels={caseData.levels} current={level.n + 1} cleared={caseData.levels.filter((l) => l.n <= level.n).map((l) => l.n)} stars={{ ...starsOf, [level.n]: phase.r?.stars || 1 }} />
              <p className="c-dim">{step.next}</p>
            </div>
          )}
          {(step?.type === 'complete' || (phase.s === 'res' && ['vote', 'quiz', 'drive', 'wire', 'objection', 'decrypt', 'boss', 'bosswager'].includes(step?.type))) && topRows.length > 0 && (
            <div className="acard" style={{ maxWidth: 760, margin: '0 auto', width: '100%' }}>
              <p className="px c-dim" style={{ fontSize: 12, margin: '0 0 6px' }}>LEADERBOARD</p>
              {topRows.map(({ p, s }, i) => {
                const was = rankBefore[p.id]; const moved = was ? was - (i + 1) : 0
                return <div key={p.id} className="lb-row pop" style={{ animationDelay: i * 0.1 + 's' }}><span className="px" style={{ fontSize: 14, width: 34 }}>{i + 1}</span><Avatar id={p.id} />{p.nickname}{s.streak >= 2 && <span className="c-pink"> 🔥x{s.streak}</span>}<span className="pts">{s.score}</span>{moved > 0 && <span className="up">▲{moved}</span>}{moved < 0 && <span className="down">▼{-moved}</span>}</div>
              })}
            </div>
          )}
        </main>

        <footer className="ahost-bottom">
          <button className="ghostbtn" onClick={back} disabled={idx < 0}>◀ BACK</button>
          <span className="c-dim">{idx < 0 ? 'Lobby' : 'Step ' + (idx + 1) + ' of ' + steps.length}</span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 12 }}>
            <button className="ghostbtn" onClick={() => { const on = !sound; setSound(on); setSfxOn(on) }}>{sound ? 'SOUND ON' : 'SOUND OFF'}</button>
            <BigButton onClick={next} disabled={idx >= steps.length - 1 && !playing}>{idx < 0 ? 'PRESS START' : playing ? 'TIME UP!' : 'NEXT ▶'}</BigButton>
          </div>
        </footer>
      </div>
    </div>
  )
}

function avgClues(answers, step) {
  const ns = answers.map((a) => (readJSON(a.value)?.found || []).length)
  return ns.length ? (ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(1) : 0
}

function Lobby({ code, caseData, players }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <img src="logo.webp" alt="" style={{ width: 110, borderRadius: '50%' }} />
      <p className="px glow c-purple" style={{ fontSize: 'clamp(22px,2.6vw,42px)', margin: '8px 0' }}>VERDICT LAB</p>
      <p className="c-dim" style={{ margin: 0 }}>{caseData.title}</p>
      <p style={{ margin: '14px 0 0' }}>Join at <b className="c-cyan">{joinLink(code).replace(/^https?:\/\//, '').split('#')[0]}</b></p>
      <p className="px lobby-code" style={{ color: '#ffc23a' }}>{code}</p>
      <div className="lobby-crowd">{players.map((p) => <span key={p.id}><Avatar id={p.id} />{p.nickname}</span>)}</div>
      {!players.length && <p className="c-dim">Waiting for players<span className="cursor" /></p>}
    </div>
  )
}

function QuestionView({ step, phase, playing, left, stepAnswers, players, steps, answers }) {
  const res = phase.s === 'res'
  const options = step.options || steps.find((x) => x.id === step.about)?.options || []
  const counts = options.map((_, i) => stepAnswers.filter((a) => readJSON(a.value)?.pick === i).length)
  const max = Math.max(1, ...counts)
  const total = stepAnswers.length
  let predictLine = null
  const fa = step.shiftFrom ? answers.filter((a) => a.step_id === step.shiftFrom) : []
  const before = fa.length ? options.map((_, i) => Math.round((fa.filter((a) => readJSON(a.value)?.pick === i).length / fa.length) * 100)) : null
  if (step.type === 'vote' && res) {
    const preds = steps.filter((p) => p.type === 'predict' && p.about === step.id).flatMap((p) => answers.filter((a) => a.step_id === p.id))
    const right = preds.filter((a) => (phase.r?.top || []).includes(readJSON(a.value)?.pick)).length
    predictLine = preds.length ? right + ' of ' + preds.length + ' predicted the room right!' : null
  }
  return (
    <div>
      <p className={'px glow ahost-title ' + (step.type === 'vote' ? 'c-pink' : step.type === 'quiz' ? 'c-green' : step.type === 'bosswager' ? 'c-purple' : 'c-amber')}>{step.title.toUpperCase()}</p>
      <p className="ahost-big">{step.question}</p>
      {step.type === 'vote' && !res && <p className="c-dim">Vote what YOU really think. Your vote never costs points.</p>}
      {step.type === 'bosswager' && !res && <p className="c-dim">Bet some or ALL of your points on the real answer.</p>}
      {playing && <TimerBar left={left} total={step.timer} />}
      {!res && <p className="px c-green" style={{ fontSize: 14 }}>{total}/{players.length} LOCKED IN</p>}
      {(!res || step.type === 'predict') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + options.length + ',1fr)', gap: 16 }}>
          {options.map((o, i) => <ArcadeButton key={o} letter={LETTERS[i]} label={o} index={i} disabled />)}
        </div>
      )}
      {res && step.type === 'predict' && <p className="ahost-big pop c-amber">Predictions locked! {step.about?.includes('vote') ? 'Results after the vote.' : 'Results soon.'}</p>}
      {res && step.type !== 'predict' && (
        <div className="bars pop">
          {options.map((o, i) => (
            <div key={o} className="bar-r">
              <span className="px" style={{ fontSize: 14 }}>{LETTERS[i]}: {o}{(step.type === 'quiz' || step.type === 'bosswager') && i === step.answer ? ' ✔' : ''}{before ? <span className="c-dim" style={{ display: 'block', fontSize: 10, marginTop: 4 }}>FIRST: {before[i]}%</span> : null}</span>
              <span className="bar-t"><span className="bar-f" style={{ width: (counts[i] / max) * 100 + '%', background: OPT_COLORS[i] }} /></span>
              <span className="px">{total ? Math.round((counts[i] / total) * 100) : 0}%</span>
            </div>
          ))}
          {step.shiftFrom && (() => { const sh = shiftOf(step, answers)
            return <p className="ahost-big c-amber" style={{ margin: 0 }}><span className="px c-cyan" style={{ fontSize: 14 }}>VERDICT SHIFT </span>🔀 {sh.changed} of {sh.both} changed their minds{predictLine ? '. 🔮 ' + predictLine : ''}</p> })()}
          {predictLine && !step.shiftFrom && <p className="ahost-big c-amber">🔮 {predictLine}</p>}
          {(step.type === 'quiz' || step.type === 'bosswager') && <p className="ahost-big c-green">Right answer: {options[step.answer]}</p>}
        </div>
      )}
    </div>
  )
}

function Clash({ step, players }) {
  const [turn, setTurn] = useState(null)
  const left = useCountdown(turn, step.turn || 30, !!turn)
  const name = (role) => players.filter((p) => p.role === role).map((p) => p.nickname).join(', ') || 'nobody yet'
  return (
    <div style={{ textAlign: 'center' }}>
      <p className="px glow c-pink ahost-title">{step.title.toUpperCase()}</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 24, alignItems: 'center', margin: '20px 0' }}>
        <div className={'acard' + (turn === 'prosecution' ? ' pop' : '')} style={{ borderColor: turn === 'prosecution' ? '#ff4fa3' : undefined }}><p className="px c-pink" style={{ fontSize: 14 }}>PROSECUTION</p><p className="ahost-big">{name('prosecution')}</p></div>
        <p className="px glow c-amber" style={{ fontSize: 30 }}>VS</p>
        <div className={'acard' + (turn === 'defense' ? ' pop' : '')} style={{ borderColor: turn === 'defense' ? '#3ee6ff' : undefined }}><p className="px c-cyan" style={{ fontSize: 14 }}>DEFENSE</p><p className="ahost-big">{name('defense')}</p></div>
      </div>
      {turn && <TimerBar left={left ?? 0} total={step.turn || 30} />}
      <div style={{ display: 'flex', gap: 16, justifyContent: 'center', maxWidth: 700, margin: '0 auto' }}>
        <BigButton color="purple" onClick={() => setTurn('prosecution')}>PROSECUTION GO</BigButton>
        <BigButton color="green" onClick={() => setTurn('defense')}>DEFENSE GO</BigButton>
      </div>
    </div>
  )
}

function Compare({ step, steps, answers, phase }) {
  const c = compareResult(steps, answers, step)
  const pct = (x) => Math.round(x * 100)
  const said = ['MORE risks', 'about the SAME risks', 'FEWER risks'][c.truth]
  const preds = steps.filter((p) => p.type === 'predict' && p.about === step.id).flatMap((p) => answers.filter((a) => a.step_id === p.id))
  const right = preds.filter((a) => readJSON(a.value)?.pick === c.truth).length
  return (
    <div>
      <p className="px glow c-green ahost-title">{step.title.toUpperCase()}</p>
      <p className="c-dim" style={{ margin: '4px 0 10px' }}>Our room tonight: how often we chose GO on yellow. (A game, not science.)</p>
      <div className="bars pop">
        {[['ALONE', c.alone, '#3ee6ff'], ['WATCHED', c.watched, '#ff6db3']].map(([n, v, col]) => (
          <div key={n} className="bar-r"><span className="px" style={{ fontSize: 16 }}>{n}</span>
            <span className="bar-t"><span className="bar-f" style={{ width: pct(v) + '%', background: col }} /></span><span className="px">{pct(v)}%</span></div>
        ))}
      </div>
      <p className="ahost-big c-amber pop">When watched, we took {said}.{preds.length ? ' 🔮 ' + right + ' of ' + preds.length + ' predicted it!' : ''}</p>
      <div className="acard acard-neuro">{step.lines.map((l, i) => <p key={i} style={{ margin: '4px 0' }}>&gt; <Typewriter text={l} speed={30} /></p>)}<Sources nums={step.sources} /></div>
    </div>
  )
}
