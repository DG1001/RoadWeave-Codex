import React from 'react'
import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import L from 'leaflet'

const icon = L.divIcon({
  className: 'custom-marker',
  html: '<div style="background-color:#22c55e;width:18px;height:18px;border-radius:50%;border:2px solid #fff"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9]
})

export default function MiniMapModal({ location, onClose }) {
  if (!location) return null
  const { lat, lng } = location
  return (
    <div className='modal'>
      <div className='modal-body'>
        <div className='modal-header'>
          <strong>Location</strong>
          <button onClick={onClose}>×</button>
        </div>
        <div className='map-wrap'>
          <MapContainer center={[lat, lng]} zoom={10} style={{ height: 300 }} scrollWheelZoom={false}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <Marker position={[lat, lng]} icon={icon} />
          </MapContainer>
        </div>
      </div>
    </div>
  )
}

