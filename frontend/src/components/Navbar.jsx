import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth'

function Bell() {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState({ notifications: [], unread: 0 })
  const box = useRef(null)

  const load = () => api.notifications().then(setData).catch(() => {})
  useEffect(() => {
    load()
    const t = setInterval(load, 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next && data.unread) {
      await api.readNotifications().catch(() => {})
      setData((d) => ({ ...d, unread: 0 }))
    }
  }

  return (
    <div className="bell" ref={box}>
      <button className="icon-btn" onClick={toggle} aria-label={`Notifications (${data.unread} unread)`}>
        🔔{data.unread > 0 && <b className="badge">{data.unread}</b>}
      </button>
      {open && (
        <div className="bell-pop">
          <h4>Notifications</h4>
          {data.notifications.length === 0 && <p className="muted">Nothing yet.</p>}
          {data.notifications.map((n) => (
            <div key={n.id} className={`note ${n.is_read ? '' : 'new'}`}>
              <strong>{n.title}</strong>
              <span>{n.body}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return (
    <header className="nav">
      <Link to="/" className="logo"><span className="logo-pole" />SKIZZ<em>KUTS</em></Link>
      <nav className="nav-links" aria-label="Main navigation">
        <NavLink to="/" end className="nav-item">
          <span className="nav-icon" aria-hidden="true">⌂</span>
          <span>Home</span>
        </NavLink>
        <NavLink to="/book" className="nav-item nav-book">
          <span className="nav-icon" aria-hidden="true">✂</span>
          <span>Book a cut</span>
        </NavLink>
        {user?.role === 'barber' && (
          <NavLink to="/barber" className="nav-item">
            <span className="nav-icon" aria-hidden="true">▦</span>
            <span>Barber desk</span>
          </NavLink>
        )}
      </nav>
      <div className="nav-right">
        {user ? (
          <>
            <Bell />
            <span className="hello">Hi, {user.name.split(' ')[0]}</span>
            <button className="btn ghost sm" onClick={async () => { await logout(); nav('/') }}>Log out</button>
          </>
        ) : (
          <>
            <Link className="btn ghost sm" to="/login">Barber login</Link>
          </>
        )}
      </div>
    </header>
  )
}
