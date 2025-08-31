import React, { useEffect, useState } from 'react'
import api from '../lib/api.js'
import ReactionButton from './ReactionButton.jsx'

const REACTIONS = [
  { type: 'like', emoji: '👍', label: 'Like' },
  { type: 'applause', emoji: '👏', label: 'Applause' },
  { type: 'support', emoji: '💪', label: 'Support' },
  { type: 'love', emoji: '❤️', label: 'Love' },
  { type: 'insightful', emoji: '💡', label: 'Insightful' },
  { type: 'funny', emoji: '😂', label: 'Funny' }
]

export default function PostReactions({ token, contentId }) {
  const [counts, setCounts] = useState({})
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let mounted = true
    async function load() {
      const k = `reaction:${contentId}`
      const existing = localStorage.getItem(k)
      if (existing) setSelected(existing)
      try {
        const r = await api.get(`/public/${token}/reactions/${contentId}`)
        if (!mounted) return
        setCounts(r.data)
      } catch (_) {
        // ignore
      }
    }
    load()
    return () => { mounted = false }
  }, [token, contentId])

  const handleSelect = async (type) => {
    if (selected) return
    setSelected(type)
    setCounts(prev => ({ ...prev, [type]: (prev[type] || 0) + 1 }))
    localStorage.setItem(`reaction:${contentId}`, type)
    try {
      await api.post(`/public/${token}/reactions/${contentId}`, { reaction_type: type })
    } catch (_) {
      // rollback on error
      setCounts(prev => ({ ...prev, [type]: Math.max((prev[type] || 1) - 1, 0) }))
      setSelected(null)
      localStorage.removeItem(`reaction:${contentId}`)
    }
  }

  return (
    <div className='reactions'>
      {REACTIONS.map(r => (
        <ReactionButton
          key={r.type}
          type={r.type}
          emoji={r.emoji}
          label={r.label}
          count={counts[r.type] || 0}
          selected={selected === r.type}
          disabled={!!selected}
          onClick={() => handleSelect(r.type)}
        />
      ))}
    </div>
  )
}

