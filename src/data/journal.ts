import type { Item } from './types'

/**
 * A tiny write-ahead note for item saves. IndexedDB writes are asynchronous; if the tab
 * closes or reloads within a few milliseconds of a change, the browser can drop the write.
 * Before each item write we note it synchronously in localStorage and clear the note once
 * IndexedDB confirms. On the next start any leftover note is written again (newest wins).
 * Items are small (no photos), so this stays well under localStorage limits.
 */
const KEY = 'clh.pending-writes'

function read(): Record<string, Item> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} }
}
function write(j: Record<string, Item>) {
  try {
    if (Object.keys(j).length) localStorage.setItem(KEY, JSON.stringify(j))
    else localStorage.removeItem(KEY)
  } catch { /* localStorage full or blocked: the IndexedDB write still happens */ }
}

export function notePending(item: Item) { const j = read(); j[item.id] = item; write(j) }

export function clearPending(item: Item) {
  const j = read()
  if (j[item.id] && j[item.id].updatedAt <= item.updatedAt) { delete j[item.id]; write(j) }
}

export function forgetPending(id?: string) {
  if (!id) { write({}); return }
  const j = read(); delete j[id]; write(j)
}

export function pendingItems(): Item[] { return Object.values(read()) }
