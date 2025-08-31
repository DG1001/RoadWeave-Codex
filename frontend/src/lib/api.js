import axios from 'axios'

// Default to same-origin `/api` so Vite dev proxy handles requests in development.
// For production, set VITE_API_BASE_URL to a full URL if the API is on another origin.
const baseURL = import.meta?.env?.VITE_API_BASE_URL || '/api'

const api = axios.create({ baseURL })

let authToken = null
export function setAuthToken(token) {
  authToken = token
  if (token) localStorage.setItem('admin_jwt', token)
  else localStorage.removeItem('admin_jwt')
}

export function getAuthToken() {
  return authToken || localStorage.getItem('admin_jwt') || null
}

api.interceptors.request.use((config) => {
  const t = getAuthToken()
  if (t) config.headers = { ...(config.headers || {}), Authorization: `Bearer ${t}` }
  return config
})

export default api
