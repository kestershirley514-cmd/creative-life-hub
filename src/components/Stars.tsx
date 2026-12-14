import { t } from '../i18n'
import type { EntType } from '../data/types'

export const ENT_TYPES: { id: EntType; label: string; one: string; icon: string; verb: string; now: string }[] = [
  { id: 'film', get label() { return t("Films") }, get one() { return t("Film") }, icon: '🎬', get verb() { return t("watch") }, get now() { return t("Watching") } },
  { id: 'series', get label() { return t("Series") }, get one() { return t("Series") }, icon: '📺', get verb() { return t("watch") }, get now() { return t("Watching") } },
  { id: 'book', get label() { return t("Books") }, get one() { return t("Book") }, icon: '📖', get verb() { return t("read") }, get now() { return t("Reading") } },
  { id: 'podcast', get label() { return t("Podcasts") }, get one() { return t("Podcast") }, icon: '🎧', get verb() { return t("listen to") }, get now() { return t("Listening") } },
  { id: 'game', get label() { return t("Games") }, get one() { return t("Game") }, icon: '🎲', get verb() { return t("play") }, get now() { return t("Playing") } },
]
export const typeInfo = (tk?: EntType) => ENT_TYPES.find((x) => x.id === tk) ?? ENT_TYPES[0]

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

