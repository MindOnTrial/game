import { useEffect, useState } from 'react'
import { loadCase } from '../lib/caseFile.js'
import { BRAIN_REGIONS } from '../content/brainRegions.js'
import { PROFILE_TEXT } from '../content/profileText.js'
import { parseQuestions } from '../games/Closing.jsx'
import { splitChoice } from '../games/NowOrLater.jsx'
import { splitLink, anchorNumber } from '../games/Extras.jsx'
import { splitQA } from '../games/Batch2.jsx'
import { Loading } from '../components/Bits.jsx'

const LENS = { facts: 'Facts', neuro: 'Brain', law: 'Law', vote: 'Vote' }

// BACKUP SCRIPT: the whole event on paper, made from the Case File.
// If the app stops working, the host reads this out loud and everyone keeps playing.
export default function Script({ caseId }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { loadCase(caseId || 'graham').then(setC).catch((e) => setError(e.message)) }, [caseId])
  if (error) return <main className="page"><p className="error">{error}</p></main>
  if (!c) return <main className="page"><Loading /></main>

  let lastAct = null
  let voteNum = 0
  const voteNames = {}
  c.steps.forEach((s) => { if (s.kind === 'vote') voteNames[s.id] = s.title })

  return (
    <main className="script">
      <div className="no-print script-tools">
        <button className="btn" onClick={() => window.print()}>Print or save as PDF</button>
        <span className="muted small">In the print window, choose "Save as PDF" to make a PDF file.</span>
      </div>

      <header className="script-head">
        <p className="brand"><img className="brand-logo" src="logo.webp" alt="" /> Mind on Trial</p>
        <h1>Backup Script: {c.title}</h1>
        {c.status === 'draft' && <p className="script-draft">DRAFT: the facts in this script are not checked yet.</p>}
        {c.status === 'review' && <p className="script-draft">Sources added. Waiting for team review.</p>}
        <p>{c.summary}</p>
      </header>

      <section className="script-box">
        <h2>If the app stops working</h2>
        <ol>
          <li>Stay calm and say: "The app is taking a break. We will keep playing on paper."</li>
          <li>Everyone needs a piece of paper and a pen.</li>
          <li>The host reads each card below out loud, in order.</li>
          <li>For votes, players raise their hand in Zoom or type their answer in the Zoom chat. Write the counts in the boxes.</li>
          <li>For mini games, follow the "Paper version" on the card.</li>
        </ol>
      </section>

      <section className="script-box">
        <h2>Roles</h2>
        <ul>{c.roles.map((r) => <li key={r.id}><strong>{r.name}:</strong> {r.instructions}</li>)}</ul>
      </section>

      {c.steps.map((s, i) => {
        const actHead = s.act && s.act !== lastAct ? <h2 className="script-act">{s.act}</h2> : null
        lastAct = s.act || lastAct
        if (s.kind === 'vote') voteNum++
        const brain = s.brain.filter((b) => b !== 'jury').map((b) => BRAIN_REGIONS.find((r) => r.id === b)).filter(Boolean)
        return (
          <div key={s.id}>
            {actHead}
            <article className="script-card">
              <p className="script-meta">Card {i + 1}{LENS[s.lens] ? ' · ' + LENS[s.lens] : ''}</p>
              <h3>{s.title}</h3>
              {s.text && <p className="script-text">{s.text}{s.sources.length > 0 && <span className="script-cite"> {s.sources.map((n) => '[' + n + ']').join(' ')}</span>}</p>}
              {brain.length > 0 && (
                <p><strong>Brain areas:</strong> {brain.map((r) => r.name + ' (' + r.job + ')').join('; ')}</p>
              )}
              {Object.keys(s.prompts).length > 0 && (
                <ul className="script-prompts">
                  {Object.entries(s.prompts).map(([role, text]) => (
                    <li key={role}><strong>{c.roles.find((r) => r.id === role)?.name || role}:</strong> {text}</li>
                  ))}
                </ul>
              )}
              {s.kind === 'vote' && (
                <>
                  <p><strong>Vote:</strong> raise hands in Zoom or type in the chat.</p>
                  <table className="tally"><tbody>
                    {s.options.map((o) => <tr key={o}><td>{o}</td><td className="tally-box" /></tr>)}
                  </tbody></table>
                  {s.shiftFrom && (
                    <p><strong>Verdict Shift:</strong> compare with "{voteNames[s.shiftFrom] || s.shiftFrom}". Ask: hands up if you changed your vote. Number who changed: ________</p>
                  )}
                </>
              )}
              {s.activity.game === 'nowlater' && (
                <ol className="script-choices">
                  {s.options.map((o, k) => { const x = splitChoice(o); return <li key={k}>{x.now} <em>or</em> {x.later}: Now ____ Later ____</li> })}
                </ol>
              )}
              {s.heat === 'hot' && <p><strong>Hot round:</strong> count down {s.timer || 30} seconds out loud. Everyone votes at once by raising hands.</p>}
              {s.heat === 'cold' && <p><strong>Cold round:</strong> no timer. Players vote privately in the Zoom chat, sent only to the host.</p>}
              {s.strikable && <p><strong>Objection:</strong> any player may object. The host decides whether to strike this evidence. If struck, say: "Ignore this evidence."</p>}
              {s.activity.game === 'anchor' && (
                <p><strong>Anchor Trap:</strong> secretly send half the players (in a private Zoom chat) the number {anchorNumber(s, 'high')} and the other half {anchorNumber(s, 'low')}.
                  Everyone writes a number from {s.range.min} to {s.range.max} {s.range.unit}. Compare the two halves: High ____ Low ____</p>
              )}
              {s.activity.game === 'lawlink' && (
                <ul>{['In your brain', 'The law today', 'What should change'].map((h, k) => s.options[k] && <li key={k}><strong>{h}:</strong> {s.options[k]}</li>)}</ul>
              )}
              {s.activity.game === 'timeline' && <ul>{s.options.map((o, k) => <li key={k}>{o}</li>)}</ul>}
              {s.activity.game === 'nextcase' && <ul>{s.options.map(splitLink).map((l, k) => <li key={k}>{l.label}{l.url ? ': ' + l.url : ''}</li>)}</ul>}
              {s.activity.game === 'memory' && s.activity.mode === 'show' && <p><strong>Memory Trap:</strong> share the picture on screen for {s.timer || 5} seconds, then hide it. Picture: {s.options[0]}</p>}
              {s.activity.game === 'memory' && s.activity.mode === 'ask' && (
                <p><strong>Memory question.</strong> Choices: {s.options.join(', ')}. Right answer: <strong>{s.answer}</strong>. Count right answers: ____ of ____</p>
              )}
              {s.activity.game === 'witness' && s.activity.mode !== 'reveal' && (
                <><p><strong>Unreliable Witness:</strong> read version 1 now. Each time someone asks to hear it again, read the next version, without saying it changed.</p>
                  <ol>{s.options.map((o, k) => <li key={k}>{o}</li>)}</ol></>
              )}
              {s.activity.game === 'witness' && s.activity.mode === 'reveal' && <p><strong>Reveal:</strong> read all versions of the statement out loud. Did anyone notice the changes?</p>}
              {s.activity.game === 'expert' && (
                <ol>{s.options.map(splitQA).map((x, k) => <li key={k}><strong>{x.q}</strong> {x.a}</li>)}</ol>
              )}
              {s.activity.game === 'ruling' && <p><strong>Write the Ruling:</strong> players write a short ruling on paper or in the Zoom chat. Read two or three out loud.</p>}
              {s.predict && <p><strong>Predict the Jury:</strong> before the vote, the audience types its guess in the Zoom chat.</p>}
              {s.activity.game === 'feedback' && (
                <ol className="script-choices">{parseQuestions(s.options).map((q, k) => <li key={k}>{q.q}</li>)}</ol>
              )}
              {s.activity.game === 'passport' && s.options[0] && <p><strong>Stamp:</strong> {s.options[0]}</p>}
              {s.backup && <p className="script-backup"><strong>Paper version:</strong> {s.backup.replace(/^Paper version:\s*/i, '')}</p>}
            </article>
          </div>
        )
      })}

      {c.secrets.length > 0 && (
        <section className="script-box">
          <h2>Secret Brain Cards (give these privately to the accused)</h2>
          <ul>{c.secrets.map((x) => <li key={x.id}><strong>{x.title}:</strong> {x.text}</li>)}</ul>
        </section>
      )}

      <section className="script-box script-break">
        <h2>Decision Profile list</h2>
        <p>{PROFILE_TEXT.note}</p>
        {['juror', 'peer', 'patience', 'mind'].map((g) => (
          <div key={g}>
            <h3>{PROFILE_TEXT[g].heading}</h3>
            <ul>
              {Object.entries(PROFILE_TEXT[g]).filter(([k]) => k !== 'heading').map(([k, v]) => (
                <li key={k}><strong>{v.name}:</strong> {v.text}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="script-box">
        <h2>Brain map</h2>
        <ul>{BRAIN_REGIONS.map((r) => <li key={r.id}><strong>{r.num}. {r.name}:</strong> {r.job}</li>)}</ul>
      </section>

      {c.sources.length > 0 && (
        <section className="script-box">
          <h2>Sources</h2>
          <ol className="script-sources">
            {c.sources.map((src) => (
              <li key={src.num} value={Number(src.num) || undefined}>
                {src.citation} <span className="script-url">{src.url}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  )
}
