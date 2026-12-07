import { useCallback, useEffect, useState } from 'react'
import { api, naira } from '../api'

const STATUS = {
  pending: ['Waiting for barber', 'warn'],
  confirmed: ['Confirmed', 'ok'],
  completed: ['Done', 'done'],
  cancelled: ['Cancelled', 'bad'],
}

const TABS = [['pending', 'New requests'], ['confirmed', 'Confirmed'], ['completed', 'Done'], ['cancelled', 'Cancelled'], ['', 'Booking history']]

function PriceEditor() {
  const [catalog, setCatalog] = useState(null)
  const [saved, setSaved] = useState('')

  useEffect(() => { api.styles().then(setCatalog).catch(() => {}) }, [])

  const save = async (s, price) => {
    try {
      await api.updateStyle(s.id, { price: Number(price) })
      setSaved(`${s.name} updated`)
      setTimeout(() => setSaved(''), 2000)
    } catch (e) { setSaved(e.message) }
  }

  if (!catalog) return null
  return (
    <details className="editor">
      <summary>Edit my prices {saved && <em>· {saved}</em>}</summary>
      <div className="editor-grid">
        {catalog.styles.map((s) => (
          <label key={s.id} className="field inline">
            <span>{s.emoji} {s.name}</span>
            <input type="number" min="0" step="100" defaultValue={s.price} onBlur={(e) => Number(e.target.value) !== s.price && save(s, e.target.value)} />
          </label>
        ))}
      </div>
    </details>
  )
}

export default function Barber() {
  const [tab, setTab] = useState('pending')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api.barberBookings(tab).then(setData).catch((e) => setError(e.message))
  }, [tab])

  useEffect(() => {
    load()
    const t = setInterval(load, 20000) // light polling so new requests show up
    return () => clearInterval(t)
  }, [load])

  const act = async (id, status) => {
    try { await api.setStatus(id, status); load() } catch (e) { setError(e.message) }
  }

  return (
    <section className="page">
      <div className="page-head"><h1 className="h2">Barber desk</h1></div>
      {error && <p className="alert">{error}</p>}

      <div className="stats">
        <div><b>{data?.stats.pending ?? '–'}</b><span>New requests</span></div>
        <div><b>{data?.stats.confirmed ?? '–'}</b><span>Confirmed</span></div>
        <div><b>{data ? naira(data.stats.earned) : '–'}</b><span>Earned (completed)</span></div>
      </div>

      <PriceEditor />

      <div className="cats">
        {TABS.map(([k, label]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{label}</button>)}
      </div>

      {data?.bookings.length === 0 && <div className="empty"><div>🪑</div><h3>Nothing here</h3><p>Quiet chair for now.</p></div>}
      <div className="list">
        {data?.bookings.map((b) => (
          <article className="row-card" key={b.id}>
            <div className="rc-emoji">{b.emoji}</div>
            <div className="rc-main">
              <h3>{b.customer} <small>· {b.style} ({b.tier})</small></h3>
              <p>📅 {b.date} at {b.time} · 📍 {b.location}</p>
              <p className="muted small">{b.customer_phone}{b.customer_email ? ` · ${b.customer_email}` : ''}</p>
              {b.notes && <p className="muted small">“{b.notes}”</p>}
            </div>
            <div className="rc-side">
              <b>{naira(b.price)}</b>
              <span className={`status ${STATUS[b.status][1]}`}>{STATUS[b.status][0]}</span>
              <div className="actions">
                {b.status === 'pending' && <><button className="btn sm" onClick={() => act(b.id, 'confirmed')}>Accept</button><button className="btn ghost sm" onClick={() => act(b.id, 'cancelled')}>Decline</button></>}
                {b.status === 'confirmed' && <><button className="btn sm" onClick={() => act(b.id, 'completed')}>Mark done</button><button className="btn ghost sm" onClick={() => act(b.id, 'cancelled')}>Cancel</button></>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
