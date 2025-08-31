import React, { useEffect, useMemo, useState } from 'react'

function toDate(s) { return new Date(s + 'T00:00:00') }
function fmt(d) { return d.toISOString().slice(0,10) }

export default function CalendarView({ calendarData = {}, selectedDate, onDateSelect }) {
  const allDates = useMemo(() => Object.keys(calendarData).sort(), [calendarData])
  const initial = selectedDate || allDates[0] || new Date().toISOString().slice(0,10)
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = toDate(initial)
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })

  useEffect(() => {
    if (selectedDate) {
      const d = toDate(selectedDate)
      setMonthCursor(new Date(d.getFullYear(), d.getMonth(), 1))
    }
  }, [selectedDate])

  const monthLabel = monthCursor.toLocaleString(undefined, { month: 'long', year: 'numeric' })

  const weeks = useMemo(() => {
    const first = new Date(monthCursor.getFullYear(), monthCursor.getMonth(), 1)
    const last = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 0)
    const start = new Date(first)
    start.setDate(first.getDate() - ((first.getDay() + 6) % 7)) // Monday-start grid
    const days = []
    const cursor = new Date(start)
    while (cursor <= last || days.length % 7 !== 0) {
      days.push(new Date(cursor))
      cursor.setDate(cursor.getDate() + 1)
    }
    const rows = []
    for (let i = 0; i < days.length; i += 7) rows.push(days.slice(i, i+7))
    return rows
  }, [monthCursor])

  return (
    <div>
      <div className='row' style={{ justifyContent:'space-between', alignItems:'center' }}>
        <div className='row'>
          <button onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth()-1, 1))}>‹ Prev</button>
          <strong style={{ margin: '0 8px' }}>{monthLabel}</strong>
          <button onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth()+1, 1))}>Next ›</button>
        </div>
        <div className='row'>
          <button onClick={() => {
            const now = new Date()
            const today = new Date(now.getFullYear(), now.getMonth(), 1)
            setMonthCursor(today)
            const key = now.toISOString().slice(0,10)
            onDateSelect && onDateSelect(key)
          }}>Today</button>
          <button onClick={() => onDateSelect && onDateSelect(null)} style={{ background:'#374151' }}>Clear</button>
        </div>
      </div>
      <div className='cal-grid'>
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => <div key={d} className='cal-head'>{d}</div>)}
        {weeks.map((w, i) => (
          w.map((d) => {
            const key = fmt(d)
            const inMonth = d.getMonth() === monthCursor.getMonth()
            const count = calendarData[key] || 0
            const isSel = selectedDate === key
            return (
              <button
                key={key}
                className={`cal-cell ${inMonth ? '' : 'muted'} ${isSel ? 'active' : ''} ${count ? 'has-count' : ''}`}
                onClick={() => onDateSelect(isSel ? null : key)}
                title={count ? `${count} piece(s)` : ''}
              >
                <span className='cal-day'>{d.getDate()}</span>
                {count ? <span className='badge'>{count}</span> : null}
              </button>
            )
          })
        ))}
      </div>
    </div>
  )
}
