import { useMemo, useState } from 'react'
import { useStore } from '../state/store'

export const normTag = (t: string) => t.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-')

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const { items } = useStore()
  const [text, setText] = useState('')
  const all = useMemo(() => {
    const s = new Set<string>()
    items.forEach((i) => i.tags?.forEach((t) => s.add(t)))
    return [...s].sort()
  }, [items])
  const q = normTag(text)
  const suggestions = q ? all.filter((t) => t.startsWith(q) && !tags.includes(t)).slice(0, 5) : []

  const add = (raw: string) => {
    const t = normTag(raw)
    if (t && !tags.includes(t)) onChange([...tags, t])
    setText('')
  }

  return (
    <div className="tag-editor">
      <ul className="tags">
        {tags.map((t) => (
          <li key={t} className="tag">
            #{t}
            <button aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))}>×</button>
          </li>
        ))}
        <li className="tag-input">
          <input className="input" value={text} placeholder={tags.length ? 'Add tag' : 'Add a tag, e.g. italy'} aria-label="Add tag"
            onChange={(e) => {
              const v = e.target.value
              if (/[,\s]$/.test(v) && v.trim()) add(v)
              else setText(v)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (text.trim()) add(text) }
              if (e.key === 'Backspace' && !text && tags.length) onChange(tags.slice(0, -1))
            }} />
        </li>
      </ul>
      {suggestions.length > 0 && (
        <div className="suggest" aria-label="Existing tags">
          {suggestions.map((s) => <button key={s} className="chip" onClick={() => add(s)}>#{s}</button>)}
        </div>
      )}
    </div>
  )
}
