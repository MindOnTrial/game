import { useEffect, useRef, useState } from 'react'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/vt323/400.css'
import './arcade.css'
import { store } from '../store/index.js'
import { useGame } from '../lib/useGame.js'
import { go } from '../lib/router.js'
import { showPassport } from '../lib/codes.js'
import { keyOf, readJSON, driveResult, compareResult } from './scoring.js'
import { DrivePlay } from './Drive.jsx'
import { WirePlay, WireAnswer } from './Wire.jsx'
import { ObjectionPlay, ObjectionKey, DecryptPlay } from './Court.jsx'
import { BossPlay, WagerPlay } from './Boss.jsx'
import { sfx, unlockSfx, sfxOn, setSfxOn } from './sfx.js'
import { ArcadeButton, BigButton, TimerBar, Avatar, PixelBrain, Confetti, Sources, Typewriter } from './ui.jsx'
import { HuntPlay } from './Hunt.jsx'
import { useCountdown } from '../games/Extras.jsx'
import { parsePhase, TIMED } from './ArcadeHost.jsx'

const LETTERS = ['A', 'B', 'C', 'D']

function useMe(code, room) {
  const saved = JSON.parse(sessionStorage.getItem('mot_me_' + code) || 'null')
  const [me, setMe] = useState(undefined)
  useEffect(() => {
    if (!saved) { go('join/' + code); return }
    store.getMe(saved.id, saved.passport).then((p) => { if (!p) { sessionStorage.removeItem('mot_me_' + code); go('join/' + code) } else setMe(p) })
  }, [code, room?.step]) // eslint-disable-line react-hooks/exhaustive-deps
  return me
}

