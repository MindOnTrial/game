// 8 BIT SOUND EFFECTS, made in the browser with square waves. Nothing is downloaded.
let ctx = null
let out = null
const KEY = 'mot_arcade_sound'
export const sfxOn = () => localStorage.getItem(KEY) !== 'off'
export const setSfxOn = (on) => localStorage.setItem(KEY, on ? 'on' : 'off')

// Browsers only allow sound after a tap or click.
export function unlockSfx() {
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  if (!ctx) { ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.18; out.connect(ctx.destination) }
  if (ctx.state === 'suspended') ctx.resume()
}

function tone(freq, start, dur, type = 'square', vol = 1) {
  if (!ctx || !sfxOn()) return
  const t = ctx.currentTime + start
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type; o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02)
}
const seq = (notes, step = 0.08, type = 'square') => notes.forEach((f, i) => f && tone(f, i * step, step * 0.95, type))

export const sfx = {
  blip: () => tone(880 + Math.random() * 120, 0, 0.03, 'square', 0.35),
  tap: () => tone(660, 0, 0.06),
  select: () => seq([523, 784], 0.05),
  coin: () => seq([988, 1319], 0.07),
  correct: () => seq([523, 659, 784, 1047], 0.08),
  wrong: () => { tone(180, 0, 0.25, 'sawtooth', 0.6); tone(140, 0.12, 0.3, 'sawtooth', 0.6) },
  found: () => seq([784, 1047, 1319], 0.05),
  nope: () => tone(220, 0, 0.08, 'square', 0.4),
  tick: () => tone(1200, 0, 0.03, 'square', 0.4),
  whoosh: () => seq([392, 523, 659], 0.04, 'triangle'),
  levelUp: () => seq([523, 523, 659, 784, 0, 659, 784, 1047, 1047], 0.09),
  streak: () => seq([659, 880, 1175], 0.06),
}
