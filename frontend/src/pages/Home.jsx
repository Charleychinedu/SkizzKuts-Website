import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, naira } from '../api'
import { useAuth } from '../auth'
import FadeMeter from '../components/FadeMeter'
import Quiz from '../components/Quiz'

const CATS = [
  ['all', 'All cuts'], ['fade', 'Fades'], ['classic', 'Classics'], ['afro', 'Afro & waves'], ['creative', 'Creative'], ['beard', 'Beard'],
]
const TICKER = ['Skin fades', 'Line-ups', 'Hostel visits', 'Exam-week specials', 'Hot towels', 'Fresh for the weekend', 'No queue stress']

export default function Home() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [catalog, setCatalog] = useState(null)
  const [error, setError] = useState('')
  const [cat, setCat] = useState('all')
  const [tierId, setTierId] = useState(null)

  useEffect(() => {
    api.styles().then((c) => { setCatalog(c); setTierId(c.tiers[0]?.id) }).catch((e) => setError(e.message))
  }, [])

  const tier = catalog?.tiers.find((t) => t.id === tierId)
  const shown = useMemo(
    () => (catalog ? catalog.styles.filter((s) => cat === 'all' || s.category === cat) : []),
    [catalog, cat]
  )

  const goBook = (styleId) => {
    const q = new URLSearchParams({ style: styleId, tier: tierId || '' }).toString()
    nav(`/book?${q}`)
  }

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="hero-blob b1" /><div className="hero-blob b2" />
        <span className="float f1">✂️</span><span className="float f2">💈</span><span className="float f3">🔥</span><span className="float f4">🪮</span>
        <div className="hero-copy">
          <p className="eyebrow">Campus barber · No account needed</p>
          <h1>Book a <span className="hl">cut.</span><br />Look <span className="hl hot">fresh.</span></h1>
          <p className="lead">Choose your style and a time. Your barber comes to you.</p>
          <div className="row">
            <Link to={user?.role === 'barber' ? '/barber' : '/book'} className="btn big">{user?.role === 'barber' ? 'Open barber desk' : 'Book a cut'}</Link>
            <a href="#menu" className="btn ghost big">See styles</a>
          </div>
          <ul className="proof">
            <li><b>13</b> styles</li><li><b>3</b> quality levels</li><li><b>₦1,000</b> and up</li>
          </ul>
        </div>
        <div className="hero-art">
          <div className="pole" aria-hidden="true"><i /></div>
          <FadeMeter />
        </div>
      </section>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">{[...TICKER, ...TICKER, ...TICKER].map((t, i) => <span key={i}>✂ {t}</span>)}</div>
      </div>

      {/* HOW IT WORKS */}
      <section className="section">
        <h2 className="h2">How it works</h2>
        <div className="steps">
          {[['1', 'Choose your cut', 'Browse the styles and prices, then pick a service.'], ['2', 'Pick a time', 'Choose an available date and time slot.'], ['3', 'Add your details', 'Tell the barber your name, phone number and location.'], ['4', 'Get your appointment', 'Your request is sent to the barber; they will follow up to confirm.']].map(([n, t, d]) => (
            <div className="step" key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></div>
          ))}
        </div>
      </section>

      {/* QUIZ */}
      <section className="section quiz-wrap">
        <div>
          <h2 className="h2">Not sure what to get?</h2>
          <p className="muted big-p">Answer three quick questions and we will match you with a cut.</p>
        </div>
        {catalog ? <Quiz styles={catalog.styles} onPick={(s) => goBook(s.id)} /> : <div className="quiz skeleton" />}
      </section>

      {/* MENU */}
      <section className="section" id="menu">
        <h2 className="h2">The menu</h2>
        <p className="muted big-p">Prices change with the quality level you choose.</p>

        {error && <p className="alert">{error}</p>}

        <div className="tiers">
          {catalog?.tiers.map((t) => (
            <button key={t.id} className={`tier ${t.id === tierId ? 'on' : ''} ${t.slug}`} onClick={() => setTierId(t.id)}>
              <strong>{t.name}</strong>
              <span>{t.tagline}</span>
              <em>{t.extra_price ? `+${naira(t.extra_price)}` : 'Base price'}</em>
              <ul>{t.perks.map((p) => <li key={p}>✓ {p}</li>)}</ul>
            </button>
          ))}
        </div>

        <div className="cats" role="tablist">
          {CATS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={cat === k} className={`chip ${cat === k ? 'on' : ''}`} onClick={() => setCat(k)}>{label}</button>
          ))}
        </div>

        <div className="grid">
          {!catalog && !error && Array.from({ length: 6 }, (_, i) => <div className="card skeleton" key={i} />)}
          {shown.map((s) => (
            <article className="card" key={s.id}>
              {s.popular && <span className="tag">🔥 Popular</span>}
              <div className="emoji">{s.emoji}</div>
              <h3>{s.name}</h3>
              <p>{s.description}</p>
              <div className="card-foot">
                <div>
                  <b className="price">{naira(s.price + (tier?.extra_price || 0))}</b>
                  <small>{s.duration_min} min · {tier?.name}</small>
                </div>
                <button className="btn sm" onClick={() => goBook(s.id)}>Book</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="cta">
        <h2>Your next cut is one tap away.</h2>
        <Link to={user?.role === 'barber' ? '/barber' : '/book'} className="btn big dark">{user?.role === 'barber' ? 'Open barber desk' : 'Book now'}</Link>
      </section>
    </>
  )
}