export default function ArcadePlayer({ code }) {
  const { room, caseData, error } = useGame(code)
  const me = useMe(code, room)
  const key = 'mot_votes_' + code
  const [mine, setMine] = useState(() => JSON.parse(sessionStorage.getItem(key) || '{}'))
  const [sound, setSound] = useState(sfxOn)
  const steps = caseData?.arcadeSteps || []
  const phase = parsePhase(room?.phase)
  const idx = room?.step ?? -1
  const step = idx >= 0 ? steps[idx] : null
  const res = phase.s === 'res'
  const playing = !!step && TIMED.includes(step.type) && !res
  const left = useCountdown(step?.id, step?.timer, playing)
  const startedAt = useRef(Date.now())
  useEffect(() => { startedAt.current = Date.now(); if (step) sfx.whoosh() }, [step?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (stepId, value) => {
    const next = { ...mine, [stepId]: value }
    setMine(next); sessionStorage.setItem(key, JSON.stringify(next))
    try { await store.submitAnswer(code, me.id, me.passport, stepId, value) } catch (e) { console.warn(e) }
  }

  const my = me && phase.b ? phase.b[keyOf(me.id)] : null
  const [score, delta, rank, streak] = my || [0, 0, 0, 0]
  // Result sounds and confetti, once per result.
  const resKey = res && step ? step.id : null
  const [party, setParty] = useState(null)
  useEffect(() => {
    if (!resKey || !my) return
    if (['hunt', 'vote', 'quiz', 'drive', 'wire', 'objection', 'decrypt', 'boss', 'bosswager'].includes(step.type)) {
      if (delta > 0) { sfx.correct(); if (streak >= 2) setTimeout(sfx.streak, 400); setParty(resKey) } else if (delta < 0 || step.type === 'quiz') sfx.wrong()
    }
  }, [resKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step?.type === 'complete' || step?.type === 'final') { sfx.levelUp(); setParty('done' + step.id) } }, [step?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <div className="arcade"><p>{error}</p></div>
  if (!room || !caseData || !me) return <div className="arcade"><p className="px" style={{ padding: 30 }}>LOADING...</p></div>

  const role = caseData.roles.find((r) => r.id === me.role)
  const level = caseData.levels.find((l) => l.n === step?.level)
  const pts = (d) => <p className="px ap-pts pop">{d > 0 ? '+' + d : d}</p>

  return (
    <div className={'arcade lvl' + (step?.level || 1)} onPointerDown={unlockSfx}>
      <div className="stars" />
      {party && <Confetti key={party} />}
      <div className="arcade-inner aplayer">
        <div className="ap-top">
          <Avatar id={me.id} size={36} /><span>{me.nickname}</span>
          {streak >= 2 && <span className="px c-pink" style={{ fontSize: 11 }}>🔥x{streak}</span>}
          <span className="score">{score}</span>
          <button className="mute" aria-label={sound ? 'Sound off' : 'Sound on'} onClick={() => { const on = !sound; setSound(on); setSfxOn(on) }}>{sound ? '🔊' : '🔇'}</button>
        </div>

        {!step && (
          <div className="ap-center pop">
            <Avatar id={me.id} size={96} />
            <p className="px glow c-purple" style={{ fontSize: 18 }}>YOU'RE IN!</p>
            <p><span className="rolebadge c-amber">{role?.name}</span></p>
            <p className="c-dim">{role?.instructions}</p>
            <p style={{ fontSize: 20 }}>Passport code: <b className="c-cyan">{showPassport(me.passport)}</b></p>
            <p className="px c-dim" style={{ fontSize: 11 }}>WATCH THE BIG SCREEN<span className="cursor" /></p>
          </div>
        )}
        {step?.type === 'map' && (
          <div className="ap-center pop"><p style={{ fontSize: 70, margin: 0 }}>{level.icon}</p><p className="px glow c-cyan" style={{ fontSize: 18 }}>LEVEL {level.n}</p><p style={{ fontSize: 36 }}>{level.name}</p><p className="px c-dim" style={{ fontSize: 11 }}>GET READY!</p></div>
        )}
        {(step?.type === 'brief' || step?.type === 'card') && (
          <div className={'acard ' + (step.lens ? 'acard-' + step.lens : '')}>
            <p className={'px glow ' + (step.lens === 'neuro' ? 'c-green' : 'c-amber')} style={{ fontSize: 14 }}>{step.title.toUpperCase()}</p>
            {step.lines.map((l, i) => <p key={i} className="ap-q">&gt; <Typewriter text={l} sound={false} /></p>)}
            {step.brain && <PixelBrain lit={step.brain} />}
            {step.prompts?.[me.role] && <p className="acard" style={{ borderColor: '#ff4fa3', marginTop: 12 }}><span className="px c-pink" style={{ fontSize: 11 }}>YOUR JOB</span><br />{step.prompts[me.role]}</p>}
            <Sources nums={step.sources} />
          </div>
        )}
        {step?.type === 'hunt' && (
          <div>
            <p className="px glow c-cyan" style={{ fontSize: 14, margin: '0 0 6px' }}>EVIDENCE HUNT</p>
            <p style={{ margin: '0 0 8px' }}>{step.prompt}</p>
            {playing && <TimerBar left={left} total={step.timer} />}
            <HuntPlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} startedAt={startedAt.current} />
            {res && my && pts(delta)}
          </div>
        )}
        {step?.type === 'drive' && (
          <div>
            <p className={'px glow ' + (step.watched ? 'c-pink' : 'c-green')} style={{ fontSize: 13, margin: '0 0 6px' }}>{step.title.toUpperCase()}</p>
            {playing && <TimerBar left={left} total={step.timer} />}
            {!res && <DrivePlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} watched={step.watched} />}
            {res && (() => { const r = driveResult(step, readJSON(mine[step.id] || '') || { lights: [] }); return (
              <div className="ap-result pop"><p className="px glow c-green" style={{ fontSize: 18 }}>YOUR TIME: {r.time}s</p>
                <p>{r.go} GO · {r.decided - r.go} STOP · {r.crashes} 💥</p>{my && pts(delta)}</div>) })()}
          </div>
        )}
        {step?.type === 'compare' && (() => {
          const runs = step.of.map((id) => steps.find((x) => x.id === id))
          const [a, w] = runs.map((st) => driveResult(st, readJSON(mine[st.id] || '') || { lights: [] }))
          const truth = phase.r?.top?.[0] ?? compareResult(steps, [], step).truth
          const pred = steps.find((p) => p.type === 'predict' && p.about === step.id)
          const pv = pred ? readJSON(mine[pred.id] || '') : null
          return (
            <div className="ap-result pop">
              <p className="px glow c-green" style={{ fontSize: 16 }}>LAB RESULTS</p>
              <p>You chose GO <b className="c-cyan">{a.go}x</b> alone and <b className="c-pink">{w.go}x</b> watched.</p>
              <p className="c-amber">The room took {['MORE', 'about the SAME', 'FEWER'][truth]} risks when watched.</p>
              {pv && <p className={'px ' + (pv.pick === truth ? 'c-green' : 'c-pink')} style={{ fontSize: 16 }}>{pv.pick === truth ? 'YOU CALLED IT!' : 'NOT THIS TIME'}</p>}
              {my && pv && pts(delta)}
            </div>)
        })()}
        {step?.type === 'wire' && (
          <div>
            <p className="px glow c-green" style={{ fontSize: 13, margin: '0 0 6px' }}>BRAIN WIRING</p>
            <p style={{ margin: '0 0 8px' }}>{step.prompt}</p>
            {playing && <TimerBar left={left} total={step.timer} />}
            {!res && <WirePlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} seed={me.id} startedAt={startedAt.current} />}
            {res && <div className="ap-result pop" style={{ paddingTop: 4 }}>{my && pts(delta)}<WireAnswer step={step} /></div>}
          </div>
        )}
        {step?.type === 'objection' && (
          <div>
            <p className="px glow c-pink" style={{ fontSize: 13, margin: '0 0 6px' }}>OBJECTION!</p>
            {!res && <><p style={{ margin: '0 0 4px' }}>{step.prompt}</p>{playing && <TimerBar left={left} total={step.timer} />}
              <ObjectionPlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} /></>}
            {res && <div className="pop">{my && pts(delta)}<ObjectionKey step={step} mine={readJSON(mine[step.id] || '')?.marks || []} /></div>}
          </div>
        )}
        {step?.type === 'decrypt' && (
          <div>
            <p className="px glow c-green" style={{ fontSize: 13, margin: '0 0 6px' }}>DECRYPT THE LAW</p>
            {playing && <TimerBar left={left} total={step.timer} />}
            {!res && <DecryptPlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} seed={me.id} startedAt={startedAt.current} />}
            {res && <div className="ap-result pop">{my && pts(delta)}<div className="term" style={{ textAlign: 'left' }}><p className="term-head">&gt; ACCESS GRANTED</p><p>{step.before} <b className="c-green">{step.words[0]}</b> {step.join} <b className="c-green">{step.words[1]}</b> {step.after}</p></div></div>}
          </div>
        )}
        {step?.type === 'boss' && (
          <div>
            <p className="px glow c-purple" style={{ fontSize: 13, margin: '0 0 6px' }}>FINAL BOSS</p>
            {!res && <><p style={{ margin: '0 0 4px' }}>{step.prompt}</p>{playing && <TimerBar left={left} total={step.timer} />}
              <BossPlay key={step.id} step={step} closed={res} saved={mine[step.id]} onSave={(v) => save(step.id, v)} startedAt={startedAt.current} /></>}
            {res && <div className="ap-result pop">{my && pts(delta)}<p className="c-dim">Look at the big screen!</p></div>}
          </div>
        )}
        {step?.type === 'bosswager' && (() => { const v = readJSON(mine[step.id] || ''); return (
          <div>
            <p className="px glow c-purple" style={{ fontSize: 13, margin: '0 0 6px' }}>{step.title.toUpperCase()}</p>
            <p className="ap-q">{step.question}</p>
            {playing && <TimerBar left={left} total={step.timer} />}
            {!res && <WagerPlay step={step} score={score} saved={mine[step.id]} playing={playing} onSave={(x) => save(step.id, JSON.stringify(x))} />}
            {res && <div className="ap-result pop">
              <p className={'px glow ' + (v?.pick === step.answer ? 'c-green' : 'c-pink')} style={{ fontSize: 20 }}>{!v ? 'NO BET' : v.pick === step.answer ? 'YOU WON THE BET!' : 'YOU LOST THE BET!'}</p>
              {my && v && pts(delta)}<p>Answer: <b className="c-green">{step.options[step.answer]}</b></p></div>}
          </div>) })()}
        {step?.type === 'final' && (
          <div className="ap-center pop">
            <p className="px glow c-amber" style={{ fontSize: 16 }}>{rank === 1 ? '👑 CHAMPION! 👑' : 'GAME OVER'}</p>
            <Avatar id={me.id} size={90} />
            <p className="px" style={{ fontSize: 14 }}>FINAL RANK #{rank || '?'}</p>
            <p className="px ap-pts">{score} PTS</p>
            <p className="c-dim">{step.next}</p>
          </div>
        )}
        {step?.type === 'clues' && (() => { const hunt = steps.find((x) => x.id === step.of); const got = readJSON(mine[hunt.id] || '')?.found || []; return (
          <div><p className="px glow c-amber" style={{ fontSize: 14 }}>YOU FOUND {got.length}/{hunt.clues.length}</p>
            {hunt.clues.map((c) => <div key={c.id} className="acard" style={{ marginBottom: 10, borderColor: got.includes(c.id) ? '#3dff8f' : undefined }}><b className={got.includes(c.id) ? 'c-green' : 'c-dim'}>{got.includes(c.id) ? '[OK] ' : '[MISSED] '}{c.label}</b><br />{c.fact}</div>)}
          </div>) })()}
        {step?.type === 'predict' && <Predict step={step} steps={steps} res={res} playing={playing} left={left} saved={mine[step.id]} onSave={(v) => save(step.id, JSON.stringify({ ...v, ms: Date.now() - startedAt.current }))} />}
        {step?.type === 'clash' && (
          <div className="ap-center">
            <p className="px glow c-pink" style={{ fontSize: 16 }}>THE CLASH</p>
            <div className="acard pop" style={{ borderColor: me.role === 'juror' ? undefined : '#ff4fa3' }}><p className="ap-q" style={{ margin: 0 }}>{step.prompts[me.role] || step.prompts.juror}</p></div>
          </div>
        )}
        {step?.type === 'vote' && <Vote step={step} steps={steps} res={res} playing={playing} left={left} phase={phase} mine={mine} delta={delta} my={my}
          onPick={(i) => save(step.id, JSON.stringify({ pick: i, ms: Date.now() - startedAt.current }))} />}
        {step?.type === 'quiz' && <Quiz step={step} res={res} playing={playing} left={left} saved={mine[step.id]} delta={delta} my={my}
          onPick={(i) => save(step.id, JSON.stringify({ pick: i, ms: Date.now() - startedAt.current }))} />}
        {step?.type === 'complete' && (
          <div className="ap-center pop">
            <p className="px glow c-green" style={{ fontSize: 18 }}>LEVEL {level.n} COMPLETE!</p>
            <p style={{ fontSize: 54, color: '#ffc23a', margin: '6px 0' }}>{'★'.repeat(phase.r?.stars || 1)}{'☆'.repeat(3 - (phase.r?.stars || 1))}</p>
            <p className="px" style={{ fontSize: 14 }}>RANK #{rank || '?'}</p>
            <p className="px ap-pts">{score} PTS</p>
            <p className="c-dim">{step.next}</p>
          </div>
        )}
      </div>
    </div>
  )
}

