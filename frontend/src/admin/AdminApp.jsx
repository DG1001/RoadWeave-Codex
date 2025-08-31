import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import AdminLogin from './AdminLogin.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import AdminEntries from './AdminEntries.jsx'
import { getAuthToken } from '../lib/api.js'

function RequireAuth({ children }) {
  const token = getAuthToken()
  if (!token) return <Navigate to="/admin/login" replace />
  return children
}

export default function AdminApp() {
  return (
    <Routes>
      <Route path="login" element={<AdminLogin />} />
      <Route path="" element={<RequireAuth><AdminDashboard /></RequireAuth>} />
      <Route path="trips/:tripId/entries" element={<RequireAuth><AdminEntries /></RequireAuth>} />
    </Routes>
  )
}
