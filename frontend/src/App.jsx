import { useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import Navbar from './components/Navbar'
import Splash from './components/Splash'
import Home from './pages/Home'
import AuthPage from './pages/AuthPage'
import Book from './pages/Book'
import Barber from './pages/Barber'

function Protected({ role, children }) {
  const { user, ready } = useAuth()
  const loc = useLocation()
  if (!ready) return <div className="center-note">Loading…</div>
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />
  if (role && user.role !== role) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const [splashDone, setSplashDone] = useState(() => {
    try { return sessionStorage.getItem('fz_splash') === '1' } catch { return false }
  })
  const finishSplash = () => {
    try { sessionStorage.setItem('fz_splash', '1') } catch { /* ignore */ }
    setSplashDone(true)
  }

  return (
    <>
      {!splashDone && <Splash onDone={finishSplash} />}
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage />} />
          <Route path="/signup" element={<Navigate to="/book" replace />} />
          <Route path="/book" element={<Book />} />
          <Route path="/dashboard" element={<Navigate to="/book" replace />} />
          <Route path="/barber" element={<Protected role="barber"><Barber /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer">
        <span>💈 SkizzKuts · Fresh cuts on campus</span>
        <span>Made for students, by a barber who gets it.</span>
      </footer>
    </>
  )
}
