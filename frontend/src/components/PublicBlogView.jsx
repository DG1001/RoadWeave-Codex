import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import ReactMarkdown from 'react-markdown'
import CalendarView from './CalendarView.jsx'
import PostReactions from './PostReactions.jsx'
import api from '../lib/api.js'
import MiniMapModal from './MiniMapModal.jsx'

const createIcon = (color = '#007bff') => {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="background-color:${color};width:18px;height:18px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  })
}

function FitBounds({ points }) {
  const map = useMap()
  useEffect(() => {
    if (!points || points.length === 0) return
    const bounds = L.latLngBounds(points)
    map.fitBounds(bounds, { padding: [20, 20] })
  }, [points, map])
  return null
}

export default function PublicBlogView() {
  const { token } = useParams()
  const [trip, setTrip] = useState(null)
  const [pieces, setPieces] = useState([])
  const [calendar, setCalendar] = useState({})
  const [selectedDate, setSelectedDate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [miniMap, setMiniMap] = useState(null)
  const [highlightId, setHighlightId] = useState(null)
  const itemRefs = useRef(new Map())

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const [t, p, c] = await Promise.all([
          api.get(`/public/${token}`),
          api.get(`/public/${token}/content`),
          api.get(`/public/${token}/content/calendar`)
        ])
        if (!mounted) return
        setTrip(t.data.trip)
        setPieces(p.data.content_pieces)
        setCalendar(c.data)
        setError(null)
      } catch (e) {
        setError(e?.response?.data?.error || 'Failed to load')
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => { mounted = false }
  }, [token])

  const filtered = useMemo(() => {
    if (!selectedDate) return pieces
    return pieces.filter(p => (p.content_date || '').startsWith(selectedDate))
  }, [pieces, selectedDate])

  const points = useMemo(() => (
    filtered
      .filter(p => typeof p.latitude === 'number' && typeof p.longitude === 'number')
      .map(p => [p.latitude, p.longitude])
  ), [filtered])

  const onMarkerClick = (id) => {
    const el = itemRefs.current.get(id)
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setHighlightId(id)
      setTimeout(() => setHighlightId(null), 1500)
    }
  }

  if (loading) return <div className='container'><p>Loading…</p></div>
  if (error) return <div className='container'><p className='error'>{error}</p></div>
  if (!trip) return null

  return (
    <div className='container'>
      <h2>{trip.name}</h2>
      {trip.description && <p className='muted'>{trip.description}</p>}

      <div className='layout'>
        <div className='left'>
          <div className='card'>
            <h3>Map</h3>
            <div className='map-wrap'>
              <MapContainer style={{ height: 280 }} center={[0,0]} zoom={2} scrollWheelZoom={false}>
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {filtered.map(p => (
                  (typeof p.latitude === 'number' && typeof p.longitude === 'number') ? (
                    <Marker key={p.id} position={[p.latitude, p.longitude]} icon={createIcon('#28a745')} eventHandlers={{ click: () => onMarkerClick(p.id) }}>
                      <Popup>
                        <div style={{maxWidth: 240}}>
                          <strong>Content #{p.id}</strong>
                          <div className="popup-md"><ReactMarkdown>{(p.generated_content || '').slice(0, 200)}</ReactMarkdown></div>
                        </div>
                      </Popup>
                    </Marker>
                  ) : null
                ))}
                <FitBounds points={points} />
              </MapContainer>
            </div>
          </div>
          <div className='card'>
            <h3>Calendar</h3>
            <CalendarView calendarData={calendar} selectedDate={selectedDate} onDateSelect={setSelectedDate} />
          </div>
        </div>

        <div className='right'>
          {filtered.map(p => (
            <div key={p.id} ref={el => el && itemRefs.current.set(p.id, el)} className={`card ${highlightId === p.id ? 'highlight' : ''}`}>
              <div className='muted'>{new Date(p.timestamp).toLocaleString()} • {p.content_date}</div>
              <div className='markdown'>
                <ReactMarkdown
                  components={{
                    img: ({node, ...props}) => <img loading="lazy" {...props} />,
                    a: ({node, ...props}) => <a {...props} target="_blank" rel="noopener noreferrer" />
                  }}
                >
                  {p.generated_content || ''}
                </ReactMarkdown>
              </div>
              {(typeof p.latitude === 'number' && typeof p.longitude === 'number') && (
                <div className='row'>
                  <button onClick={() => setMiniMap({ lat: p.latitude, lng: p.longitude })}>View on map</button>
                </div>
              )}
              {trip.reactions_enabled && (
                <PostReactions token={token} contentId={p.id} />
              )}
            </div>
          ))}
          {filtered.length === 0 && <p className='muted'>No content for selected date.</p>}
        </div>
      </div>
      {miniMap && <MiniMapModal location={miniMap} onClose={() => setMiniMap(null)} />}
    </div>
  )
}
