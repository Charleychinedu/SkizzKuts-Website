import { useState } from 'react'

const LEVELS = [
  { max: 20, label: 'Low cut', note: 'Neat and safe. Mum approves.' },
  { max: 45, label: 'Mid fade', note: 'The campus classic.' },
  { max: 75, label: 'High taper', note: 'Sharp. Girls in the library will notice.' },
  { max: 101, label: 'Skin fade', note: 'Maximum contrast. Zero mercy.' },
]

/** Fun interactive toy for the hero: drag to see how high the fade climbs. */
export default function FadeMeter() {
  const [v, setV] = useState(50)
  const level = LEVELS.find((l) => v < l.max)

  return (
    <div className="fademeter">
      <div className="head" aria-hidden="true">
        <div className="head-skin" />
        <div className="head-hair" style={{ clipPath: `inset(0 0 ${v * 0.55}% 0)` }} />
        <div className="head-ear" />
      </div>
      <label>
        <span>Drag the fade</span>
        <input type="range" min="0" max="100" value={v} onChange={(e) => setV(+e.target.value)} aria-label="Fade height" />
      </label>
      <strong>{level.label}</strong>
      <small>{level.note}</small>
    </div>
  )
}
