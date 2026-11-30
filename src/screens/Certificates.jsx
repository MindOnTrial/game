import { useMemo, useState } from 'react'
import { parseCsv } from '../lib/csv.js'
import { showPassport } from '../lib/codes.js'
import { go } from '../lib/router.js'

// CERTIFICATES: drafts certificates from Passport stamps, then a person approves each one.
// Everything happens in this browser. Names are never saved to the database or sent anywhere.
// Nothing is emailed automatically: a person prints or saves the approved ones and sends them.

const clean = (code) => (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const findCol = (row, words) => Object.keys(row).find((k) => words.some((w) => k.includes(w)))
const yes = (v) => /^(y|yes|true|1|agree|i agree|x)/i.test((v || '').trim())

function niceDate(d) {
  const t = new Date((d || '').slice(0, 10) + 'T12:00:00')
  return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

const SAMPLE_STAMPS = 'passport,stamp,date,room_code\nBH9U3KNP,Founding Player,2027-01-23,ABCDE\nBH9U3KNP,February Case,2027-02-20,FGHJK\nBH9U3KNP,March Case,2027-03-20,KLMNP\nQ7XM2T4R,Founding Player,2027-01-23,ABCDE\nZZ8K4WQA,Founding Player,2027-01-23,ABCDE\n'
const SAMPLE_NAMES = 'Passport code,Name for certificate,Parent permission\nBH9U 3KNP,Sample Student One,Yes\nQ7XM 2T4R,Sample Student Two,Yes\nZZ8K 4WQA,Sample Student Three,No\n'

export default function Certificates() {
  const [stampsText, setStampsText] = useState('')
  const [namesText, setNamesText] = useState('')
  const [fellowAt, setFellowAt] = useState(3)
  const [signer, setSigner] = useState('')
  const [signerTitle, setSignerTitle] = useState('Founder, Mind on Trial')
  const [approved, setApproved] = useState({})

  const { drafts, skipped, problem } = useMemo(() => {
    if (!stampsText.trim() || !namesText.trim()) return { drafts: [], skipped: [], problem: null }
    const stampRows = parseCsv(stampsText)
    const nameRows = parseCsv(namesText)
    if (!stampRows.length || !nameRows.length) return { drafts: [], skipped: [], problem: 'One of the files is empty.' }
    const sPass = findCol(stampRows[0], ['passport'])
    const sStamp = findCol(stampRows[0], ['stamp'])
    const sDate = findCol(stampRows[0], ['date', 'created'])
    const nPass = findCol(nameRows[0], ['passport'])
    const nName = findCol(nameRows[0], ['name'])
    const nPerm = findCol(nameRows[0], ['permission', 'consent', 'agree'])
    if (!sPass || !sStamp) return { drafts: [], skipped: [], problem: 'The stamps file needs "passport" and "stamp" columns.' }
    if (!nPass || !nName) return { drafts: [], skipped: [], problem: 'The names file needs a "passport" column and a "name" column.' }

    const stampsBy = {}
    stampRows.forEach((r) => {
      const p = clean(r[sPass]); if (!p) return
      ;(stampsBy[p] ||= []).push({ stamp: r[sStamp], date: sDate ? r[sDate] : '' })
    })
    const drafts = []
    const skipped = []
    nameRows.forEach((r) => {
      const p = clean(r[nPass])
      const name = (r[nName] || '').trim()
      if (!p || !name) return
      if (nPerm && !yes(r[nPerm])) { skipped.push({ p, reason: 'no permission given' }); return }
      const stamps = stampsBy[p]
      if (!stamps) { skipped.push({ p, reason: 'no stamps found for this Passport code (check for a typo)' }); return }
      drafts.push({ p, name, stamps, fellow: stamps.length >= fellowAt })
    })
    return { drafts, skipped, problem: null }
  }, [stampsText, namesText, fellowAt])

  const readFile = (setter) => (e) => {
    const f = e.target.files?.[0]
    if (f) f.text().then(setter)
  }
  const approvedList = drafts.filter((d) => approved[d.p])
  const flags = (d) => [
    d.name.length > 40 && 'Very long name',
    /[^A-Za-z .'À-ſ]/.test(d.name) && 'Check the spelling of the name',
    !signer.trim() && 'No signer name yet',
  ].filter(Boolean)

  return (
    <main className="cert-app">
      <div className="no-print page">
        <p className="brand"><img className="brand-logo" src="logo.webp" alt="" /> Mind on Trial</p>
        <h1>Certificates</h1>
        <p className="small">Everything here stays on this computer. Names are not saved in the game's database, and nothing is sent automatically.</p>

        <section className="script-box">
          <h2>Step 1: The stamps</h2>
          <p className="small">In Supabase, open the SQL Editor, run the file <code>supabase/export_stamps.sql</code>, click Export, and choose CSV. Then choose that file here.</p>
          <input type="file" accept=".csv,text/csv" onChange={readFile(setStampsText)} aria-label="Stamps file" />
        </section>

        <section className="script-box">
          <h2>Step 2: The names</h2>
          <p className="small">A CSV from your registration form with a Passport code column, a name column, and a permission column. Only students with permission get a certificate.</p>
          <input type="file" accept=".csv,text/csv" onChange={readFile(setNamesText)} aria-label="Names file" />
          <p><button className="link" onClick={() => { setStampsText(SAMPLE_STAMPS); setNamesText(SAMPLE_NAMES) }}>Or try it with sample data</button></p>
        </section>

        <section className="script-box">
          <h2>Step 3: Settings</h2>
          <label className="field"><span>Signed by</span><input value={signer} onChange={(e) => setSigner(e.target.value)} placeholder="Name of the person who signs" /></label>
          <label className="field"><span>Their title</span><input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} /></label>
          <label className="field"><span>Stamps needed for the Neurolaw Fellow title</span><input type="number" min="1" max="20" value={fellowAt} onChange={(e) => setFellowAt(Math.max(1, Number(e.target.value) || 1))} /></label>
        </section>

        {problem && <p className="error" role="alert">{problem}</p>}

        {drafts.length > 0 && (
          <section className="script-box">
            <h2>Step 4: Check and approve each certificate</h2>
            <p>{drafts.length} drafts. {approvedList.length} approved.{' '}
              <button className="link" onClick={() => setApproved(Object.fromEntries(drafts.map((d) => [d.p, true])))}>Approve all</button>{' · '}
              <button className="link" onClick={() => setApproved({})}>Clear</button>
            </p>
            <ul className="cert-list">
              {drafts.map((d) => (
                <li key={d.p} className={approved[d.p] ? 'cert-ok' : ''}>
                  <label className="cert-check">
                    <input type="checkbox" checked={!!approved[d.p]} onChange={(e) => setApproved({ ...approved, [d.p]: e.target.checked })} />
                    <span><strong>{d.name}</strong> <span className="muted">({showPassport(d.p)})</span>: {d.fellow ? 'Neurolaw Fellow' : 'Certificate of Participation'}, {d.stamps.length} {d.stamps.length === 1 ? 'stamp' : 'stamps'}</span>
                  </label>
                  {flags(d).length > 0 && <p className="cert-flag">Check: {flags(d).join('; ')}</p>}
                  <div className="cert-preview"><Certificate d={d} signer={signer} signerTitle={signerTitle} small /></div>
                </li>
              ))}
            </ul>
            {skipped.length > 0 && (
              <>
                <h3>Not included ({skipped.length})</h3>
                <ul>{skipped.map((s) => <li key={s.p}>{showPassport(s.p)}: {s.reason}</li>)}</ul>
              </>
            )}
            <button className="btn big" disabled={!approvedList.length} onClick={() => window.print()}>
              Print or save the {approvedList.length} approved as PDF
            </button>
            <p className="small muted">In the print window, choose "Save as PDF". Then send each certificate yourself.</p>
          </section>
        )}
        <p><button className="link" onClick={() => go('host')}>Back to Host a game</button></p>
      </div>

      <div className="cert-print">
        {approvedList.map((d) => <Certificate key={d.p} d={d} signer={signer} signerTitle={signerTitle} />)}
      </div>
    </main>
  )
}

function Certificate({ d, signer, signerTitle, small }) {
  return (
    <div className={'certificate' + (small ? ' certificate-small' : '')}>
      <img className="cert-logo" src="logo.webp" alt="" />
      <p className="cert-org">Mind on Trial</p>
      <h2 className="cert-title">{d.fellow ? 'Neurolaw Fellow' : 'Certificate of Participation'}</h2>
      <p className="cert-line">This certifies that</p>
      <p className="cert-name">{d.name}</p>
      <p className="cert-line">
        {d.fellow
          ? `earned the title of Neurolaw Fellow by taking part in ${d.stamps.length} Mind on Trial neurolaw events,`
          : `took part in ${d.stamps.length === 1 ? 'a Mind on Trial neurolaw event' : d.stamps.length + ' Mind on Trial neurolaw events'},`}
        {' '}exploring how the brain shapes decisions and how the law can account for it.
      </p>
      <ul className="cert-stamps">
        {d.stamps.map((s, i) => <li key={i}><span aria-hidden="true">*</span> {s.stamp}{s.date ? ', ' + niceDate(s.date) : ''}</li>)}
      </ul>
      <div className="cert-foot">
        <div className="cert-sign"><span className="cert-sig-line">{signer || ' '}</span><span>{signerTitle}</span></div>
        <div className="cert-id">Passport {showPassport(d.p)}</div>
      </div>
    </div>
  )
}
