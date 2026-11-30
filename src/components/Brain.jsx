import { BRAIN_REGIONS } from '../content/brainRegions.js'

// A simple side view of the brain, facing left. Areas in `lit` glow.
// In jury mode, every area glows more as more players vote (the first Jury's Brain).
export default function Brain({ lit = [], jury = false, level = 0, compact = false }) {
  const on = (id) => jury || lit.includes(id)
  const opacity = (id) => (jury ? 0.2 + 0.8 * Math.min(1, level) : on(id) ? 0.95 : 0.18)
  const shapes = {
    pfc: <path d="M74 166 C58 124 86 70 146 52 C152 92 142 140 122 184 C102 190 84 184 74 166 Z" />,
    striatum: <ellipse cx="190" cy="138" rx="30" ry="17" />,
    amygdala: <ellipse cx="206" cy="184" rx="15" ry="10" />,
  }
  const markers = { pfc: [112, 118], striatum: [190, 139], amygdala: [206, 185] }

  return (
    <figure className={'brain' + (compact ? ' brain-compact' : '')}>
      <svg viewBox="40 30 340 250" role="img" aria-label={jury ? "The Jury's Brain" : 'Brain map'}>
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* brainstem and cerebellum */}
        <path d="M248 200 C252 230 258 252 262 272 L288 272 C282 246 278 222 276 198 Z" fill="#d9cfe6" stroke="#6d6280" strokeWidth="2" />
        <ellipse cx="302" cy="214" rx="44" ry="26" fill="#e6ddf0" stroke="#6d6280" strokeWidth="2" />
        <path d="M268 210 Q302 200 340 214 M272 222 Q302 214 336 226" fill="none" stroke="#9b90ad" strokeWidth="1.5" />
        {/* cerebrum */}
        <path
          d="M70 170 C50 120 80 60 150 45 C210 30 290 40 330 80 C365 115 360 165 330 185 C315 195 300 200 285 200 C270 215 240 220 215 212 C190 225 150 225 130 210 C100 210 80 195 70 170 Z"
          fill="#f4effa" stroke="#4b3d63" strokeWidth="3"
        />
        <path
          d="M150 60 Q170 90 160 120 M200 48 Q210 80 230 95 M260 55 Q250 90 280 110 M300 75 Q300 110 330 130 M110 120 Q140 130 150 160 M230 130 Q260 150 300 150 M160 190 Q190 170 230 190"
          fill="none" stroke="#c7bcd8" strokeWidth="2.5" strokeLinecap="round"
        />
        {BRAIN_REGIONS.map((r) => (
          <g
            key={r.id}
            className={on(r.id) ? 'region lit' : 'region'}
            fill={r.color}
            style={{ opacity: opacity(r.id) }}
            filter={on(r.id) ? 'url(#glow)' : undefined}
          >
            {shapes[r.id]}
          </g>
        ))}
        {BRAIN_REGIONS.map((r) => (
          <g key={r.id + 'n'} aria-hidden="true">
            <circle cx={markers[r.id][0]} cy={markers[r.id][1]} r="11" fill="#fff" stroke="#231a35" strokeWidth="2" />
            <text x={markers[r.id][0]} y={markers[r.id][1] + 5} textAnchor="middle" fontSize="14" fontWeight="700" fill="#231a35">{r.num}</text>
          </g>
        ))}
      </svg>
      <figcaption>
        {jury && <p className="brain-title">The Jury's Brain: it lights up as you vote</p>}
        <ul className="brain-legend">
          {BRAIN_REGIONS.map((r) => (
            <li key={r.id} className={on(r.id) ? 'on' : 'off'}>
              <span className="swatch" style={{ background: r.color }} aria-hidden="true">{r.num}</span>
              <span><strong>{r.name}</strong>: {r.job}</span>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  )
}
