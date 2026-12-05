import { useState } from 'react'
import { store } from '../store/index.js'
import { loadCase } from '../lib/caseFile.js'
import { checkNickname } from '../lib/nickname.js'
import { go } from '../lib/router.js'
import { Brand, ModeBadge } from '../components/Bits.jsx'

export default function Join({ code: startCode }) {
  const [code, setCode] = useState(startCode || '')
  const [nickname, setNickname] = useState('')
  const [passport, setPassport] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function join(e) {
    e.preventDefault()
    const c = code.trim().toUpperCase()
    const pass = passport.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const problem = c.length !== 5 ? 'The room code has 5 letters.'
      : checkNickname(nickname)
      || (pass && pass.length !== 8 ? 'A Passport code has 8 letters and numbers. Check it, or leave it empty.' : null)
    if (problem) { setError(problem); return }
    setBusy(true); setError(null)
    try {
      const room = await store.getRoom(c)
      if (!room) throw new Error('No game has this code. Please check the code.')
      const caseData = await loadCase(room.case_id)
      const me = await store.joinRoom(c, nickname, caseData.roles, pass || null)
      sessionStorage.setItem('mot_me_' + c, JSON.stringify({ id: me.id, passport: me.passport }))
      go((caseData.mode === 'arcade' ? 'arcade/play/' : 'play/') + c)
    } catch (err) {
      setError(err.message); setBusy(false)
    }
  }

  return (
    <main className="page narrow">
      <ModeBadge />
      <Brand />
      <h1>Join a game</h1>
      <form onSubmit={join} className="stack">
        <label className="field">
          <span>Room code</span>
          <input
            value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={5} autoCapitalize="characters" autoComplete="off" inputMode="text"
            className="code-input" aria-describedby="code-help"
          />
          <small id="code-help">5 letters, shown on the main screen.</small>
        </label>
        <label className="field">
          <span>Nickname</span>
          <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={20} autoComplete="off" aria-describedby="nick-help" />
          <small id="nick-help">Use a fun nickname. Please do not use your real name.</small>
        </label>
        <label className="field">
          <span>Passport code <span className="muted">(only if you have one)</span></span>
          <input value={passport} onChange={(e) => setPassport(e.target.value.toUpperCase())} maxLength={9} autoComplete="off" className="passport" aria-describedby="pass-help" />
          <small id="pass-help">Played before? Type your Passport code to collect another stamp. New players: leave this empty.</small>
        </label>
        <button className="btn big" disabled={busy}>{busy ? 'Joining...' : 'Join'}</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  )
}
