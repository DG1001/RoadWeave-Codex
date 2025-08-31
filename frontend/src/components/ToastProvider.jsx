import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'

const ToastCtx = createContext({ notify: () => {} })

export function useToast() {
  return useContext(ToastCtx)
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const remove = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const notify = useCallback((opts) => {
    const id = crypto.randomUUID()
    const toast = { id, type: opts.type || 'info', message: opts.message || String(opts) }
    setToasts((t) => [...t, toast])
    setTimeout(() => remove(id), opts.duration || 3000)
  }, [remove])

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className='toasts'>
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>{t.message}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