function Predict({ step, steps, res, playing, left, saved, onSave }) {
  const options = step.options || steps.find((x) => x.id === step.about)?.options || []
  const prior = readJSON(saved || '')
  const [pick, setPick] = useState(prior?.pick ?? null)
  const [wager, setWager] = useState(prior?.wager ?? 300)
  const locked = !!prior
  return (
    <div>
      <p className="px glow c-amber" style={{ fontSize: 13, margin: '0 0 8px' }}>PREDICT AND WAGER</p>
      <p className="ap-q">{step.question}</p>
      {playing && <TimerBar left={left} total={step.timer} />}
      {options.map((o, i) => <ArcadeButton key={o} letter={LETTERS[i]} label={o} index={i} selected={pick === i} disabled={locked || res} onClick={() => setPick(i)} />)}
      {!locked && !res && (
        <>
          <p className="px c-dim" style={{ fontSize: 11, margin: '6px 0 0' }}>YOUR WAGER</p>
          <div className="coins">{[100, 300, 500].map((w) => <button key={w} className={'coin' + (wager === w ? ' on' : '')} onClick={() => { sfx.coin(); setWager(w) }}>{w}</button>)}</div>
          <BigButton disabled={pick === null} onClick={() => onSave({ pick, wager })}>LOCK IT IN!</BigButton>
          <p className="c-dim" style={{ fontSize: 20 }}>Right: win 2x your wager. Wrong: lose half.</p>
        </>
      )}
      {locked && <p className="px c-green pop" style={{ fontSize: 13, textAlign: 'center' }}>LOCKED IN! {prior.wager} ON {LETTERS[prior.pick]}<br /><span className="c-dim" style={{ fontSize: 10 }}>{step.reveal || 'RESULTS AFTER THE VOTE'}</span></p>}
      {!locked && res && <p className="px c-pink" style={{ fontSize: 13, textAlign: 'center' }}>TOO LATE!</p>}
    </div>
  )
}

