import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { ApiError, api, getToken, setToken } from './api'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!getToken()) { setReady(true); return }
    api.me().then((r) => {
      if (r?.user?.role === 'barber') setUser(r.user)
      else setToken(null)
    }).catch(() => setToken(null)).finally(() => setReady(true))
  }, [])

  const finish = useCallback((r) => {
    if (!r?.token || r.user?.role !== 'barber') {
      throw new ApiError('The server returned an incomplete barber login response. Rebuild the API service and try again.', 502)
    }
    setToken(r.token)
    setUser(r.user)
    return r.user
  }, [])
  const login = useCallback((b) => api.login(b).then(finish), [finish])
  const logout = useCallback(async () => {
    try { await api.logout() } catch { /* token may already be invalid */ }
    setToken(null); setUser(null)
  }, [])

  return <AuthCtx.Provider value={{ user, ready, login, logout }}>{children}</AuthCtx.Provider>
}
