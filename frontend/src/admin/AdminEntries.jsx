import React, { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../lib/api.js'
import LocationPicker from '../components/LocationPicker.jsx'
import { useToast } from '../components/ToastProvider.jsx'

export default function AdminEntries() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [entries, setEntries] = useState([])
  const [trip, setTrip] = useState(null)
  const [picker, setPicker] = useState({ open: false, entryId: null, lat: 0, lng: 0 })

  const load = async () => {
    setLoading(true)
    try {
      const [t, e] = await Promise.all([
        api.get('/admin/trips'),
        api.get(`/admin/trips/${tripId}/entries`)
      ])
      const found = t.data.find(x => x.id === Number(tripId))
      setTrip(found || { id: Number(tripId) })
      setEntries(e.data.entries)
      setError(null)
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to load entries')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [tripId])

  const toggleDisabled = async (entry) => {
    try {
      await api.put(`/admin/entries/${entry.id}/disabled`, { disabled: !entry.disabled })
      notify({ type: 'success', message: `Entry #${entry.id} ${entry.disabled ? 'enabled' : 'disabled'}` })
      load()
    } catch (err) {
      notify({ type: 'error', message: err?.response?.data?.error || 'Failed to update' })
    }
  }

  const openPicker = (entry) => {
    const lat = typeof entry.latitude === 'number' ? entry.latitude : 0
    const lng = typeof entry.longitude === 'number' ? entry.longitude : 0
    setPicker({ open: true, entryId: entry.id, lat, lng })
  }

  const saveCoords = async (loc) => {
    try {
      await api.put(`/admin/entries/${picker.entryId}/coordinates`, { latitude: loc.lat, longitude: loc.lng })
      notify({ type: 'success', message: `Updated coordinates for #${picker.entryId}` })
      setPicker({ open: false, entryId: null, lat: 0, lng: 0 })
      load()
    } catch (err) {
      notify({ type: 'error', message: err?.response?.data?.error || 'Failed to update coordinates' })
    }
  }

  const rows = useMemo(() => entries.map(e => (
    <tr key={e.id}>
      <td>#{e.id}</td>
      <td>{e.content_type}</td>
      <td className='muted'>{new Date(e.timestamp).toLocaleString()}</td>
      <td>{typeof e.latitude === 'number' ? e.latitude.toFixed(5) : '—'}</td>
      <td>{typeof e.longitude === 'number' ? e.longitude.toFixed(5) : '—'}</td>
      <td>{e.traveler_name || '—'}</td>
      <td>
        <button onClick={() => openPicker(e)}>Edit Coords</button>
      </td>
      <td>
        <button onClick={() => toggleDisabled(e)} style={{ background: e.disabled ? '#10b981' : '#6b7280' }}>
          {e.disabled ? 'Enable' : 'Disable'}
        </button>
      </td>
    </tr>
  )), [entries])

  return (
    <div className='container'>
      <div className='row' style={{ justifyContent: 'space-between' }}>
        <h2>Entries • Trip #{trip?.id} {trip?.name ? `• ${trip.name}` : ''}</h2>
        <button onClick={() => navigate('/admin')}>Back</button>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p className='error'>{error}</p>}

      {!loading && (
        <div className='card'>
          <div style={{ overflowX: 'auto' }}>
            <table className='table'>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Type</th>
                  <th>Time</th>
                  <th>Lat</th>
                  <th>Lng</th>
                  <th>Traveler</th>
                  <th>Location</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows}
                {entries.length === 0 && (
                  <tr><td colSpan="8" className='muted'>No entries.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {picker.open && (
        <LocationPicker
          initialLocation={{ lat: picker.lat, lng: picker.lng }}
          onLocationSelect={saveCoords}
          onClose={() => setPicker({ open: false, entryId: null, lat: 0, lng: 0 })}
        />
      )}
    </div>
  )
}

