import { useEffect, useState } from 'react'
import { listCases, loadCase } from '../lib/caseFile.js'
import { store } from '../store/index.js'
import { go } from '../lib/router.js'
import { Brand, ModeBadge } from '../components/Bits.jsx'

export default function HostSetup() {
  const [cases, setCases] = useState([])
  const [caseId, setCaseId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [source, setSource] = useState(null)

  // Show where the case text comes from: the Google Sheet, or the copy saved in the game.
  useEffect(() => {
    if (!caseId) return
    setSource(null)
    loadCase(caseId).then((c) => setSource(c.loadedFrom)).catch(() => setSource('error'))
  }, [caseId])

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
      go((cases.find((x) => x.id === caseId)?.mode === 'arcade' ? 'arcade/host/' : 'host/') + code)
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
      {source === 'sheet' && <p className="small">Case text comes from the team's Google Sheet.</p>}
      {source === 'copy' && <p className="small">Case text comes from the copy saved in the game.</p>}
      <button className="btn big" disabled={!caseId || busy} onClick={create}>
        {busy ? 'Making the room...' : 'Make a room'}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p>
        <a className="link" href={'#/script/' + caseId} target="_blank" rel="noreferrer">Print the backup script</a>
        <span className="small muted"> (in case the app stops working)</span>
      </p>
      <p><a className="link" href="#/report">Youth Verdict Report</a><span className="small muted"> (the numbers from all games)</span></p>
      <p><a className="link" href="#/certificates">Make certificates</a><span className="small muted"> (after events)</span></p>
      <p className="small muted">Share your host screen on Zoom. Players join on their own phone or laptop.</p>
    </main>
  )
}
