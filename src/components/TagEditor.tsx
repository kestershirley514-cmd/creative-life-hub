import { t } from '../i18n'
import { useMemo, useState } from 'react'
import { useStore } from '../state/store'

export const normTag = (tk: string) => tk.trim().replace(/^#+/, '').toLowerCase().replace(/\s+/g, '-')

export function TagEditor({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const { items } = useStore()
  const [text, setText] = useState('')
  const all = useMemo(() => {
    const s = new Set<string>()
    items.forEach((i) => i.tags?.forEach((tk) => s.add(tk)))
    return [...s].sort()
  }, [items])
  const q = normTag(text)
  const suggestions = q ? all.filter((tk) => tk.startsWith(q) && !tags.includes(tk)).slice(0, 5) : []

  const add = (raw: string) => {
    const tk = normTag(raw)
    if (tk && !tags.includes(tk)) onChange([...tags, tk])
    setText('')
  }

  return (
    <div className="tag-editor">
      <ul className="tags">
        {tags.map((tk) => (
          <li key={tk} className="tag">
            #{tk}
            <button aria-label={t('Remove tag {tag}', { tag: tk })} onClick={() => onChange(tags.filter((x) => x !== tk))}>×</button>
          </li>
        ))}
        <li className="tag-input">
          <input className="input" value={text} placeholder={tags.length ? t("Add tag") : t("Add a tag, e.g. italy")} aria-label={t("Add tag")}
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
        <div className="suggest" aria-label={t("Existing tags")}>
          {suggestions.map((s) => <button key={s} className="chip" onClick={() => add(s)}>#{s}</button>)}
        </div>
      )}
    </div>
  )
}
