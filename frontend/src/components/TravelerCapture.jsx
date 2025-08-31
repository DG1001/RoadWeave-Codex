import React, { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import api from '../lib/api.js'

export default function TravelerCapture() {
  const { token } = useParams()
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [kind, setKind] = useState('text') // text | photo | audio
  const [coords, setCoords] = useState({ lat: null, lng: null })
  const [status, setStatus] = useState('')
  const [rec, setRec] = useState({ recording: false })
  const mediaRecorder = useRef(null)
  const audioChunks = useRef([])

  useEffect(() => {
    if (!('geolocation' in navigator)) return
    const id = navigator.geolocation.watchPosition((p) => {
      setCoords({ lat: p.coords.latitude, lng: p.coords.longitude })
    })
    return () => navigator.geolocation.clearWatch(id)
  }, [])

  const onPickFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    // Try to parse EXIF GPS on images
    if (f.type.startsWith('image/')) {
      try {
        const { default: EXIF } = await import('exif-js')
        const buff = await f.arrayBuffer()
        const blob = new Blob([buff])
        EXIF.getData(blob, function () {
          const lat = EXIF.getTag(this, 'GPSLatitude')
          const latRef = EXIF.getTag(this, 'GPSLatitudeRef')
          const lng = EXIF.getTag(this, 'GPSLongitude')
          const lngRef = EXIF.getTag(this, 'GPSLongitudeRef')
          const toDeg = (arr) => arr[0] + arr[1]/60 + arr[2]/3600
          if (lat && lng) {
            let la = toDeg(lat)
            let ln = toDeg(lng)
            if (latRef === 'S') la = -la
            if (lngRef === 'W') ln = -ln
            setCoords({ lat: la, lng: ln })
          }
        })
      } catch (_) {
        // ignore
      }
    }
  }

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    mediaRecorder.current = new MediaRecorder(stream)
    audioChunks.current = []
    mediaRecorder.current.ondataavailable = (ev) => audioChunks.current.push(ev.data)
    mediaRecorder.current.onstop = () => {
      const blob = new Blob(audioChunks.current, { type: 'audio/webm' })
      const f = new File([blob], 'recording.webm', { type: blob.type })
      setFile(f)
      setRec({ recording: false })
    }
    mediaRecorder.current.start()
    setRec({ recording: true })
  }

  const stopRecording = () => {
    mediaRecorder.current?.stop()
  }

  const submit = async () => {
    setStatus('')
    try {
      if (kind === 'text') {
        if (!text.trim()) return setStatus('Please enter some text.')
        await api.post(`/traveler/${token}/entries`, {
          content_type: 'text', content: text, latitude: coords.lat, longitude: coords.lng
        })
      } else {
        if (!file) return setStatus('Select a file or record audio.')
        const form = new FormData()
        form.set('content_type', kind)
        form.set('file', file)
        if (coords.lat != null) form.set('latitude', coords.lat)
        if (coords.lng != null) form.set('longitude', coords.lng)
        await api.post(`/traveler/${token}/entries`, form, { headers: { 'Content-Type': 'multipart/form-data' } })
      }
      setStatus('Uploaded ✓')
      setText(''); setFile(null)
    } catch (e) {
      setStatus(e?.response?.data?.error || 'Upload failed')
    }
  }

  return (
    <div className='container'>
      <h2>Traveler Capture</h2>
      <p className='muted'>Token: <code>{token}</code></p>
      <div className='card'>
        <div className='row'>
          <label><input type='radio' checked={kind==='text'} onChange={()=>setKind('text')} /> Text</label>
          <label><input type='radio' checked={kind==='photo'} onChange={()=>setKind('photo')} /> Photo</label>
          <label><input type='radio' checked={kind==='audio'} onChange={()=>setKind('audio')} /> Audio</label>
        </div>

        {kind === 'text' && (
          <div className='row'>
            <input placeholder='Write something…' value={text} onChange={e=>setText(e.target.value)} />
          </div>
        )}

        {kind === 'photo' && (
          <div className='row'>
            <input type='file' accept='image/*' capture='environment' onChange={onPickFile} />
          </div>
        )}

        {kind === 'audio' && (
          <div className='row'>
            {!rec.recording && <button onClick={startRecording}>Start Recording</button>}
            {rec.recording && <button onClick={stopRecording} style={{ background: '#ef4444' }}>Stop</button>}
          </div>
        )}

        <div className='row'>
          <code>lat: {coords.lat?.toFixed ? coords.lat.toFixed(5) : '—'} lng: {coords.lng?.toFixed ? coords.lng.toFixed(5) : '—'}</code>
        </div>
        <div className='row'>
          <button onClick={submit}>Submit</button>
          {status && <span className='muted' style={{ marginLeft: 8 }}>{status}</span>}
        </div>
      </div>
    </div>
  )
}

