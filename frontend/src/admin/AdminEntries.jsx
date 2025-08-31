import React, { useEffect, useMemo, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../lib/api.js'
import LocationPicker from '../components/LocationPicker.jsx'
import { useToast } from '../components/ToastProvider.jsx'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'

export default function AdminEntries() {
  const { tripId } = useParams()
  const navigate = useNavigate()
  const { notify } = useToast()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [entries, setEntries] = useState([])
  const [trip, setTrip] = useState(null)
  const [picker, setPicker] = useState({ open: false, entryId: null, lat: 0, lng: 0 })
  const [bulkPicker, setBulkPicker] = useState({ open: false, lat: 0, lng: 0 })
  const [types, setTypes] = useState({ text: true, photo: true, audio: true })
  const [status, setStatus] = useState('all') // all | enabled | disabled
  const [withLocation, setWithLocation] = useState(false)
  const [q, setQ] = useState('')
  const [selected, setSelected] = useState(() => new Set())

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
    
  )), [entries])
  
  const filtered = useMemo(() => {
    return entries.filter(e => {
      if (!types[e.content_type]) return false
      if (status === 'enabled' && e.disabled) return false
      if (status === 'disabled' && !e.disabled) return false
      const hasLoc = typeof e.latitude === 'number' && typeof e.longitude === 'number'
      if (withLocation && !hasLoc) return false
      if (q) {
        const s = `${e.traveler_name || ''} ${e.content || ''}`.toLowerCase()
        if (!s.includes(q.toLowerCase())) return false
      }
      return true
    })
  }, [entries, types, status, withLocation, q])

  const renderRows = useMemo(() => filtered.map(e => (
    <tr key={e.id}>
      <td>
        <input
          type='checkbox'
          checked={selected.has(e.id)}
          onChange={(ev) => {
            setSelected(prev => {
              const next = new Set(prev)
              if (ev.target.checked) next.add(e.id); else next.delete(e.id)
              return next
            })
          }}
        />
      </td>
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
  )), [filtered])

  const points = useMemo(() => (
    filtered
      .filter(e => typeof e.latitude === 'number' && typeof e.longitude === 'number')
      .map(e => [e.latitude, e.longitude])
  ), [filtered])

  const icon = useMemo(() => L.divIcon({
    className: 'custom-marker',
    html: '<div style="background-color:#f59e0b;width:18px;height:18px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  }), [])

  function FitBounds({ pts }) {
    const map = useMap()
    useEffect(() => {
      if (!pts || pts.length === 0) return
      const bounds = L.latLngBounds(pts)
      map.fitBounds(bounds, { padding: [20, 20] })
    }, [pts, map])
    return null
  }

  const allFilteredSelected = filtered.length > 0 && filtered.every(e => selected.has(e.id))
  const toggleSelectAllFiltered = () => {
    setSelected(prev => {
      const next = new Set(prev)
      if (allFilteredSelected) {
        filtered.forEach(e => next.delete(e.id))
      } else {
        filtered.forEach(e => next.add(e.id))
      }
      return next
    })
  }

  const clearSelection = () => setSelected(new Set())

  const bulkSetDisabled = async (disabled) => {
    if (selected.size === 0) return
    const ids = Array.from(selected)
    notify({ type: 'info', message: `Updating ${ids.length} entr${ids.length===1?'y':'ies'}…` })
    const results = await Promise.allSettled(ids.map(id => api.put(`/admin/entries/${id}/disabled`, { disabled })))
    const ok = results.filter(r => r.status === 'fulfilled').length
    const fail = results.length - ok
    notify({ type: fail ? 'error' : 'success', message: `Updated ${ok} • Failed ${fail}` })
    clearSelection(); load()
  }

  const openBulkPicker = () => {
    // seed with average of current selected locations (if any)
    const sel = entries.filter(e => selected.has(e.id) && typeof e.latitude === 'number' && typeof e.longitude === 'number')
    const lat = sel.length ? sel.reduce((s,e)=>s+e.latitude,0)/sel.length : 0
    const lng = sel.length ? sel.reduce((s,e)=>s+e.longitude,0)/sel.length : 0
    setBulkPicker({ open: true, lat, lng })
  }

  const bulkSaveCoords = async ({ lat, lng }) => {
    const ids = Array.from(selected)
    setBulkPicker({ open: false, lat: 0, lng: 0 })
    if (ids.length === 0) return
    notify({ type: 'info', message: `Setting coords for ${ids.length} entr${ids.length===1?'y':'ies'}…` })
    const results = await Promise.allSettled(ids.map(id => api.put(`/admin/entries/${id}/coordinates`, { latitude: lat, longitude: lng })))
    const ok = results.filter(r => r.status === 'fulfilled').length
    const fail = results.length - ok
    notify({ type: fail ? 'error' : 'success', message: `Updated ${ok} • Failed ${fail}` })
    clearSelection(); load()
  }

  return (
    <div className='container'>
      <div className='row' style={{ justifyContent: 'space-between' }}>
        <h2>Entries • Trip #{trip?.id} {trip?.name ? `• ${trip.name}` : ''}</h2>
        <button onClick={() => navigate('/admin')}>Back</button>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p className='error'>{error}</p>}

      <div className='card'>
        <h3>Filters</h3>
        <div className='row' style={{ flexWrap: 'wrap' }}>
          <label><input type='checkbox' checked={types.text} onChange={e => setTypes(v => ({ ...v, text: e.target.checked }))} /> text</label>
          <label><input type='checkbox' checked={types.photo} onChange={e => setTypes(v => ({ ...v, photo: e.target.checked }))} /> photo</label>
          <label><input type='checkbox' checked={types.audio} onChange={e => setTypes(v => ({ ...v, audio: e.target.checked }))} /> audio</label>
          <select value={status} onChange={e => setStatus(e.target.value)}>
            <option value='all'>All</option>
            <option value='enabled'>Enabled only</option>
            <option value='disabled'>Disabled only</option>
          </select>
          <label><input type='checkbox' checked={withLocation} onChange={e => setWithLocation(e.target.checked)} /> With location</label>
          <input placeholder='Search traveler/content' value={q} onChange={e => setQ(e.target.value)} />
        </div>
        <div className='muted'>Showing {filtered.length} of {entries.length} entries</div>
      </div>

      <div className='card'>
        <h3>Map Preview</h3>
        <div className='map-wrap'>
          <MapContainer style={{ height: 280 }} center={[0,0]} zoom={2} scrollWheelZoom={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {filtered.map(e => (
              (typeof e.latitude === 'number' && typeof e.longitude === 'number') ? (
                <Marker key={e.id} position={[e.latitude, e.longitude]} icon={icon}>
                  <Popup>
                    <div style={{maxWidth: 220}}>
                      <strong>#{e.id}</strong> • {e.content_type}<br/>
                      <span className='muted'>{new Date(e.timestamp).toLocaleString()}</span>
                    </div>
                  </Popup>
                </Marker>
              ) : null
            ))}
            <FitBounds pts={points} />
          </MapContainer>
        </div>
      </div>

      {!loading && (
        <div className='card'>
          <div className='row' style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <div className='row'>
              <label><input type='checkbox' checked={allFilteredSelected} onChange={toggleSelectAllFiltered} /> Select all (filtered)</label>
              <span className='muted'>Selected: {selected.size}</span>
              {selected.size > 0 && <button onClick={clearSelection} style={{ background:'#374151' }}>Clear</button>}
            </div>
            <div className='row'>
              <button disabled={selected.size===0} onClick={() => bulkSetDisabled(false)} style={{ background:'#10b981' }}>Enable</button>
              <button disabled={selected.size===0} onClick={() => bulkSetDisabled(true)} style={{ background:'#6b7280' }}>Disable</button>
              <button disabled={selected.size===0} onClick={openBulkPicker} style={{ background:'#f59e0b' }}>Set Location…</button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className='table'>
              <thead>
                <tr>
                  <th></th>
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
                  <tr><td colSpan="9" className='muted'>No entries.</td></tr>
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

      {bulkPicker.open && (
        <LocationPicker
          initialLocation={{ lat: bulkPicker.lat, lng: bulkPicker.lng }}
          onLocationSelect={bulkSaveCoords}
          onClose={() => setBulkPicker({ open: false, lat: 0, lng: 0 })}
        />
      )}
    </div>
  )
}
