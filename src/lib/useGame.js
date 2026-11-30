import { useEffect, useState } from 'react'
import { store } from '../store/index.js'
import { loadCase } from './caseFile.js'

// Watches a room and loads its Case File. Used by every screen.
export function useGame(code) {
  const [room, setRoom] = useState(undefined) // undefined: still loading, null: not found
  const [caseData, setCaseData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!code) return
    return store.watchRoom(code, setRoom)
  }, [code])

  useEffect(() => {
    if (!room?.case_id) return
    loadCase(room.case_id).then(setCaseData).catch((e) => setError(e.message))
  }, [room?.case_id])

  const step = caseData && room && room.step >= 0 ? caseData.steps[room.step] : null
  return { room, caseData, step, error }
}
