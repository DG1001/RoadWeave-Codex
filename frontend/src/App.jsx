import React, { useState } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import PublicBlogView from './components/PublicBlogView.jsx'
import TravelerCapture from './components/TravelerCapture.jsx'
import AdminApp from './admin/AdminApp.jsx'
import HealthCheck from './components/HealthCheck.jsx'

function Home() {
  const [token, setToken] = useState('')
  const navigate = useNavigate()
  return (
    <div className="container">
      <h1>RoadWeave</h1>
      <p>Enter a public token to view a trip:</p>
      <div className="row">
        <input
          placeholder="public token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        <button onClick={() => token && navigate(`/p/${token}`)}>Open</button>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <HealthCheck />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/p/:token" element={<PublicBlogView />} />
        <Route path="/t/:token" element={<TravelerCapture />} />
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<div className='container'><h2>Not found</h2></div>} />
      </Routes>
    </>
  )
}