function Vote({ step, steps, res, playing, left, phase, mine, delta, my, onPick }) {
  const v = readJSON(mine[step.id] || '')
  if (res) {
    const top = phase.r?.top || []
    const pred = steps.find((p) => p.type === 'predict' && p.about === step.id)
    const pv = pred ? readJSON(mine[pred.id] || '') : null
    const right = pv && top.includes(pv.pick)
    return (
      <div className="ap-result pop">
        <p className="c-dim" style={{ margin: 0 }}>Most of the room said</p>
        <p className="px glow c-amber" style={{ fontSize: 18 }}>{top.map((i) => step.options[i]).join(' / ') || 'nothing yet'}</p>
        {pv && <p className={'px ' + (right ? 'c-green' : 'c-pink')} style={{ fontSize: 16 }}>{right ? 'YOU CALLED IT!' : 'NOT THIS TIME'}</p>}
        {my && <p className="px ap-pts">{delta > 0 ? '+' + delta : delta}</p>}
        <p className="c-dim">{v ? 'You voted: ' + step.options[v.pick] + '. Your own vote never costs points.' : 'You did not vote.'}</p>
        {step.shiftFrom && v && (() => { const f = readJSON(mine[step.shiftFrom] || ''); return f ? <p className="px c-cyan" style={{ fontSize: 12 }}>{f.pick === v.pick ? 'YOU STOOD YOUR GROUND' : 'YOU CHANGED YOUR MIND: ' + step.options[f.pick].toUpperCase() + ' → ' + step.options[v.pick].toUpperCase()}</p> : null })()}
      </div>
    )
  }
  return (
    <div>
      <p className="px glow c-pink" style={{ fontSize: 13, margin: '0 0 8px' }}>YOUR VERDICT</p>
      <p className="ap-q">{step.question}</p>
      <p className="c-dim" style={{ fontSize: 20, marginTop: -6 }}>Vote what YOU think. It never costs points.</p>
      {playing && <TimerBar left={left} total={step.timer} />}
      {step.options.map((o, i) => <ArcadeButton key={o} letter={LETTERS[i]} label={o} index={i} selected={v?.pick === i} onClick={() => onPick(i)} />)}
      {v && <p className="px c-green" style={{ fontSize: 11, textAlign: 'center' }}>SAVED. YOU CAN CHANGE IT UNTIL TIME RUNS OUT.</p>}
    </div>
  )
}

function Quiz({ step, res, playing, left, saved, delta, my, onPick }) {
  const v = readJSON(saved || '')
  if (res) {
    const ok = v && v.pick === step.answer
    return (
      <div className="ap-result pop">
        <p className={'px glow ' + (ok ? 'c-green' : 'c-pink')} style={{ fontSize: 22 }}>{ok ? 'CORRECT!' : v ? 'NOPE!' : 'TOO SLOW!'}</p>
        {my && <p className="px ap-pts">{delta > 0 ? '+' + delta : delta}</p>}
        <p>Answer: <b className="c-green">{step.options[step.answer]}</b></p>
      </div>
    )
  }
  return (
    <div>
      <p className="px glow c-green" style={{ fontSize: 13, margin: '0 0 8px' }}>FACT CHECK</p>
      <p className="ap-q">{step.question}</p>
      {playing && <TimerBar left={left} total={step.timer} />}
      {step.options.map((o, i) => <ArcadeButton key={o} letter={LETTERS[i]} label={o} index={i} selected={v?.pick === i} disabled={!!v} onClick={() => onPick(i)} />)}
      {v && <p className="px c-green" style={{ fontSize: 11, textAlign: 'center' }}>LOCKED IN!</p>}
    </div>
  )
}
