import React from 'react'

export default function ReactionButton({ type, emoji, label, count, selected, disabled, onClick }) {
  return (
    <button
      className={`reaction ${selected ? 'selected' : ''}`}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      title={label}
    >
      <span className='emoji'>{emoji}</span>
      <span className='label'>{label}</span>
      <span className='count'>{count}</span>
    </button>
  )
}

