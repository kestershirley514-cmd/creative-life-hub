import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { DayPlan, Item, Media, Settings } from './types'

interface HubDB extends DBSchema {
  items: { key: string; value: Item; indexes: { byPlace: string; byUpdated: number } }
  media: { key: string; value: Media; indexes: { byItem: string } }
  days: { key: string; value: DayPlan }
  settings: { key: string; value: Settings }
}

let dbPromise: Promise<IDBPDatabase<HubDB>> | null = null

export function db() {
  dbPromise ??= openDB<HubDB>('creative-life-hub', 1, {
    upgrade(d) {
      const items = d.createObjectStore('items', { keyPath: 'id' })
      items.createIndex('byPlace', 'place')
      items.createIndex('byUpdated', 'updatedAt')
      const media = d.createObjectStore('media', { keyPath: 'id' })
      media.createIndex('byItem', 'itemId')
      d.createObjectStore('days', { keyPath: 'date' })
      d.createObjectStore('settings')
    },
  })
  return dbPromise
}

export const uid = () =>
  (crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)

export const todayKey = (d = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const yesterdayKey = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return todayKey(d)
}
