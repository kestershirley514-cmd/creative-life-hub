import type { ModuleId, Place } from './types'

export interface ModuleInfo {
  id: ModuleId
  name: string
  icon: string
  /** Muted accent, used only for small details. */
  hue: string
  blurb: string
}

export const MODULES: ModuleInfo[] = [
  { id: 'brain', name: 'My Second Brain', icon: '🧠', hue: 'var(--hue-lavender)', blurb: 'Notes, ideas, links and documents' },
  { id: 'memory', name: 'Memory Studio', icon: '📷', hue: 'var(--hue-rose)', blurb: 'Albums, photos and stories' },
  { id: 'travel', name: 'Travel Studio', icon: '🧳', hue: 'var(--hue-sky)', blurb: 'Trips, places, packing and journal' },
  { id: 'interior', name: 'Interior Studio', icon: '🛋️', hue: 'var(--hue-sand)', blurb: 'Rooms, moodboards and inspiration' },
  { id: 'recipe', name: 'Recipe Studio', icon: '🍝', hue: 'var(--hue-terracotta)', blurb: 'Recipes, meal plans and shopping' },
  { id: 'learning', name: 'Learning Studio', icon: '📚', hue: 'var(--hue-sage)', blurb: 'Goals, lessons and vocabulary' },
  { id: 'entertainment', name: 'Entertainment Studio', icon: '🎬', hue: 'var(--hue-plum)', blurb: 'Films, series and books' },
  { id: 'life', name: 'Life & Inspiration', icon: '🌱', hue: 'var(--hue-moss)', blurb: 'Bucket list, hobbies and projects' },
  { id: 'ai', name: 'Personal AI', icon: '✨', hue: 'var(--hue-slate)', blurb: 'Optional helper — off until you turn it on' },
]

export const INBOX = { id: 'inbox' as const, name: 'Inbox', icon: '📥', hue: 'var(--hue-slate)', blurb: 'Captured, not sorted yet' }

export function placeInfo(place: Place) {
  return place === 'inbox' ? INBOX : MODULES.find((m) => m.id === place) ?? INBOX
}
