import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export default function AuthPage() {
  const { user, login } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/barber" replace />

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErrors({}); setMsg('')
    try {
      await login({ email: form.email, password: form.password })
      nav(loc.state?.from || '/barber', { replace: true })
    } catch (err) {
      setErrors(err.errors || {})
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }

  const field = (k, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <small className="err">{errors[k]}</small>}
    </label>
  )

  return (
    <section className="auth">
      <div className="auth-art" aria-hidden="true">
        <div className="pole small"><i /></div>
        <h2>Barber access.</h2>
        <p>This sign-in is for the barber dashboard. Customers can book without an account.</p>
      </div>
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>Barber log in</h1>
        {msg && <p className="alert" role="alert">{msg}</p>}
        {field('email', 'Email', { type: 'email', autoComplete: 'email', required: true })}
        {field('password', 'Password', { type: 'password', autoComplete: 'current-password', required: true })}
        <button className="btn big" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
    </section>
  )
}
