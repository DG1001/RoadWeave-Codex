import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { setAuthToken } from '../lib/api.js'

export default function AdminLogin() {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin_password')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const onSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const r = await api.post('/admin/login', { username, password })
      setAuthToken(r.data.token)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err?.response?.data?.error || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className='container'>
      <div className='card' style={{ maxWidth: 420, margin: '40px auto' }}>
        <h2>Admin Login</h2>
        <form onSubmit={onSubmit}>
          <div className='row'>
            <input placeholder='Username' value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className='row'>
            <input type='password' placeholder='Password' value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {error && <p className='error'>{error}</p>}
          <div className='row'>
            <button disabled={loading} type='submit'>{loading ? 'Signing in…' : 'Sign in'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

