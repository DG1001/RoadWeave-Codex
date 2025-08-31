import React from 'react'

export default function CalendarView({ calendarData = {}, selectedDate, onDateSelect }) {
  const dates = Object.entries(calendarData)
    .sort((a, b) => a[0].localeCompare(b[0]))

  if (dates.length === 0) return <p className='muted'>No calendar data.</p>

  return (
    <div className='calendar-list'>
      {dates.map(([d, count]) => (
        <button
          key={d}
          className={`date-pill ${selectedDate === d ? 'active' : ''}`}
          onClick={() => onDateSelect(selectedDate === d ? null : d)}
          title={`${count} piece(s)`}
        >
          {d} <span className='badge'>{count}</span>
        </button>
      ))}
    </div>
  )
}

