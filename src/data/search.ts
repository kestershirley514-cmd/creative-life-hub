import type { Item } from './types'

/** Lower-case and strip accents, so "cafe" finds "Café". */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Every word of the query must appear somewhere in title, notes, link or tags. Matches in titles rank first. */
export function searchItems(items: Item[], query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean).map((w) => w.replace(/^#/, ''))
  if (!words.length) return items
  const scored: { item: Item; score: number }[] = []
  for (const item of items) {
    const title = fold(item.title)
    const hay = [title, fold(item.notes ?? ''), fold(item.url ?? ''), ...(item.tags ?? []), ...(item.ingredients ?? []).map(fold), ...(item.method ?? []).map(fold), fold(item.location ?? '')].join(' \n ')
    if (!words.every((w) => hay.includes(w))) continue
    const score = words.reduce((n, w) => n + (title.includes(w) ? 2 : 0) + (item.tags?.includes(w) ? 1 : 0), 0)
    scored.push({ item, score })
  }
  return scored.sort((a, b) => b.score - a.score || b.item.updatedAt - a.item.updatedAt).map((s) => s.item)
}
