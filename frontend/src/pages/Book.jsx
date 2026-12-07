import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, naira } from '../api'
import Confetti from '../components/Confetti'

const isoDate = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return z.toISOString().slice(0, 10)
}
const nextDays = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d })

export default function Book() {
  const [params] = useSearchParams()
  const [catalog, setCatalog] = useState(null)
  const [styleId, setStyleId] = useState(Number(params.get('style')) || null)
  const [tierId, setTierId] = useState(Number(params.get('tier')) || null)
  const days = useMemo(() => nextDays(14), [])
  const [date, setDate] = useState(isoDate(days[0]))
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  useEffect(() => {
    api.styles().then((c) => {
      setCatalog(c)
      setTierId((t) => t || c.tiers[0]?.id)
    }).catch((e) => setMsg(e.message))
  }, [])

  const loadSlots = (d) => {
    setSlotsLoading(true)
    api.slots(d).then((r) => setSlots(r.slots)).catch((e) => setMsg(e.message)).finally(() => setSlotsLoading(false))
  }
  useEffect(() => { setTime(''); loadSlots(date) }, [date])

  const style = catalog?.styles.find((s) => s.id === styleId)
  const tier = catalog?.tiers.find((t) => t.id === tierId)
  const total = style && tier ? style.price + tier.extra_price : 0

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErrors({}); setMsg('')
    try {
      const r = await api.book({ style_id: styleId, tier_id: tierId, date, time, name, phone, location, notes })
      setDone(r.booking)
    } catch (err) {
      setErrors(err.errors || {})
      setMsg(err.message)
      if (err.status === 409) { setTime(''); loadSlots(date) }
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <section className="success">
        <Confetti />
        <div className="success-card">
          <div className="big-emoji">🎉</div>
          <h1>Request received!</h1>
          <p>Your barber has received the request. It is not confirmed until the barber accepts it.</p>
          <p><b>Booking reference: FZ-{done.id}</b></p>
          <p className="summary-line"><b>{done.style}</b> · {done.tier} · {done.date} at {done.time}</p>
          <p>{done.customer} · {done.customer_phone}</p>
          <p>{done.location}</p>
          <p className="muted small">Keep this reference so you can identify your booking if you contact the barber.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="book">
      <h1 className="h2">Book your cut</h1>
      {msg && <p className="alert" role="alert">{msg}</p>}
      {!catalog && !msg && <p className="muted">Loading the menu…</p>}

      {catalog && (
        <form className="book-grid" onSubmit={submit} noValidate>
          <div className="book-main">
            <fieldset>
              <legend>1 · Choose your service</legend>
              <div className="pick-grid">
                {catalog.styles.map((s) => (
                  <button type="button" key={s.id} className={`pick ${s.id === styleId ? 'on' : ''}`} onClick={() => setStyleId(s.id)}>
                    <span>{s.emoji}</span><b>{s.name}</b><small>{naira(s.price)}</small>
                  </button>
                ))}
              </div>
              {errors.style_id && <small className="err">{errors.style_id}</small>}
            </fieldset>

            <fieldset>
              <legend>2 · Choose the quality</legend>
              <div className="tiers compact">
                {catalog.tiers.map((t) => (
                  <button type="button" key={t.id} className={`tier ${t.slug} ${t.id === tierId ? 'on' : ''}`} onClick={() => setTierId(t.id)}>
                    <strong>{t.name}</strong><em>{t.extra_price ? `+${naira(t.extra_price)}` : 'Included'}</em>
                    <ul>{t.perks.map((p) => <li key={p}>✓ {p}</li>)}</ul>
                  </button>
                ))}
              </div>
              {errors.tier_id && <small className="err">{errors.tier_id}</small>}
            </fieldset>

            <fieldset>
              <legend>3 · Your contact details</legend>
              <label className="field">
                <span>Your name</span>
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} required />
                {errors.name && <small className="err">{errors.name}</small>}
              </label>
              <label className="field">
                <span>Phone number</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={20} required />
                {errors.phone && <small className="err">{errors.phone}</small>}
              </label>
            </fieldset>

            <fieldset>
              <legend>4 · Pick a day</legend>
              <div className="days">
                {days.map((d) => {
                  const v = isoDate(d)
                  return (
                    <button type="button" key={v} className={`day ${v === date ? 'on' : ''}`} onClick={() => setDate(v)}>
                      <small>{d.toLocaleDateString('en', { weekday: 'short' })}</small>
                      <b>{d.getDate()}</b>
                      <small>{d.toLocaleDateString('en', { month: 'short' })}</small>
                    </button>
                  )
                })}
              </div>
              {errors.date && <small className="err">{errors.date}</small>}
            </fieldset>

            <fieldset>
              <legend>5 · Pick an available time</legend>
              <div className="slots" aria-busy={slotsLoading}>
                {slots.map((s) => (
                  <button type="button" key={s.time} disabled={!s.available} className={`slot ${s.time === time ? 'on' : ''}`} onClick={() => setTime(s.time)}>
                    {s.time}
                  </button>
                ))}
              </div>
              {errors.time && <small className="err">{errors.time}</small>}
              {!slotsLoading && slots.length > 0 && slots.every((s) => !s.available) && <p className="muted small">No times are available on this day.</p>}
            </fieldset>

            <fieldset>
              <legend>6 · Where should the barber meet you?</legend>
              <label className="field">
                <span>Apartment / location</span>
                <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Block C, Room 14" maxLength={120} required />
                {errors.location && <small className="err">{errors.location}</small>}
              </label>
              <label className="field">
                <span>Message for the barber (optional)</span>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={300} placeholder="Share any details about the cut or appointment…" />
                {errors.notes && <small className="err">{errors.notes}</small>}
              </label>
            </fieldset>
          </div>

          <aside className="summary">
            <h3>Your appointment</h3>
            <dl>
              <dt>Service</dt><dd>{style ? `${style.emoji} ${style.name}` : '—'}</dd>
              <dt>Quality</dt><dd>{tier?.name || '—'}</dd>
              <dt>When</dt><dd>{time ? `${date} · ${time}` : '—'}</dd>
              <dt>Where</dt><dd>{location || '—'}</dd>
              <dt>Contact</dt><dd>{name || 'Name'}, {phone || 'phone'}</dd>
            </dl>
            <div className="total"><span>Total</span><b>{naira(total)}</b></div>
            <p className="muted small">Pay the barber after your cut. Cash or transfer.</p>
            <button className="btn big" disabled={busy || !style || !tier || !time || !name.trim() || !phone.trim() || !location.trim()}>{busy ? 'Sending…' : 'Submit appointment'}</button>
          </aside>
        </form>
      )}
    </section>
  )
}
