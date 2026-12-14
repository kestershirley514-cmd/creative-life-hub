import { t } from '../i18n'
import { forgetPending } from './journal'
import { db, todayKey } from './db'
import type { DayPlan, Item, Media, Settings } from './types'

export const BACKUP_APP = 'creative-life-hub'
export const BACKUP_VERSION = 1

interface MediaOut extends Omit<Media, 'blob'> { data: string } // base64

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  items: Item[]
  days: DayPlan[]
  settings: Settings | null
  media: MediaOut[]
}

export interface BackupPreview {
  file: BackupFile
  exportedAt: Date
  counts: { items: number; media: number; days: number; byPlace: Record<string, number> }
  newItems: number
  sameItems: number
  newerHere: number
  mediaBytes: number
}

const LAST_BACKUP_KEY = 'clh.last-backup'
export const lastBackupAt = () => {
  const v = localStorage.getItem(LAST_BACKUP_KEY)
  return v ? new Date(Number(v)) : null
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

function base64ToBlob(data: string, type: string) {
  const bin = atob(data)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type })
}

export async function buildBackup(): Promise<BackupFile> {
  const d = await db()
  const [items, days, settings, media] = await Promise.all([
    d.getAll('items'), d.getAll('days'), d.get('settings', 'main'), d.getAll('media'),
  ])
  const mediaOut: MediaOut[] = []
  for (const m of media) {
    const { blob, thumb: _thumb, ...rest } = m
    mediaOut.push({ ...rest, data: await blobToBase64(blob) })
  }
  return { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), items, days, settings: settings ?? null, media: mediaOut }
}

/** Builds a backup and hands it to the browser as a download. Returns the file name. */
export async function downloadBackup(prefix = 'life-hub-backup') {
  const data = await buildBackup()
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const name = `${prefix}-${todayKey()}.json`
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()))
  return { name, bytes: blob.size, items: data.items.length, media: data.media.length }
}

export class BackupError extends Error {}

function validate(raw: unknown): BackupFile {
  if (!raw || typeof raw !== 'object') throw new BackupError(t('This file is not a Life Hub backup.'))
  const f = raw as Partial<BackupFile>
  if (f.app !== BACKUP_APP) throw new BackupError(t('This file is not a Life Hub backup.'))
  if (typeof f.version !== 'number' || f.version > BACKUP_VERSION)
    throw new BackupError(t('This backup was made by a newer version of the app. Please update the app first.'))
  if (!Array.isArray(f.items) || !Array.isArray(f.media) || !Array.isArray(f.days))
    throw new BackupError(t('This backup looks damaged or incomplete. Nothing was changed.'))
  for (const i of f.items) {
    if (!i || typeof i.id !== 'string' || typeof i.title !== 'string' || typeof i.place !== 'string')
      throw new BackupError(t('This backup contains an item it cannot read. Nothing was changed.'))
  }
  for (const m of f.media) {
    if (!m || typeof m.id !== 'string' || typeof m.data !== 'string')
      throw new BackupError(t('This backup contains a photo it cannot read. Nothing was changed.'))
  }
  return f as BackupFile
}

/** Reads and checks a file. Changes nothing. */
export async function previewBackup(file: File): Promise<BackupPreview> {
  let parsed: unknown
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    throw new BackupError(t('This file could not be read. Is it a Life Hub backup (.json)?'))
  }
  const f = validate(parsed)
  const existing = new Map((await (await db()).getAll('items')).map((i) => [i.id, i]))
  let newItems = 0, sameItems = 0, newerHere = 0
  const byPlace: Record<string, number> = {}
  for (const i of f.items) {
    byPlace[i.place] = (byPlace[i.place] ?? 0) + 1
    const here = existing.get(i.id)
    if (!here) newItems++
    else {
      sameItems++
      if (here.updatedAt > i.updatedAt) newerHere++
    }
  }
  const mediaBytes = f.media.reduce((n, m) => n + Math.floor((m.data.length * 3) / 4), 0)
  return {
    file: f,
    exportedAt: new Date(f.exportedAt),
    counts: { items: f.items.length, media: f.media.length, days: f.days.length, byPlace },
    newItems, sameItems, newerHere, mediaBytes,
  }
}

/**
 * merge:   adds everything new; for items on both sides the most recently changed version wins.
 *          Nothing on this device is deleted.
 * replace: makes this device match the backup exactly. Callers must take a safety backup first.
 * Runs in one transaction: either everything is restored, or nothing changes.
 */
export async function restoreBackup(f: BackupFile, mode: 'merge' | 'replace') {
  const d = await db()
  // Any half-finished item save from before is superseded by the restore.
  forgetPending()
  const media = f.media.map(({ data, ...rest }) => ({ ...rest, blob: base64ToBlob(data, rest.type) }))
  const tx = d.transaction(['items', 'media', 'days', 'settings'], 'readwrite')
  const items = tx.objectStore('items'), mediaS = tx.objectStore('media'), days = tx.objectStore('days'), settings = tx.objectStore('settings')
  if (mode === 'replace') {
    await Promise.all([items.clear(), mediaS.clear(), days.clear()])
    for (const i of f.items) await items.put(i)
    for (const m of media) await mediaS.put(m)
    for (const p of f.days) await days.put(p)
    if (f.settings) await settings.put(f.settings, 'main')
  } else {
    for (const i of f.items) {
      const here = await items.get(i.id)
      if (!here || here.updatedAt <= i.updatedAt) await items.put(i)
    }
    for (const m of media) if (!(await mediaS.get(m.id))) await mediaS.put(m)
    for (const p of f.days) {
      const here = await days.get(p.date)
      if (!here) await days.put(p)
      else {
        // Fill only empty slots; never push out what's already planned here.
        const slots = [...here.slots]
        for (const id of p.slots) if (id && !slots.includes(id)) { const free = slots.indexOf(null); if (free !== -1) slots[free] = id }
        await days.put({ ...here, slots, meal: here.meal ?? p.meal })
      }
    }
    // Settings on this device are kept in merge mode.
  }
  await tx.done
}

export interface StorageStatus {
  supported: boolean
  usage?: number
  quota?: number
  persisted?: boolean
}

export async function storageStatus(): Promise<StorageStatus> {
  if (!navigator.storage?.estimate) return { supported: false }
  const [est, persisted] = await Promise.all([
    navigator.storage.estimate(),
    navigator.storage.persisted?.() ?? Promise.resolve(false),
  ])
  return { supported: true, usage: est.usage, quota: est.quota, persisted }
}

export async function requestPersistence() {
  if (!navigator.storage?.persist) return false
  return navigator.storage.persist()
}

export function formatBytes(n = 0) {
  if (n < 1024) return `${n} B`
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(1)} GB`
}
