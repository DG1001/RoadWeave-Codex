import React, { useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'

const markerIcon = L.divIcon({
  className: 'custom-marker',
  html: '<div style="background-color:#ff5722;width:18px;height:18px;border-radius:50%;border:2px solid #fff;"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9]
})

function ClickHandler({ setPos }) {
  useMapEvents({
    click(e) { setPos([e.latlng.lat, e.latlng.lng]) }
  })
  return null
}

export default function LocationPicker({ initialLocation = { lat: 0, lng: 0 }, onLocationSelect, onClose }) {
  const [pos, setPos] = useState([initialLocation.lat, initialLocation.lng])
  const center = useMemo(() => pos, [pos])

  return (
    <div className='modal'>
      <div className='modal-body'>
        <div className='modal-header'>
          <strong>Select location</strong>
          <button onClick={onClose}>×</button>
        </div>
        <div className='map-wrap'>
          <MapContainer center={center} zoom={4} style={{ height: 300 }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={pos} icon={markerIcon} />
            <ClickHandler setPos={setPos} />
          </MapContainer>
        </div>
        <div className='row'>
          <code>lat: {pos[0].toFixed(5)} lng: {pos[1].toFixed(5)}</code>
          <button onClick={() => onLocationSelect && onLocationSelect({ lat: pos[0], lng: pos[1] })}>Select</button>
        </div>
      </div>
    </div>
  )
}

