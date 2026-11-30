import { useEffect, useRef, useState } from 'react'

// STOPLIGHT CHALLENGE
// Drive through 6 traffic lights. When a light turns yellow, choose: Stop (safe, but you lose time)
// or Go (faster, but you might crash). Based on the driving game used in teen brain studies.
export const STOPLIGHT_ROUNDS = 6
const CRASH_CHANCE = 0.35
const TIME = { base: 1, stop: 3, made: 0, crash: 6 } // seconds added to your time

export function readStoplight(value) {
  try { const v = JSON.parse(value); return typeof v.g === 'number' ? v : null } catch { return null }
}

export default function Stoplight({ mode, closed, saved, onDone }) {
  const [stage, setStage] = useState(saved ? 'done' : 'intro') // intro, drive, yellow, stopped, made, crash, done
  const [round, setRound] = useState(0)
  const [carX, setCarX] = useState(4)
  const [speed, setSpeed] = useState(0)
  const [tally, setTally] = useState({ g: 0, s: 0, c: 0, t: 0 })
  const timers = useRef([])
  const choiceRef = useRef(null)
  const roundRef = useRef(0)
  const tallyRef = useRef({ g: 0, s: 0, c: 0, t: 0 })

  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)) }
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  function startRound(r) {
    roundRef.current = r
    setRound(r)
    choiceRef.current = null
    setSpeed(0); setCarX(4); setStage('drive')
    // Drive toward the light. It turns yellow at a random moment.
    later(() => { setSpeed(1400); setCarX(38) }, 50)
    later(() => {
      setStage('yellow')
      setSpeed(1500); setCarX(64)
      later(() => { if (!choiceRef.current) choose('go') }, 1500) // no choice means the car keeps going
    }, 1400 + Math.random() * 700)
  }

  function choose(c) {
    if (choiceRef.current) return
    choiceRef.current = c
    timers.current.forEach(clearTimeout); timers.current = []
    if (c === 'stop') {
      setSpeed(250); setCarX((x) => Math.min(x, 60))
      setStage('stopped')
      finishRound({ s: 1, t: TIME.base + TIME.stop }, 2000)
    } else {
      const crash = Math.random() < CRASH_CHANCE
      setSpeed(500); setCarX(crash ? 76 : 100)
      setStage(crash ? 'crash' : 'made')
      finishRound({ g: 1, c: crash ? 1 : 0, t: TIME.base + (crash ? TIME.crash : TIME.made) }, 1500)
    }
  }

  function finishRound(add, wait) {
    const t = tallyRef.current
    const next = { g: t.g + (add.g || 0), s: t.s + (add.s || 0), c: t.c + (add.c || 0), t: t.t + add.t }
    tallyRef.current = next
    setTally(next)
    later(() => {
      const r = roundRef.current
      if (r + 1 < STOPLIGHT_ROUNDS) startRound(r + 1)
      else { setStage('done'); onDone(JSON.stringify(next)) }
    }, wait)
  }

  // Keyboard: S to stop, G to go.
  useEffect(() => {
    const onKey = (e) => {
      if (stage !== 'yellow') return
      if (e.key === 's' || e.key === 'S') choose('stop')
      if (e.key === 'g' || e.key === 'G') choose('go')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (stage === 'done') {
    const r = readStoplight(saved) || tally
    return (
      <div className="game-box" role="status">
        <h3>Finished!</h3>
        <p>You went on yellow <strong>{r.g} of {STOPLIGHT_ROUNDS}</strong> times and crashed <strong>{r.c}</strong> {r.c === 1 ? 'time' : 'times'}.</p>
        <p>Your time: <strong>{r.t} seconds</strong></p>
        <p className="muted">Look at the main screen.</p>
      </div>
    )
  }
  if (closed) return <div className="game-box"><p>Time is up for this game. Look at the main screen.</p></div>

  if (stage === 'intro') {
    return (
      <div className="game-box">
        {mode === 'watched'
          ? <p className="watched-banner"><span aria-hidden="true">👀</span> Everyone is watching you now! Your results will show on the main screen.</p>
          : <p className="alone-banner"><span aria-hidden="true">🤫</span> You are playing alone. Nobody will see your results.</p>}
        <p>Get through {STOPLIGHT_ROUNDS} traffic lights as fast as you can.</p>
        <p>When a light turns <strong>yellow</strong>: <strong>Stop</strong> is safe but slow. <strong>Go</strong> is fast, but you might crash.</p>
        <button className="btn big" onClick={() => startRound(0)}>Start driving</button>
      </div>
    )
  }

  const light = stage === 'drive' || stage === 'made' ? 'green' : stage === 'yellow' ? 'yellow' : 'red'
  const message = {
    drive: 'Driving...',
    yellow: 'Yellow light! Stop or Go?',
    stopped: 'You stopped. Waiting for green...',
    made: 'You made it!',
    crash: 'Crash! You lose time.',
  }[stage]

  return (
    <div className="game-box">
      <p className="game-count">Light {round + 1} of {STOPLIGHT_ROUNDS} <span className="muted">Time: {tally.t} s</span></p>
      <div className="road" aria-hidden="true">
        <div className={'traffic-light light-' + light}>
          <span className="lamp red" /><span className="lamp yellow" /><span className="lamp green" />
        </div>
        <div className="stop-line" />
        <div className="car" style={{ left: carX + '%', transitionDuration: speed + 'ms' }}>
          {stage === 'crash' ? '💥' : '🚗'}
        </div>
      </div>
      <p className={'light-word light-word-' + light} role="status" aria-live="assertive">
        Light: {light.toUpperCase()}. {message}
      </p>
      <div className="stop-go">
        <button className="btn big stop-btn" disabled={stage !== 'yellow'} onClick={() => choose('stop')}>Stop (S)</button>
        <button className="btn big go-btn" disabled={stage !== 'yellow'} onClick={() => choose('go')}>Go (G)</button>
      </div>
    </div>
  )
}
