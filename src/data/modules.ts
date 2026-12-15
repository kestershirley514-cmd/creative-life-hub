import { t } from '../i18n'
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
  { id: 'brain', get name() { return t("My Second Brain") }, icon: '🧠', hue: 'var(--hue-lavender)', get blurb() { return t("Notes, ideas, links and documents") } },
  { id: 'memory', get name() { return t("Memory Studio") }, icon: '📷', hue: 'var(--hue-rose)', get blurb() { return t("Albums, photos and stories") } },
  { id: 'travel', get name() { return t("Travel Studio") }, icon: '🧳', hue: 'var(--hue-sky)', get blurb() { return t("Trips, places, packing and journal") } },
  { id: 'interior', get name() { return t("Interior Studio") }, icon: '🛋️', hue: 'var(--hue-sand)', get blurb() { return t("Rooms, moodboards and inspiration") } },
  { id: 'recipe', get name() { return t("Recipe Studio") }, icon: '🍝', hue: 'var(--hue-terracotta)', get blurb() { return t("Recipes, meal plans and shopping") } },
  { id: 'learning', get name() { return t("Learning Studio") }, icon: '📚', hue: 'var(--hue-sage)', get blurb() { return t("Goals, lessons and vocabulary") } },
  { id: 'entertainment', get name() { return t("Entertainment Studio") }, icon: '🎬', hue: 'var(--hue-plum)', get blurb() { return t("Films, series and books") } },
  { id: 'rhythm', get name() { return t("My Rhythm") }, icon: '🌤️', hue: 'var(--hue-sage)', get blurb() { return t("Check-in, routines, habits and reflection") } },
  { id: 'life', get name() { return t("Life & Inspiration") }, icon: '🌱', hue: 'var(--hue-moss)', get blurb() { return t("Bucket list, hobbies and projects") } },
  { id: 'mindful', get name() { return t("Mindful Moments") }, icon: '🪷', hue: 'var(--hue-lavender)', get blurb() { return t("Breathing, meditation, rest and sleep") } },
  { id: 'ai', get name() { return t("Personal AI") }, icon: '✨', hue: 'var(--hue-slate)', get blurb() { return t("Optional helper — off until you turn it on") } },
]

export const INBOX = { id: 'inbox' as const, get name() { return t("Inbox") }, icon: '📥', hue: 'var(--hue-slate)', get blurb() { return t("Captured, not sorted yet") } }

export function placeInfo(place: Place) {
  return place === 'inbox' ? INBOX : MODULES.find((m) => m.id === place) ?? INBOX
}
