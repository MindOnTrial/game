// ARCADE SCORING. Points only for things with a real answer: clues found, predictions about the room,
// fact checks, and lawyers moving jurors. A player's own vote never earns or loses points.
export const keyOf = (id) => id.slice(0, 8)

export function readJSON(v) { try { return JSON.parse(v) } catch { return null } }

// Most common answers (ties: all of them count as right).
export function winners(options, answers) {
  const counts = options.map((_, i) => answers.filter((a) => readJSON(a.value)?.pick === i).length)
  const top = Math.max(0, ...counts)
  return { counts, top: top > 0 ? counts.map((c, i) => (c === top ? i : -1)).filter((i) => i >= 0) : [] }
}

// resolvedUpTo: index of the last step whose results are final.
export function computeBoard(steps, answers, players, resolvedUpTo) {
  const by = {}
  answers.forEach((a) => { (by[a.step_id] ||= []).push(a) })
  const people = players.filter((p) => p.role !== 'audience')
  const state = Object.fromEntries(people.map((p) => [p.id, { score: 0, delta: 0, streak: 0, right: 0, tries: 0 }]))
  const lv = {}
  let level = 1
  const event = (pid, pts, correct) => {
    const s = state[pid]; if (!s) return
    s.tries += correct === null ? 0 : 1
    if (correct !== null) { const l = (lv[level] ||= { tries: 0, right: 0 }); l.tries += 1; if (correct) l.right += 1 }
    if (correct === true) { s.streak += 1; s.right += 1; if (s.streak >= 2) pts += 100 * (s.streak - 1) } else if (correct === false) s.streak = 0
    s.score = Math.max(0, s.score + pts)
    s.delta += pts
  }
  let lastEventStep = -1
  steps.forEach((st, i) => {
    if (i > resolvedUpTo) return
    level = st.level || level
    const isEvent = EVENT_TYPES.includes(st.type)
    if (isEvent) { Object.values(state).forEach((s) => { s.delta = 0 }); lastEventStep = i }
    if (st.type === 'hunt') {
      const limit = (st.timer || 30) * 1000
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const n = (v.found || []).filter((c) => st.clues.some((k) => k.id === c)).length
        const all = n === st.clues.length
        event(a.player_id, 150 * n + (all ? Math.round(300 * Math.max(0, 1 - v.ms / limit)) : 0), all)
      })
    }
    const resolvePredicts = (top) => steps.filter((p) => p.type === 'predict' && p.about === st.id).forEach((p) => {
      const limit = (p.timer || 20) * 1000
      ;(by[p.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const ok = top.includes(v.pick)
        event(a.player_id, ok ? v.wager * 2 + Math.round(100 * Math.max(0, 1 - v.ms / limit)) : -Math.round(v.wager / 2), ok)
      })
    })
    if (st.type === 'drive') {
      ;(by[st.id] || []).forEach((a) => {
        const r = driveResult(st, readJSON(a.value)); if (!r) return
        event(a.player_id, Math.round(Math.max(100, 1000 - 30 * r.time)), null)
      })
    }
    if (st.type === 'compare') resolvePredicts([compareResult(steps, answers, st).truth])
    if (st.type === 'wire') {
      const limit = (st.timer || 25) * 1000
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const ok = Math.min(v.ok || 0, st.pairs.length), all = ok === st.pairs.length
        event(a.player_id, Math.max(0, 200 * ok - 50 * (v.miss || 0)) + (all ? Math.round(400 * Math.max(0, 1 - v.ms / limit)) : 0), all)
      })
    }
    if (st.type === 'boss') {
      const limit = (st.timer || 35) * 1000
      const b = bossResult(st, by[st.id] || [], people.length)
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const ans = (v.ans || []).slice(0, st.questions.length)
        const right = ans.filter((x, k) => x === st.questions[k].a).length
        const all = right === st.questions.length
        event(a.player_id, 100 * right + (all ? Math.round(300 * Math.max(0, 1 - v.ms / limit)) : 0) + (b.defeated && ans.length ? 500 : 0), right >= Math.ceil(st.questions.length * 0.75))
      })
    }
    if (st.type === 'bosswager') {
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); const s = state[a.player_id]; if (!v || !s) return
        const w = Math.round(s.score * Math.min(1, Math.max(0, v.pct || 0)))
        const ok = v.pick === st.answer
        event(a.player_id, ok ? w : -w, ok)
      })
    }
    if (st.type === 'objection') {
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const marks = (v.marks || []).slice(0, st.lines.length)
        let pts = 0, right = 0
        marks.forEach((obj, k) => { const fair = st.lines[k].fair; if (obj && !fair) pts += 150; if (obj && fair) pts -= 75; if (obj !== fair) right += 1 })
        event(a.player_id, pts, right === st.lines.length)
      })
    }
    if (st.type === 'decrypt') {
      const limit = (st.timer || 40) * 1000
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const n = Math.min(v.solved || 0, st.words.length), all = n === st.words.length
        event(a.player_id, Math.max(0, 250 * n - 25 * (v.miss || 0)) + (all ? Math.round(300 * Math.max(0, 1 - v.ms / limit)) : 0), all)
      })
    }
    if (st.type === 'vote') {
      const votes = by[st.id] || []
      const w = winners(st.options, votes)
      resolvePredicts(w.top)
      if (st.shiftFrom) {
        // Verdict Shift: lawyers earn points for every juror who moved toward their side.
        const first = Object.fromEntries((by[st.shiftFrom] || []).map((a) => [a.player_id, readJSON(a.value)?.pick]))
        people.filter((p) => st.sides?.[p.role]).forEach((lawyer) => {
          const wt = st.sides[lawyer.role]
          const pts = votes.filter((a) => a.player_id !== lawyer.id && first[a.player_id] !== undefined)
            .reduce((sum, a) => sum + 150 * ((wt[readJSON(a.value)?.pick] || 0) - (wt[first[a.player_id]] || 0)), 0)
          event(lawyer.id, Math.round(pts), null)
        })
        return
      }
      // lawyers earn points for jurors on their side
      people.filter((p) => st.sides?.[p.role]).forEach((lawyer) => {
        const weights = st.sides[lawyer.role]
        const pts = votes.filter((a) => a.player_id !== lawyer.id).reduce((sum, a) => sum + 50 * (weights[readJSON(a.value)?.pick] || 0), 0)
        event(lawyer.id, Math.round(pts), null)
      })
    }
    if (st.type === 'quiz') {
      const limit = (st.timer || 12) * 1000
      ;(by[st.id] || []).forEach((a) => {
        const v = readJSON(a.value); if (!v) return
        const ok = v.pick === st.answer
        event(a.player_id, ok ? 500 + Math.round(500 * Math.max(0, 1 - v.ms / limit)) : 0, ok)
      })
    }
  })
  const ranked = people.map((p) => ({ p, s: state[p.id] })).sort((a, b) => b.s.score - a.s.score || a.p.nickname.localeCompare(b.p.nickname))
  const board = {}
  ranked.forEach(({ p, s }, i) => { board[keyOf(p.id)] = [s.score, s.delta, i + 1, s.streak] })
  const tries = ranked.reduce((n, r) => n + r.s.tries, 0)
  const right = ranked.reduce((n, r) => n + r.s.right, 0)
  const levelAcc = Object.fromEntries(Object.entries(lv).map(([k, l]) => [k, l.tries ? l.right / l.tries : 0]))
  return { board, ranked, accuracy: tries ? right / tries : 0, levelAcc, lastEventStep }
}

