import { store } from '../store/index.js'

export function Asterisk() {
  return <span className="asterisk" aria-hidden="true">*</span>
}

export function Brand({ small }) {
  return (
    <div className={small ? 'brand brand-small' : 'brand'}>
      <img className="brand-logo" src="logo.webp" alt="" /> Mind on Trial
    </div>
  )
}

export function ModeBadge() {
  if (store.mode !== 'test') return null
  return (
    <div className="mode-badge" role="note">
      Test mode: works on this computer only
    </div>
  )
}

const LENS_NAMES = { facts: 'Facts', neuro: 'Brain', law: 'Law', vote: 'Vote' }

export function LensTag({ lens }) {
  if (!LENS_NAMES[lens]) return null
  return <span className={'lens lens-' + lens}>{LENS_NAMES[lens]}</span>
}

export function StepCard({ step, struck }) {
  return (
    <section className={'step-card' + (struck ? ' struck' : '')} aria-live="polite">
      {struck && <span className="struck-stamp" aria-hidden="true">Stricken</span>}
      <div className="step-top">
        {step.act && <span className="act">{step.act}</span>}
        <LensTag lens={step.lens} />
      </div>
      <h2 className="step-title">{step.title}</h2>
      {step.text && <p className="step-text">{step.text}</p>}
      {step.sources?.length > 0 && (
        <p className="step-sources">Sources: {step.sources.map((n) => '[' + n + ']').join(' ')}</p>
      )}
    </section>
  )
}

// Colorblind safe colors (Okabe and Ito). Each bar also has its name and number, so color is never the only clue.
const BAR_COLORS = ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00']

export function VoteBars({ options, counts, total }) {
  const max = Math.max(1, ...options.map((o) => counts[o] || 0))
  return (
    <div className="bars" role="list">
      {options.map((o, i) => {
        const n = counts[o] || 0
        const pct = total ? Math.round((n / total) * 100) : 0
        return (
          <div className="bar-row" role="listitem" key={o}>
            <span className="bar-label">{o}</span>
            <span className="bar-track">
              <span className="bar-fill" style={{ width: (n / max) * 100 + '%', background: BAR_COLORS[i % BAR_COLORS.length] }} />
            </span>
            <span className="bar-num">{n} ({pct}%)</span>
          </div>
        )
      })}
    </div>
  )
}

export function Loading({ text = 'Loading' }) {
  return <p className="center muted">{text}...</p>
}

export function Logo({ size = 160 }) {
  return <img className="logo-big" src="logo.webp" alt="Mind on Trial logo" width={size} height={size} />
}
