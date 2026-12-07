import { useState } from 'react'

const QUESTIONS = [
  { q: 'Your campus vibe?', a: [['Lecture-hall serious', 'classic'], ['Hostel party starter', 'fade'], ['Artsy & bold', 'creative'], ['Natural and proud', 'afro']] },
  { q: 'How often will you visit?', a: [['Every week, I stay fresh', 'fade'], ['Every 2 weeks', 'classic'], ['When my money enters', 'afro'], ['Only for special events', 'creative']] },
  { q: 'Pick a mood', a: [['Clean and quiet', 'classic'], ['Sharp and loud', 'fade'], ['Wild and colourful', 'creative'], ['Smooth and wavy', 'afro']] },
]

const RESULT_SLUG = { classic: 'caesar', fade: 'skin-fade', creative: 'hair-design', afro: 'waves' }

export default function Quiz({ styles, onPick }) {
  const [step, setStep] = useState(0)
  const [score, setScore] = useState({})

  const answer = (cat) => {
    setScore((s) => ({ ...s, [cat]: (s[cat] || 0) + 1 }))
    setStep((s) => s + 1)
  }
  const reset = () => { setStep(0); setScore({}) }

  if (step < QUESTIONS.length) {
    const { q, a } = QUESTIONS[step]
    return (
      <div className="quiz">
        <small>Question {step + 1} of {QUESTIONS.length}</small>
        <h3>{q}</h3>
        <div className="quiz-opts">
          {a.map(([label, cat]) => (
            <button key={label} className="chip" onClick={() => answer(cat)}>{label}</button>
          ))}
        </div>
      </div>
    )
  }

  const cat = Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0] || 'fade'
  const match = styles.find((s) => s.slug === RESULT_SLUG[cat]) || styles.find((s) => s.category === cat) || styles[0]
  return (
    <div className="quiz result">
      <small>Your match</small>
      <div className="quiz-emoji">{match?.emoji}</div>
      <h3>{match?.name}</h3>
      <p>{match?.description}</p>
      <div className="row">
        <button className="btn" onClick={() => onPick(match)}>Book it</button>
        <button className="btn ghost" onClick={reset}>Try again</button>
      </div>
    </div>
  )
}