export const EVENT_TYPES = ['hunt', 'vote', 'quiz', 'drive', 'compare', 'wire', 'objection', 'decrypt', 'boss', 'bosswager']
// Steps where phones save progress as they go; a player counts as finished only when done is true.
export const PROGRESSIVE = ['hunt', 'drive', 'wire', 'objection', 'decrypt', 'boss']

// STOPLIGHT RUN. Each light: GO (fast, but may crash) or STOP (safe, but costs time).
// Race time = thinking time + time lost to stops and crashes. Lights not reached count as stops.
export function driveResult(st, v) {
  if (!v) return null
  const lights = (v.lights || []).slice(0, st.lights)
  const go = lights.filter((l) => l.c === 'go').length
  const crashes = lights.filter((l) => l.crash).length
  const stops = lights.length - go + (st.lights - lights.length)
  const think = lights.reduce((t, l) => t + Math.min(l.ms || 0, 2000), 0) / 1000 + (st.lights - lights.length) * 2
  const time = Math.round((think + stops * st.stopCost + crashes * st.crashCost) * 10) / 10
  return { time, go, crashes, decided: lights.length }
}

// Share of yellow lights where players chose GO, for one run.
export function goRate(st, answers) {
  let go = 0, n = 0
  answers.filter((a) => a.step_id === st.id).forEach((a) => { const r = driveResult(st, readJSON(a.value)); if (r) { go += r.go; n += r.decided } })
  return n ? go / n : 0
}

// Did the room take more risks when watched? 0 more, 1 about the same, 2 fewer.
export function compareResult(steps, answers, st) {
  const [a, w] = st.of.map((id) => steps.find((x) => x.id === id))
  const alone = goRate(a, answers), watched = goRate(w, answers)
  const diff = watched - alone
  return { alone, watched, truth: diff > 0.05 ? 0 : diff < -0.05 ? 2 : 1 }
}

export const starsFor = (accuracy) => (accuracy >= 0.75 ? 3 : accuracy >= 0.45 ? 2 : 1)

const AVATARS = ['🦉', '🦊', '🐙', '🐸', '🐱', '🐼', '🦄', '🐯', '🐧', '🐨', '🦖', '🐝']
const AV_COLORS = ['#ffc23a', '#3ee6ff', '#ff4fa3', '#3dff8f', '#b57bff', '#ff8a3a']
export function avatarOf(id) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return { emoji: AVATARS[h % AVATARS.length], color: AV_COLORS[(h >>> 4) % AV_COLORS.length] }
}

// Verdict Shift between two votes: how many players changed their answer.
export function shiftOf(st, answers) {
  const first = Object.fromEntries(answers.filter((a) => a.step_id === st.shiftFrom).map((a) => [a.player_id, readJSON(a.value)?.pick]))
  const pairs = answers.filter((a) => a.step_id === st.id && first[a.player_id] !== undefined).map((a) => [first[a.player_id], readJSON(a.value)?.pick])
  return { both: pairs.length, changed: pairs.filter(([x, y]) => x !== y).length }
}

// BOSS BATTLE: every right answer from anyone in the room is one hit.
export function bossResult(st, stepAnswers, playerCount) {
  const hp = Math.max(4, Math.round(Math.max(1, playerCount) * st.questions.length * 0.75))
  let hits = 0
  stepAnswers.forEach((a) => { const ans = readJSON(a.value)?.ans || []; ans.slice(0, st.questions.length).forEach((x, k) => { if (x === st.questions[k].a) hits += 1 }) })
  return { hp, hits, left: Math.max(0, hp - hits), defeated: hits >= hp }
}
