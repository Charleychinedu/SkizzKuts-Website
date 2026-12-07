import { useMemo } from 'react'

const COLORS = ['#c6ff3d', '#e63946', '#2f6bff', '#fff3d6', '#ff9f1c']

export default function Confetti({ count = 60 }) {
  const bits = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      dur: 1.8 + Math.random() * 1.6,
      color: COLORS[i % COLORS.length],
      rot: Math.random() * 360,
      scissors: i % 9 === 0,
    })),
    [count]
  )
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} style={{ left: `${b.left}%`, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`, background: b.scissors ? 'none' : b.color, transform: `rotate(${b.rot}deg)` }}>
          {b.scissors ? '✂️' : ''}
        </span>
      ))}
    </div>
  )
}
