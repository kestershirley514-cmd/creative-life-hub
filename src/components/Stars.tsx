import type { EntType } from '../data/types'

export const ENT_TYPES: { id: EntType; label: string; one: string; icon: string; verb: string; now: string }[] = [
  { id: 'film', label: 'Films', one: 'Film', icon: '🎬', verb: 'watch', now: 'Watching' },
  { id: 'series', label: 'Series', one: 'Series', icon: '📺', verb: 'watch', now: 'Watching' },
  { id: 'book', label: 'Books', one: 'Book', icon: '📖', verb: 'read', now: 'Reading' },
  { id: 'podcast', label: 'Podcasts', one: 'Podcast', icon: '🎧', verb: 'listen to', now: 'Listening' },
  { id: 'game', label: 'Games', one: 'Game', icon: '🎲', verb: 'play', now: 'Playing' },
]
export const typeInfo = (t?: EntType) => ENT_TYPES.find((x) => x.id === t) ?? ENT_TYPES[0]

export function Stars({ value, onChange, label }: { value?: number; onChange: (v: number | undefined) => void; label: string }) {
  return (
    <span className="stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
          className={value && n <= value ? 'on' : ''} onClick={() => onChange(value === n ? undefined : n)}>{value && n <= value ? '★' : '☆'}</button>
      ))}
    </span>
  )
}

