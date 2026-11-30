import { useEffect, useState } from 'react'
import { listCases } from '../lib/caseFile.js'
import { store } from '../store/index.js'
import { go } from '../lib/router.js'
import { Brand, ModeBadge } from '../components/Bits.jsx'

export default function HostSetup() {
  const [cases, setCases] = useState([])
  const [caseId, setCaseId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    listCases()
      .then((list) => { setCases(list); setCaseId(list[0]?.id || '') })
      .catch((e) => setError(e.message))
  }, [])

  async function create() {
    setBusy(true); setError(null)
    try {
      const { code, hostKey } = await store.createRoom(caseId)
      localStorage.setItem('mot_host_' + code, hostKey)
      go('host/' + code)
    } catch (e) {
      setError(e.message); setBusy(false)
    }
  }

  return (
    <main className="page narrow">
      <ModeBadge />
      <Brand />
      <h1>Host a game</h1>
      <label className="field">
        <span>Choose a case</span>
        <select value={caseId} onChange={(e) => setCaseId(e.target.value)}>
          {cases.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <button className="btn big" disabled={!caseId || busy} onClick={create}>
        {busy ? 'Making the room...' : 'Make a room'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p>
        <a className="link" href={'#/script/' + caseId} target="_blank" rel="noreferrer">Print the backup script</a>
        <span className="small muted"> (in case the app stops working)</span>
      </p>
      <p className="small muted">Share your host screen on Zoom. Players join on their own phone or laptop.</p>
    </main>
  )
}
