import React, { useEffect, useState } from 'react'
import api from '../lib/api.js'

export default function HealthCheck() {
  const [ok, setOk] = useState(null) // null=unknown, true=ok, false=down
  const [ms, setMs] = useState(null)

  const ping = async () => {
    const t0 = performance.now()
    try {
      const r = await api.get('/health', { timeout: 4000 })
      const t1 = performance.now()
      if (r.status === 200 && r.data?.status === 'ok') {
        setOk(true)
        setMs(Math.round(t1 - t0))
      } else {
        setOk(false)
        setMs(null)
      }
    } catch (_) {
      setOk(false)
      setMs(null)
    }
  }

  useEffect(() => {
    let timer
    ping()
    timer = setInterval(ping, 15000)
    return () => clearInterval(timer)
  }, [])

  const label = ok == null ? 'Checking…' : ok ? `API OK${ms!=null?` ${ms}ms`:''}` : 'API unreachable'
  const cls = ok == null ? 'info' : ok ? 'success' : 'error'

  return (
    <div className={`health ${cls}`} title="Backend health">
      {label}
    </div>
  )
}

