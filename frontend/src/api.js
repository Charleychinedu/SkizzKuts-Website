const BASE = import.meta.env.VITE_API_URL || '/api'

export const getToken = () => {
  try { return localStorage.getItem('fz_token') } catch { return null }
}
export const setToken = (t) => {
  try { t ? localStorage.setItem('fz_token', t) : localStorage.removeItem('fz_token') } catch { /* ignore */ }
}

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0)
  }
  let data
  try {
    data = await res.json()
  } catch {
    throw new ApiError('The API returned an invalid response. Check VITE_API_URL and confirm the API is reachable.', res.status)
  }
  if (!res.ok) throw new ApiError(data.error || 'Something went wrong.', res.status, data.errors || {})
  return data
}

export const api = {
  login: (b) => request('/auth/login', { method: 'POST', body: b }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  styles: async () => {
    const data = await request('/styles')
    if (!Array.isArray(data?.styles) || !Array.isArray(data?.tiers)) {
      throw new ApiError('The API returned an incomplete menu. Check that VITE_API_URL points to the PHP API.', 502)
    }
    return data
  },
  updateStyle: (id, b) => request(`/styles/${id}`, { method: 'PATCH', body: b }),

  slots: (date) => request(`/slots?date=${date}`),
  book: (b) => request('/bookings', { method: 'POST', body: b }),

  barberBookings: (status = '') => request(`/barber/bookings${status ? `?status=${status}` : ''}`),
  setStatus: (id, status) => request(`/barber/bookings/${id}/status`, { method: 'POST', body: { status } }),

  notifications: () => request('/notifications'),
  readNotifications: () => request('/notifications/read', { method: 'POST' }),
}

export const naira = (n) => '₦' + Number(n).toLocaleString('en-NG')
