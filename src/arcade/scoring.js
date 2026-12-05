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
  const event = (pid, pts, correct) => {
    const s = state[pid]; if (!s) return
    s.tries += correct === null ? 0 : 1
    if (correct === true) { s.streak += 1; s.right += 1; if (s.streak >= 2) pts += 100 * (s.streak - 1) } else if (correct === false) s.streak = 0
    s.score = Math.max(0, s.score + pts)
    s.delta += pts
  }
  let lastEventStep = -1
  steps.forEach((st, i) => {
    if (i > resolvedUpTo) return
    const isEvent = st.type === 'hunt' || st.type === 'vote' || st.type === 'quiz'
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
    if (st.type === 'vote') {
      const votes = by[st.id] || []
      const w = winners(st.options, votes)
      // predictions about this vote
      steps.filter((p) => p.type === 'predict' && p.about === st.id).forEach((p) => {
        const limit = (p.timer || 20) * 1000
        ;(by[p.id] || []).forEach((a) => {
          const v = readJSON(a.value); if (!v) return
          const ok = w.top.includes(v.pick)
          event(a.player_id, ok ? v.wager * 2 + Math.round(100 * Math.max(0, 1 - v.ms / limit)) : -Math.round(v.wager / 2), ok)
        })
      })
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
  return { board, ranked, accuracy: tries ? right / tries : 0, lastEventStep }
}

export const starsFor = (accuracy) => (accuracy >= 0.75 ? 3 : accuracy >= 0.45 ? 2 : 1)

const AVATARS = ['🦉', '🦊', '🐙', '🐸', '🐱', '🐼', '🦄', '🐯', '🐧', '🐨', '🦖', '🐝']
const AV_COLORS = ['#ffc23a', '#3ee6ff', '#ff4fa3', '#3dff8f', '#b57bff', '#ff8a3a']
export function avatarOf(id) {
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return { emoji: AVATARS[h % AVATARS.length], color: AV_COLORS[(h >> 4) % AV_COLORS.length] }
}
