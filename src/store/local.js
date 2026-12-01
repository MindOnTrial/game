// TEST MODE store. Everything is kept in this browser only (localStorage),
// so you can open the host and several players in different tabs of ONE computer.
// It works the same way as the Supabase store, so screens do not need to change.
import { newRoomCode, newPassportCode, newSecret, newId } from '../lib/codes.js'
import { pickRole } from '../lib/roles.js'

// Each record is saved under its own key, like "mot_t1:answers:<id>".
// This way two tabs that save at the same moment never overwrite each other.
const PREFIX = 'mot_t1:'
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('mot_test_db') : null
const listeners = new Set()

function all(table) {
  const out = []
  const start = PREFIX + table + ':'
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k && k.startsWith(start)) {
      try { out.push(JSON.parse(localStorage.getItem(k))) } catch { /* skip broken record */ }
    }
  }
  return out
}
function get(table, id) {
  try { return JSON.parse(localStorage.getItem(PREFIX + table + ':' + id)) } catch { return null }
}
function put(table, id, value) {
  localStorage.setItem(PREFIX + table + ':' + id, JSON.stringify(value))
  channel?.postMessage('changed')
  listeners.forEach((fn) => fn())
}
channel?.addEventListener('message', () => listeners.forEach((fn) => fn()))
window.addEventListener('storage', (e) => { if (e.key?.startsWith(PREFIX)) listeners.forEach((fn) => fn()) })

function onChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const later = (v) => new Promise((res) => setTimeout(() => res(v), 30))
const publicPlayer = ({ passport, ...p }) => p

export const localStore = {
  mode: 'test',

  async createRoom(caseId) {
    let code = newRoomCode()
    while (get('rooms', code)) code = newRoomCode()
    const hostKey = newSecret()
    put('secrets', code, { code, hostKey })
    put('rooms', code, { code, case_id: caseId, step: -1, phase: 'show', created_at: new Date().toISOString() })
    return later({ code, hostKey })
  },

  async getRoom(code) {
    return later(get('rooms', code))
  },

  async setStep(code, hostKey, step, phase) {
    if (get('secrets', code)?.hostKey !== hostKey) throw new Error('Only the host can change the step.')
    put('rooms', code, { ...get('rooms', code), step, phase })
  },

  watchRoom(code, cb) {
    let last = ''
    const check = () => {
      const room = get('rooms', code)
      const s = JSON.stringify(room)
      if (s !== last) { last = s; cb(room) }
    }
    check()
    return onChange(check)
  },

  async joinRoom(code, nickname, roles, passport = null) {
    if (!get('rooms', code)) throw new Error('No game has this code. Please check the code.')
    if (passport && !all('players').some((p) => p.passport === passport) && !all('stamps').some((s) => s.passport === passport)) {
      throw new Error('We could not find this Passport code. Please check it, or leave it empty.')
    }
    const counts = {}
    all('players').filter((p) => p.room_code === code).forEach((p) => { counts[p.role] = (counts[p.role] || 0) + 1 })
    const player = {
      id: newId(),
      room_code: code,
      nickname: nickname.trim(),
      role: pickRole(roles, counts),
      passport: passport || newPassportCode(),
      joined_at: new Date().toISOString(),
    }
    put('players', player.id, player)
    return later(player)
  },

  async getMe(playerId, passport) {
    const p = get('players', playerId)
    return later(p && p.passport === passport ? p : null)
  },

  async setRole(code, hostKey, playerId, role) {
    if (get('secrets', code)?.hostKey !== hostKey) throw new Error('Only the host can change roles.')
    const p = get('players', playerId)
    if (p && p.room_code === code) put('players', playerId, { ...p, role })
  },

  // Host only: player list and answers for the room.
  watchPlayers(code, cb) {
    let last = ''
    const check = () => {
      const list = all('players').filter((p) => p.room_code === code)
        .sort((a, b) => a.joined_at.localeCompare(b.joined_at)).map(publicPlayer)
      const s = JSON.stringify(list)
      if (s !== last) { last = s; cb(list) }
    }
    check()
    return onChange(check)
  },

  async submitAnswer(code, playerId, passport, stepId, value) {
    const me = get('players', playerId)
    if (!me || me.passport !== passport) throw new Error('We could not find you in this game. Please join again.')
    if (!get('rooms', code)) throw new Error('This game has ended.')
    const id = playerId + '_' + stepId // one answer per player per step; a new vote replaces the old one
    put('answers', id, { id, room_code: code, player_id: playerId, step_id: stepId, value, updated_at: new Date().toISOString() })
  },

  async reportData() {
    return later({
      rooms: all('rooms'),
      players: all('players').map(({ passport, nickname, ...p }) => p),
      answers: all('answers'),
    })
  },

  async getStamps(passport) {
    return later(all('stamps').filter((s) => s.passport === passport)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ stamp, room_code, created_at }) => ({ stamp, room_code, created_at })))
  },

  async addStamp(code, playerId, passport, stamp) {
    const me = get('players', playerId)
    if (!me || me.passport !== passport || me.room_code !== code) throw new Error('We could not find you in this game. Please join again.')
    const id = passport + '_' + stamp + '_' + code
    if (!get('stamps', id)) put('stamps', id, { passport, stamp, room_code: code, created_at: new Date().toISOString() })
    return this.getStamps(passport)
  },

  async submitFeedback(code, playerId, passport, stepId, answers) {
    const me = get('players', playerId)
    if (!me || me.passport !== passport) throw new Error('We could not find you in this game. Please join again.')
    put('feedback', playerId + '_' + code, { room_code: code, player_id: playerId, answers, created_at: new Date().toISOString() })
    await this.submitAnswer(code, playerId, passport, stepId, 'done')
  },

  // Only for testing: see all feedback saved on this computer.
  allFeedback() {
    return all('feedback')
  },

  watchAnswers(code, cb) {
    let last = ''
    const check = () => {
      const list = all('answers').filter((a) => a.room_code === code)
      const s = JSON.stringify(list)
      if (s !== last) { last = s; cb(list) }
    }
    check()
    return onChange(check)
  },

  // Only for testing: wipe the test data in this browser.
  clearAll() {
    const keys = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(PREFIX) || k === 'mot_test_db_v1') keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
    listeners.forEach((fn) => fn())
  },
}
