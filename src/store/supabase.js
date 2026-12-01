// LIVE MODE store, using the free Supabase database.
// To stay inside the free plan:
//   Players only listen for changes to their room (new step).
//   Votes are saved as rows. Only the host screen listens to votes and counts them.
//   Votes are never sent out to every device.
import { createClient } from '@supabase/supabase-js'

export function makeSupabaseStore(url, anonKey) {
  const db = createClient(url, anonKey, { realtime: { params: { eventsPerSecond: 10 } } })

  const fail = (error) => {
    if (error) throw new Error(error.message || 'Something went wrong with the database.')
  }

  // Room watchers on this device, so the host screen updates right away after a change.
  const roomWatchers = {}
  const playerWatchers = {}

  async function getRoom(code) {
    const { data, error } = await db.from('rooms').select('*').eq('code', code).maybeSingle()
    fail(error)
    return data
  }

  // Listens on one channel, and also loads fresh data when it reconnects.
  // Listens for live changes. As a backup, it also checks by itself:
  // every few seconds if the live connection is down, and every slowPollMs if it is working.
  function watchTable(name, table, filter, reload, slowPollMs = 15000) {
    let live = false
    let last = 0
    const check = () => { last = Date.now(); reload() }
    check()
    const timer = setInterval(() => {
      const wait = live ? slowPollMs : 3000
      if (Date.now() - last >= wait) check()
    }, 1000)
    const ch = db
      .channel(name)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => check())
      .subscribe((status) => {
        live = status === 'SUBSCRIBED'
        if (live) check()
      })
    return () => { clearInterval(timer); db.removeChannel(ch) }
  }

  return {
    mode: 'live',

    async createRoom(caseId) {
      const { data, error } = await db.rpc('create_room', { p_case_id: caseId })
      fail(error)
      return { code: data.code, hostKey: data.host_key }
    },

    getRoom,

    async setStep(code, hostKey, step, phase) {
      const { error } = await db.rpc('set_step', { p_code: code, p_host_key: hostKey, p_step: step, p_phase: phase })
      fail(error)
      ;(roomWatchers[code] || []).forEach((fn) => fn())
    },

    watchRoom(code, cb) {
      let last = ''
      const reload = async () => {
        try {
          const room = await getRoom(code)
          const s = JSON.stringify(room)
          if (s !== last) { last = s; cb(room) }
        } catch (e) { console.warn(e) }
      }
      ;(roomWatchers[code] ||= new Set()).add(reload)
      const stop = watchTable('room_' + code, 'rooms', 'code=eq.' + code, reload)
      return () => { roomWatchers[code].delete(reload); stop() }
    },

    async joinRoom(code, nickname, roles, passport = null) {
      const { data, error } = await db.rpc('join_room', {
        p_code: code,
        p_nickname: nickname.trim(),
        p_roles: roles.map((r) => ({ id: r.id, max: r.max })),
        p_passport: passport || null,
      })
      fail(error)
      return data
    },

    async getMe(playerId, passport) {
      const { data, error } = await db.rpc('get_me', { p_player_id: playerId, p_passport: passport })
      fail(error)
      return data
    },

    async setRole(code, hostKey, playerId, role) {
      const { error } = await db.rpc('set_role', { p_code: code, p_host_key: hostKey, p_player_id: playerId, p_role: role })
      fail(error)
      ;(playerWatchers[code] || []).forEach((fn) => fn())
    },

    watchPlayers(code, cb) {
      const reload = async () => {
        const { data, error } = await db
          .from('players').select('id, room_code, nickname, role, joined_at').eq('room_code', code).order('joined_at')
        if (!error) cb(data)
      }
      ;(playerWatchers[code] ||= new Set()).add(reload)
      const stop = watchTable('players_' + code, 'players', 'room_code=eq.' + code, debounce(reload, 400), 5000)
      return () => { playerWatchers[code].delete(reload); stop() }
    },

    async submitAnswer(code, playerId, passport, stepId, value) {
      const { error } = await db.rpc('submit_answer', {
        p_code: code, p_player_id: playerId, p_passport: passport, p_step_id: stepId, p_value: value,
      })
      fail(error)
    },

    // Youth Verdict Report: every room, player (no Passport codes), and answer. Read in pages of 1000.
    async reportData() {
      const pages = async (table, cols, order) => {
        const all = []
        for (let from = 0; ; from += 1000) {
          const { data, error } = await db.from(table).select(cols).order(order).range(from, from + 999)
          fail(error)
          all.push(...data)
          if (data.length < 1000) break
        }
        return all
      }
      const [rooms, players, answers] = await Promise.all([
        pages('rooms', 'code, case_id, created_at', 'code'),
        pages('players', 'id, room_code, role, joined_at', 'id'),
        pages('answers', 'id, room_code, player_id, step_id, value', 'id'),
      ])
      return { rooms, players, answers }
    },

    async addStamp(code, playerId, passport, stamp) {
      const { data, error } = await db.rpc('add_stamp', { p_code: code, p_player_id: playerId, p_passport: passport, p_stamp: stamp })
      fail(error)
      return data
    },

    async getStamps(passport) {
      const { data, error } = await db.rpc('get_stamps', { p_passport: passport })
      fail(error)
      return data
    },

    async submitFeedback(code, playerId, passport, stepId, answers) {
      const { error } = await db.rpc('submit_feedback', {
        p_code: code, p_player_id: playerId, p_passport: passport, p_step_id: stepId, p_answers: answers,
      })
      fail(error)
    },

    watchAnswers(code, cb) {
      // Supabase sends at most 1000 rows at a time, so read the answers in pages.
      // A full game with 200 players has about 1600 answers.
      const reload = async () => {
        const all = []
        for (let from = 0; ; from += 1000) {
          const { data, error } = await db
            .from('answers').select('id, room_code, player_id, step_id, value')
            .eq('room_code', code).order('id').range(from, from + 999)
          if (error) return
          all.push(...data)
          if (data.length < 1000) break
        }
        cb(all)
      }
      return watchTable('answers_' + code, 'answers', 'room_code=eq.' + code, debounce(reload, 500), 4000)
    },
  }
}

// When many votes arrive at once, wait a moment and load them all together.
function debounce(fn, ms) {
  let t = null
  const run = () => { clearTimeout(t); t = setTimeout(fn, ms) }
  run.flush = fn
  return run
}
