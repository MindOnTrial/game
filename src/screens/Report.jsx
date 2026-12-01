import { useEffect, useMemo, useState } from 'react'
import { store } from '../store/index.js'
import { listCases, loadCase } from '../lib/caseFile.js'
import { buildReport, MIN_GROUP } from '../lib/report.js'
import { go } from '../lib/router.js'

// YOUTH VERDICT REPORT: the numbers for the news story, from anonymous game answers.
const BEFORE = '#0072B2'
const AFTER = '#E69F00'

export default function Report() {
  const [raw, setRaw] = useState(null)
  const [cases, setCases] = useState({})
  const [caseList, setCaseList] = useState([])
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState({ from: '', to: '', caseId: '', includePractice: false })

  useEffect(() => {
    (async () => {
      try {
        const list = await listCases()
        setCaseList(list)
        const loaded = {}
        for (const c of list) { try { loaded[c.id] = await loadCase(c.id) } catch { /* skip */ } }
        setCases(loaded)
        setRaw(await store.reportData())
      } catch (e) { setError(e.message) }
    })()
  }, [])

  const r = useMemo(() => (raw ? buildReport(raw, cases, filters) : null), [raw, cases, filters])
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  if (error) return <main className="page"><p className="error">{error}</p></main>
  if (!r) return <main className="page"><p className="muted">Loading the numbers...</p></main>

  const enough = (n) => n >= MIN_GROUP
  const sl = r.extras.stoplight
  const csv = () => {
    const rows = [['Measure', 'Value', 'Based on']]
    rows.push(['Games played', r.games, ''], ['Students', r.students, ''])
    if (enough(r.shiftBoth)) rows.push(['Changed their verdict after brain evidence (%)', r.shiftPct, r.shiftBoth + ' answer pairs'])
    if (sl && enough(sl.n)) rows.push(['Took more risks when friends watched (%)', r.pct(sl.more, sl.n), sl.n + ' students'], ['Went on yellow, alone (%)', sl.alonePct, ''], ['Went on yellow, watched (%)', sl.watchedPct, ''])
    r.shifts.filter((s) => enough(s.both)).forEach((s) => rows.push([(s.pressure ? 'Under pressure: ' : 'Verdict Shift: ') + s.question, r.pct(s.changed, s.both) + '% changed', s.both + ' students']))
    r.votes.filter((v) => enough(v.n)).forEach((v) => v.options.forEach((o) => rows.push(['Vote: ' + v.question + ' = ' + o, r.pct(v.counts[o] || 0, v.n) + '%', v.n + ' students'])))
    const text = rows.map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = 'youth_verdict_report.csv'; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <main className="report">
      <header className="report-head">
        <p className="brand"><img className="brand-logo" src="logo.webp" alt="" /> Mind on Trial</p>
        <h1>Youth Verdict Report</h1>
        <p className="report-sub">What happens when students judge a real case, and then see the brain science.</p>
      </header>

      <div className="report-filters no-print" role="group" aria-label="Filters">
        <label>Case <select value={filters.caseId} onChange={set('caseId')}>
          <option value="">All cases</option>
          {caseList.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select></label>
        <label>From <input type="date" value={filters.from} onChange={set('from')} /></label>
        <label>To <input type="date" value={filters.to} onChange={set('to')} /></label>
        <label className="report-check"><input type="checkbox" checked={filters.includePractice} onChange={set('includePractice')} /> Include practice and test games</label>
        <button className="btn secondary" onClick={csv}>Download numbers (CSV)</button>
        <button className="btn" onClick={() => window.print()}>Print or save as PDF</button>
      </div>

      <section className="tiles">
        <Tile big={r.games} label="games played" />
        <Tile big={r.students} label="students took part" />
        <Tile big={enough(r.shiftBoth) ? r.shiftPct + '%' : 'Not yet'} label="changed their verdict after seeing brain evidence"
          note={enough(r.shiftBoth) ? 'based on ' + r.shiftBoth + ' before and after answers' : 'needs at least ' + MIN_GROUP} />
        <Tile big={sl && enough(sl.n) ? r.pct(sl.more, sl.n) + '%' : 'Not yet'} label="took more risks in the driving game when friends watched"
          note={sl && enough(sl.n) ? 'based on ' + sl.n + ' students' : 'needs at least ' + MIN_GROUP} />
      </section>

      {r.shifts.map((s, i) => (
        <section className="report-section" key={i}>
          <h2>{s.pressure ? 'Under pressure' : 'Verdict Shift'}: {s.question}</h2>
          <p className="muted">{s.caseTitle}. {s.pressure
            ? 'Students answered calmly first, then again with a countdown, a heartbeat, and everyone watching.'
            : 'Students voted, saw brain evidence, then voted again.'}</p>
          {enough(s.both) ? (
            <>
              <p className="report-headline"><strong>{r.pct(s.changed, s.both)}%</strong> changed their mind ({s.changed} of {s.both}).</p>
              <Legend items={s.pressure ? [['Calm (Cold round)', BEFORE], ['Under pressure (Hot round)', AFTER]] : [['Before the brain evidence', BEFORE], ['After', AFTER]]} />
              <GroupedBars options={s.options} groups={[{ name: 'Before', color: BEFORE, counts: s.before, total: s.both }, { name: 'After', color: AFTER, counts: s.after, total: Object.values(s.after).reduce((a, b) => a + b, 0) }]} />
              {Object.keys(s.moves).length > 0 && (
                <p>Changes: {Object.entries(s.moves).sort((a, b) => b[1] - a[1]).map(([k, n]) => k.replace('|', ' → ') + ' (' + n + ')').join('; ')}</p>
              )}
              <DataTable head={['Answer', 'Before', 'After']} rows={s.options.map((o) => [o, s.before[o] || 0, s.after[o] || 0])} />
            </>
          ) : <NotEnough n={s.both} />}
        </section>
      ))}

      {sl && (
        <section className="report-section">
          <h2>Friends watching: the Stoplight driving game</h2>
          <p className="muted">How often students drove through a yellow light: first alone, then with everyone watching.</p>
          {enough(sl.n) ? (
            <>
              <Legend items={[['Alone', BEFORE], ['Watched', AFTER]]} />
              <GroupedBars options={['Went on yellow']} groups={[{ name: 'Alone', color: BEFORE, pcts: { 'Went on yellow': sl.alonePct } }, { name: 'Watched', color: AFTER, pcts: { 'Went on yellow': sl.watchedPct } }]} />
              <DataTable head={['', 'Alone', 'Watched']} rows={[['Went on yellow (%)', sl.alonePct, sl.watchedPct]]} />
            </>
          ) : <NotEnough n={sl.n} />}
        </section>
      )}

      {r.votes.map((v, i) => (
        <section className="report-section" key={'v' + i}>
          <h2>Vote: {v.question}</h2>
          <p className="muted">{v.caseTitle}</p>
          {enough(v.n) ? (
            <>
              <GroupedBars options={v.options} groups={[{ name: 'Students', color: BEFORE, counts: v.counts, total: v.n }]} />
              <DataTable head={['Answer', 'Students']} rows={v.options.map((o) => [o, v.counts[o] || 0])} />
            </>
          ) : <NotEnough n={v.n} />}
        </section>
      ))}

      {r.extras.nowlater && (
        <section className="report-section">
          <h2>Now or Later</h2>
          <p className="report-headline">Students chose the bigger reward <strong>later</strong> in <strong>{r.extras.nowlater.laterPct}%</strong> of {r.extras.nowlater.choices} choices.</p>
        </section>
      )}
      {r.extras.anchor.filter((a) => enough(a.nHigh) && enough(a.nLow)).map((a, i) => (
        <section className="report-section" key={'a' + i}>
          <h2>Anchor Trap</h2>
          <p className="report-headline">Students who first saw <strong>{a.high}</strong> chose <strong>{a.avgHigh} {a.unit}</strong> on average. Students who saw <strong>{a.low}</strong> chose <strong>{a.avgLow} {a.unit}</strong>.</p>
        </section>
      ))}
      {r.extras.memory.filter((m) => enough(m.n)).map((m, i) => (
        <section className="report-section" key={'m' + i}>
          <h2>Memory Trap</h2>
          <p className="report-headline"><strong>{r.pct(m.right, m.n)}%</strong> remembered the detail correctly ({m.right} of {m.n}).</p>
        </section>
      ))}

      <section className="report-section report-method">
        <h2>How these numbers were made</h2>
        <ul>
          <li>Middle and high school students played Mind on Trial games online. They used nicknames only. No names, emails, or ages were collected.</li>
          <li>The numbers are totals. Any number based on fewer than {MIN_GROUP} students is not shown.</li>
          <li>This is not a scientific study. Students chose to join, groups were small, and there was no control group. The numbers show what happened in our games, not what is true for all teens.</li>
        </ul>
      </section>
      <p className="no-print"><button className="link" onClick={() => go('host')}>Back to Host a game</button></p>
    </main>
  )
}

function Tile({ big, label, note }) {
  return (
    <div className="tile">
      <span className="tile-big">{big}</span>
      <span className="tile-label">{label}</span>
      {note && <span className="tile-note">{note}</span>}
    </div>
  )
}

function Legend({ items }) {
  return (
    <ul className="report-legend">
      {items.map(([name, color]) => <li key={name}><span className="swatch-sq" style={{ background: color }} aria-hidden="true" />{name}</li>)}
    </ul>
  )
}

// Horizontal bars, one row per answer, one thin bar per group. Every bar has its number written next to it.
function GroupedBars({ options, groups }) {
  const pctOf = (g, o) => (g.pcts ? g.pcts[o] || 0 : g.total ? Math.round(((g.counts[o] || 0) / g.total) * 100) : 0)
  return (
    <div className="gbars">
      {options.map((o) => (
        <div className="gbar-row" key={o}>
          <span className="gbar-label">{o}</span>
          <div className="gbar-bars">
            {groups.map((g) => {
              const p = pctOf(g, o)
              const tip = g.name + ', ' + o + ': ' + p + '%' + (g.counts ? ' (' + (g.counts[o] || 0) + ' of ' + g.total + ')' : '')
              return (
                <div className="gbar-line" key={g.name} title={tip}>
                  <span className="gbar-track"><span className="gbar-fill" style={{ width: p + '%', background: g.color }} /></span>
                  <span className="gbar-num">{p}%</span>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function DataTable({ head, rows }) {
  return (
    <details className="report-table">
      <summary>Show the numbers as a table</summary>
      <table>
        <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((row, i) => <tr key={i}>{row.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
      </table>
    </details>
  )
}

function NotEnough({ n }) {
  return <p className="muted">Not enough answers yet: {n} so far, and at least {MIN_GROUP} are needed.</p>
}
