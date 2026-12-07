import { useEffect, useState } from 'react'

const LINES = ['Sharpening the clippers…', 'Warming up the towels…', 'Dusting off the chair…', 'Ready. Sit down.']

export default function Splash({ onDone }) {
  const [i, setI] = useState(0)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const steps = LINES.map((_, n) => setTimeout(() => setI(n), n * 650))
    const leave = setTimeout(() => setLeaving(true), LINES.length * 650 + 200)
    const done = setTimeout(onDone, LINES.length * 650 + 900)
    return () => [...steps, leave, done].forEach(clearTimeout)
  }, [onDone])

  return (
    <div className={`splash ${leaving ? 'leave' : ''}`} role="status" aria-live="polite" onClick={() => { setLeaving(true); setTimeout(onDone, 500) }}>
      <div className="splash-scissors" aria-hidden="true">✂️</div>
      <h1 className="splash-title">SKIZZ<span>KUTS</span></h1>
      <p className="splash-line">{LINES[i]}</p>
      <div className="splash-bar"><i style={{ animationDuration: `${LINES.length * 0.65}s` }} /></div>
      <small className="splash-skip">tap to skip</small>
    </div>
  )
}
