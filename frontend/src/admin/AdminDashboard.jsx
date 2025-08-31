import React, { useEffect, useState } from 'react'
import api, { setAuthToken, getAuthToken } from '../lib/api.js'
import ConfirmModal from '../components/ConfirmModal.jsx'
import { useToast } from '../components/ToastProvider.jsx'
import { useNavigate } from 'react-router-dom'

export default function AdminDashboard() {
  const [trips, setTrips] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [newTrip, setNewTrip] = useState({ name: '', description: '', blog_language: 'en' })
  const token = getAuthToken()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [deleteState, setDeleteState] = useState({ open: false, tripId: null, name: '' })

  const load = async () => {
    setLoading(true)
    try {
      const r = await api.get('/admin/trips')
      setTrips(r.data)
      setError(null)
    } catch (e) {
      setError(e?.response?.data?.error || 'Failed to load trips')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const createTrip = async () => {
    if (!newTrip.name) return
    try {
      await api.post('/admin/trips', newTrip)
      setNewTrip({ name: '', description: '', blog_language: 'en' })
      notify({ type: 'success', message: 'Trip created' })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to create trip' })
    }
  }

  const addTraveler = async (tripId) => {
    const name = prompt('Traveler name?')
    if (!name) return
    try {
      await api.post(`/admin/trips/${tripId}/travelers`, { name })
      notify({ type: 'success', message: 'Traveler added' })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to add traveler' })
    }
  }

  const setLang = async (tripId) => {
    const blog_language = prompt('Language code (e.g., en, es, fr)')
    if (!blog_language) return
    try {
      await api.put(`/admin/trips/${tripId}/language`, { blog_language })
      notify({ type: 'success', message: 'Language updated' })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to update language' })
    }
  }

  const togglePublic = async (trip) => {
    try {
      await api.put(`/admin/trips/${trip.id}/public`, { public_enabled: !trip.public_enabled })
      notify({ type: 'success', message: `Public ${!trip.public_enabled ? 'enabled' : 'disabled'}` })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to update' })
    }
  }

  const toggleReactions = async (trip) => {
    try {
      await api.put(`/admin/trips/${trip.id}/reactions`, { reactions_enabled: !trip.reactions_enabled })
      notify({ type: 'success', message: `Reactions ${!trip.reactions_enabled ? 'enabled' : 'disabled'}` })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to update' })
    }
  }

  const migrateContent = async (tripId) => {
    try {
      await api.post(`/admin/trips/${tripId}/migrate-content`)
      notify({ type: 'success', message: 'Content migrated' })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to migrate' })
    }
  }

  const regenerateBlog = async (tripId) => {
    try {
      await api.post(`/admin/trips/${tripId}/regenerate-blog`)
      notify({ type: 'info', message: 'Regeneration started' })
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to start regeneration' })
    }
  }

  const recreateBlog = async (tripId, background = true) => {
    try {
      const r = await api.post(`/admin/trips/${tripId}/regenerate-blog`, { replace: true, background })
      if (background) {
        notify({ type: 'info', message: 'Recreation started in background' })
      } else {
        const n = r.data?.pieces_created ?? 0
        notify({ type: 'success', message: `Recreated ${n} piece(s)` })
        load()
      }
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to recreate' })
    }
  }

  const appendSummary = async (tripId) => {
    try {
      await api.post(`/admin/trips/${tripId}/regenerate-blog`, { replace: false })
      notify({ type: 'info', message: 'Summary generation started' })
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to start summary' })
    }
  }

  const deleteTrip = async (tripId, name) => {
    setDeleteState({ open: true, tripId, name })
  }
  const confirmDelete = async () => {
    const id = deleteState.tripId
    try {
      await api.delete(`/admin/trips/${id}`)
      notify({ type: 'success', message: 'Trip deleted' })
      setDeleteState({ open: false, tripId: null, name: '' })
      load()
    } catch (e) {
      notify({ type: 'error', message: e?.response?.data?.error || 'Failed to delete trip' })
    }
  }

  const showEntries = (tripId) => {
    navigate(`/admin/trips/${tripId}/entries`)
  }

  const logout = () => { setAuthToken(null); location.href = '/admin/login' }

  return (
    <div className='container'>
      <div className='row' style={{ justifyContent: 'space-between' }}>
        <h2>Admin Dashboard</h2>
        <div className='row'>
          <code style={{ marginRight: 8 }}>JWT: {token ? 'set' : 'missing'}</code>
          <button onClick={logout}>Logout</button>
        </div>
      </div>

      <div className='card'>
        <h3>Create Trip</h3>
        <div className='row'>
          <input placeholder='Name' value={newTrip.name} onChange={e => setNewTrip(v => ({ ...v, name: e.target.value }))} />
        </div>
        <div className='row'>
          <input placeholder='Description' value={newTrip.description} onChange={e => setNewTrip(v => ({ ...v, description: e.target.value }))} />
        </div>
        <div className='row'>
          <input placeholder='Language (en)' value={newTrip.blog_language} onChange={e => setNewTrip(v => ({ ...v, blog_language: e.target.value }))} />
          <button onClick={createTrip}>Create</button>
        </div>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p className='error'>{error}</p>}

      {trips.map(trip => (
        <div key={trip.id} className='card'>
          <div className='row' style={{ justifyContent: 'space-between' }}>
            <h3>{trip.name}</h3>
            <div className='row'>
              <button onClick={() => showEntries(trip.id)}>Entries</button>
              <button onClick={() => setLang(trip.id)}>Language</button>
              <button onClick={() => togglePublic(trip)}>{trip.public_enabled ? 'Disable Public' : 'Enable Public'}</button>
              <button onClick={() => toggleReactions(trip)}>{trip.reactions_enabled ? 'Disable Reactions' : 'Enable Reactions'}</button>
              <button onClick={() => recreateBlog(trip.id, true)} title="Wipe and rebuild from entries (background)">Recreate (bg)</button>
              <button onClick={() => recreateBlog(trip.id, false)} title="Wipe and rebuild from entries (foreground)">Recreate (fg)</button>
              <button onClick={() => appendSummary(trip.id)} title="Append a single AI summary piece">Append summary</button>
              <button onClick={() => migrateContent(trip.id)}>Migrate Content</button>
              <button onClick={() => addTraveler(trip.id)}>Add Traveler</button>
              <button onClick={() => deleteTrip(trip.id, trip.name)} style={{ background: '#dc2626' }}>Delete</button>
            </div>
          </div>
          <p className='muted'>{trip.description || 'No description'}</p>
          <div className='row'>
            <code>Admin token: {trip.admin_token}</code>
          </div>
          <div className='row'>
            <code>Public: {String(trip.public_enabled)} • Token: {trip.public_token || 'n/a'}</code>
          </div>
          <div style={{ marginTop: 8 }}>
            <strong>Travelers</strong>
            <ul>
              {trip.travelers.map(t => (
                <li key={t.id}><code>{t.name}</code> — token: <code>{t.token}</code></li>
              ))}
              {trip.travelers.length === 0 && <li className='muted'>No travelers yet.</li>}
            </ul>
          </div>
        </div>
      ))}

      <ConfirmModal
        open={deleteState.open}
        title="Delete Trip"
        message={`Are you sure you want to delete "${deleteState.name || ''}"? This cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteState({ open: false, tripId: null, name: '' })}
      />
    </div>
  )
}
