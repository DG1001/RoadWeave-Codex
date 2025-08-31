import axios from 'axios'

const baseURL = import.meta?.env?.VITE_API_BASE_URL || 'http://localhost:5000/api'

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
