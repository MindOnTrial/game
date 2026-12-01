// SOUND, made in the browser (Web Audio). Nothing is downloaded.
// Calm music: a soft, quiet chord. Hot rounds: a heartbeat that gets faster.
let ctx = null
let master = null
let calm = null
let beatTimer = null
let bpm = 70

const KEY = 'mot_sound'
export const soundOn = () => localStorage.getItem(KEY) !== 'off'
export function setSoundOn(on) {
  localStorage.setItem(KEY, on ? 'on' : 'off')
  if (!on) { stopCalm(); stopHeartbeat() }
}

// Browsers only allow sound after a click. Call this from a click.
export function unlockSound() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0.6
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
}

export function startCalm() {
  if (!ctx || !soundOn() || calm) return
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 3)
  gain.connect(master)
  const oscs = [196, 246.94, 293.66].map((f, i) => {
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = f
    o.detune.value = (i - 1) * 4
    o.connect(gain)
    o.start()
    return o
  })
  calm = { gain, oscs }
}
export function stopCalm() {
  if (!calm || !ctx) return
  const { gain, oscs } = calm
  calm = null
  gain.gain.cancelScheduledValues(ctx.currentTime)
  gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1)
  setTimeout(() => oscs.forEach((o) => o.stop()), 1200)
}

function thump(at, strength) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'sine'
  o.frequency.setValueAtTime(70, at)
  o.frequency.exponentialRampToValueAtTime(40, at + 0.12)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(strength, at + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
  o.connect(g); g.connect(master)
  o.start(at); o.stop(at + 0.2)
}

export function startHeartbeat(startBpm = 70) {
  if (!ctx || !soundOn()) return
  bpm = startBpm
  if (beatTimer) return
  const beat = () => {
    if (!ctx) return
    const t = ctx.currentTime + 0.02
    thump(t, 0.9)          // lub
    thump(t + 0.18, 0.55)  // dub
    beatTimer = setTimeout(beat, 60000 / bpm)
  }
  beat()
}
export const setHeartbeatRate = (b) => { bpm = Math.max(40, Math.min(180, b)) }
export function stopHeartbeat() {
  clearTimeout(beatTimer)
  beatTimer = null
}
