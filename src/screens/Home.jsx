import { go } from '../lib/router.js'
import { store } from '../store/index.js'
import { Brand, ModeBadge } from '../components/Bits.jsx'

export default function Home() {
  return (
    <main className="page narrow">
      <ModeBadge />
      <Brand />
      <h1>Verdict Lab</h1>
      <p className="lead">A free neurolaw game. There is no right answer. See how your own brain judges.</p>
      <div className="stack">
        <button className="btn big" onClick={() => go('join')}>Join a game</button>
        <button className="btn big secondary" onClick={() => go('watch')}>Watch a game</button>
        <button className="btn ghost" onClick={() => go('host')}>Host a game</button>
      </div>
      {store.mode === 'test' && (
        <p className="small muted">
          Test mode tip: open the host in one tab and players in other tabs.{' '}
          <button className="link" onClick={() => { if (confirm('Delete all test games on this computer?')) store.clearAll() }}>
            Clear test data
          </button>
        </p>
      )}
    </main>
  )
}
