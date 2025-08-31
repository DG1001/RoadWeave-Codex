import React from 'react'

export default function ConfirmModal({ open, title = 'Confirm', message, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, onCancel }) {
  if (!open) return null
  return (
    <div className='modal'>
      <div className='modal-body'>
        <div className='modal-header'>
          <strong>{title}</strong>
          <button onClick={onCancel}>×</button>
        </div>
        <p style={{ marginTop: 8 }}>{message}</p>
        <div className='row' style={{ justifyContent: 'flex-end' }}>
          <button onClick={onCancel} style={{ background: '#374151' }}>{cancelText}</button>
          <button onClick={onConfirm} style={{ background: '#dc2626' }}>{confirmText}</button>
        </div>
      </div>
    </div>
  )
}

