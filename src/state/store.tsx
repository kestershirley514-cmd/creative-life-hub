import { t, tn } from '../i18n'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { db, todayKey, uid, yesterdayKey } from '../data/db'
import { notePending, clearPending, forgetPending, pendingItems } from '../data/journal'
import { DEFAULT_SETTINGS, type CaptureKind, type DayPlan, type Item, type Meal, type ItemStatus, type Media, type Place, type Settings } from '../data/types'
import { placeInfo } from '../data/modules'
import { prepareImage } from '../data/images'

export interface Toast { id: number; message: string; undo?: () => void | Promise<void> }

export interface CaptureInput {
  text: string
  kind: CaptureKind
  place: Place
  file?: File | null
}

interface Store {
  ready: boolean
  items: Item[]
  settings: Settings
  plan: DayPlan
  /** Every saved day (priorities, meals, check-ins, routines), by date. */
  days: Record<string, DayPlan>
  /** Change one day's record (check-in, routines, rest, skipped…). */
  updateDay: (date: string, patch: Partial<DayPlan>) => Promise<void>
  /** Planned dinners by date. */
  meals: Record<string, Meal>
  setMeal: (date: string, meal: Meal | null) => Promise<void>
  yesterdayLeftovers: string[]
  toast: Toast | null
  captureOpen: boolean
  captureDefaultPlace: Place
  /** Increases each time capture opens, so the form can reset its defaults. */
  captureSeq: number
  openItemId: string | null
  saveState: 'idle' | 'saving' | 'saved' | 'error'
  openCapture: (place?: Place) => void
  closeCapture: () => void
  capture: (input: CaptureInput) => Promise<Item>
  updateItem: (id: string, patch: Partial<Item>) => Promise<void>
  setStatus: (id: string, status: ItemStatus) => Promise<void>
  moveItem: (id: string, place: Place) => Promise<void>
  deleteItem: (id: string) => Promise<void>
  setSlot: (index: number, itemId: string | null) => Promise<void>
  addPriorityText: (index: number, text: string) => Promise<void>
  bringOverLeftovers: () => Promise<void>
  updateSettings: (patch: Partial<Settings>) => Promise<void>
  showToast: (message: string, undo?: Toast['undo']) => void
  dismissToast: () => void
  openItem: (id: string | null) => void
  getMedia: (id: string) => Promise<Media | undefined>
  reload: () => Promise<void>
  createItem: (partial: Pick<Item, 'place' | 'kind' | 'title'> & Partial<Item>) => Promise<Item>
  /** Returns the 'date taken' of any photos, oldest first. */
  attachFiles: (itemId: string, files: File[]) => Promise<{ dates: string[]; ids: string[] }>
  removeMedia: (itemId: string, mediaId: string) => Promise<void>
}

const Ctx = createContext<Store | null>(null)

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside provider')
  return s
}

/** "Pasta idea #recipe https://x.y" → title "Pasta idea", url, tags ["recipe"]. Save first, organise later. */
export function parseCapture(text: string) {
  const tags: string[] = []
  let rest = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_m, pre: string, tag: string) => {
    const tk = tag.toLowerCase()
    if (!tags.includes(tk)) tags.push(tk)
    return pre
  })
  const urlMatch = rest.match(/https?:\/\/\S+/i)
  const url = urlMatch?.[0]
  if (url) rest = rest.replace(url, ' ')
  return { title: rest.replace(/\s+/g, ' ').trim(), url, tags }
}

const emptyPlan = (date = todayKey()): DayPlan => ({ date, slots: [null, null, null] })

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [items, setItemsState] = useState<Item[]>([])
  // Always-current copy, so quick successive edits build on each other instead of overwriting.
  const itemsRef = useRef<Item[]>([])
  const setItems = useCallback((next: Item[] | ((prev: Item[]) => Item[])) => {
    itemsRef.current = typeof next === 'function' ? next(itemsRef.current) : next
    setItemsState(itemsRef.current)
  }, [])
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const [plan, setPlan] = useState<DayPlan>(emptyPlan())
  const [yesterday, setYesterday] = useState<DayPlan | null>(null)
  const [days, setDaysState] = useState<Record<string, DayPlan>>({})
  const daysRef = useRef(days)
  const putDay = useCallback((d: DayPlan) => { daysRef.current = { ...daysRef.current, [d.date]: d }; setDaysState(daysRef.current) }, [])
  const [meals, setMeals] = useState<Record<string, Meal>>({})
  const [toast, setToast] = useState<Toast | null>(null)
  const [captureOpen, setCaptureOpen] = useState(false)
  const [captureDefaultPlace, setCaptureDefaultPlace] = useState<Place>('inbox')
  const [captureSeq, setCaptureSeq] = useState(0)
  const [openItemId, setOpenItemId] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<Store['saveState']>('idle')
  const toastTimer = useRef<number | undefined>(undefined)
  const savedTimer = useRef<number | undefined>(undefined)

  const load = useCallback(async () => {
      const d = await db()
      // Finish any item save that a closing tab interrupted last time (newest version wins).
      const pending = pendingItems()
      if (pending.length) {
        try {
          const tx = d.transaction('items', 'readwrite')
          for (const p of pending) {
            const cur = await tx.store.get(p.id)
            if (!cur || cur.updatedAt < p.updatedAt) await tx.store.put(p)
          }
          await tx.done
          forgetPending()
        } catch (err) { console.warn('Could not finish an earlier save yet', err) }
      }
      const [all, s, today, yest] = await Promise.all([
        d.getAll('items'),
        d.get('settings', 'main'),
        d.get('days', todayKey()),
        d.get('days', yesterdayKey()),
      ])
      setItems(all.sort((a, b) => b.updatedAt - a.updatedAt))
      setSettings({ ...DEFAULT_SETTINGS, ...s })
      setPlan(today ?? emptyPlan())
      const allDays = await d.getAll('days')
      setMeals(Object.fromEntries(allDays.filter((x) => x.meal).map((x) => [x.date, x.meal!])))
      daysRef.current = Object.fromEntries(allDays.map((x) => [x.date, x])); setDaysState(daysRef.current)
      setYesterday(yest ?? null)
      setReady(true)
  }, [])

  // Load everything once.
  useEffect(() => { load() }, [load])

  const showToast = useCallback((message: string, undo?: Toast['undo']) => {
    window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), message, undo })
    // Long, calm timeout; no visible countdown.
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 8000 : 4500)
  }, [])

  /** Wraps every write so the UI can show a calm "Saved" state, and never loses data silently. */
  const persist = useCallback(async (fn: () => Promise<unknown>) => {
    setSaveState('saving')
    try {
      await fn()
      setSaveState('saved')
      // Once, after the first real save, ask the browser to keep data safe from automatic cleanup.
      if (!localStorage.getItem('clh.persist-asked')) {
        localStorage.setItem('clh.persist-asked', '1')
        navigator.storage?.persist?.().catch(() => {})
      }
      window.clearTimeout(savedTimer.current)
      savedTimer.current = window.setTimeout(() => setSaveState('idle'), 1800)
    } catch (err) {
      console.error(err)
      setSaveState('error')
      const quota = err instanceof DOMException && err.name === 'QuotaExceededError'
      showToast(quota
        ? t("Storage is full on this device. Nothing was deleted — try removing large photos or making a backup.")
        : t("That could not be saved. Your earlier data is untouched — please try again."))
      throw err
    }
  }, [showToast])

  const dismissToast = useCallback(() => setToast(null), [])

  const putItem = useCallback(async (item: Item) => {
    const before = itemsRef.current.find((i) => i.id === item.id)
    // Show the change at once; save right after.
    setItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)].sort((a, b) => b.updatedAt - a.updatedAt))
    notePending(item)
    try {
      await persist(async () => (await db()).put('items', item))
      clearPending(item)
    } catch (err) {
      forgetPending(item.id)
      // Not saved: put back exactly what was there before.
      setItems((prev) => {
        const rest = prev.filter((i) => i.id !== item.id)
        return before ? [before, ...rest].sort((a, b) => b.updatedAt - a.updatedAt) : rest
      })
      throw err
    }
  }, [persist, setItems])

  const removeItemRaw = useCallback(async (id: string) => {
    const d = await db()
    const media = await d.getAllFromIndex('media', 'byItem', id)
    await persist(async () => {
      const tx = d.transaction(['items', 'media'], 'readwrite')
      await tx.objectStore('items').delete(id)
      for (const m of media) await tx.objectStore('media').delete(m.id)
      await tx.done
    })
    setItems((prev) => prev.filter((i) => i.id !== id))
    return media
  }, [persist])

  const savePlan = useCallback(async (next: DayPlan) => {
    await persist(async () => (await db()).put('days', next))
    setPlan(next)
    putDay(next)
  }, [persist, putDay])

  const capture = useCallback(async ({ text, kind, place, file }: CaptureInput) => {
    const now = Date.now()
    const { title, url, tags } = parseCapture(text)
    const id = uid()
    const mediaIds: string[] = []
    const item: Item = {
      id,
      place,
      kind: url && kind !== 'task' ? 'link' : kind,
      title: title || url || (file ? t('Photo') : t('Untitled')),
      url,
      tags: tags.length ? tags : undefined,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    if (file) {
      const img = await prepareImage(file, settingsRef.current.keepOriginals)
      if (img.date) item.date = img.date
      const m: Media = { id: uid(), itemId: id, blob: img.blob, type: img.type, thumb: img.thumb, name: file.name, createdAt: now }
      // Item and photo are saved together: both or neither.
      await persist(async () => {
        const tx = (await db()).transaction(['items', 'media'], 'readwrite')
        await tx.objectStore('media').put(m)
        await tx.objectStore('items').put({ ...item, mediaIds: [m.id] })
        await tx.done
      })
      mediaIds.push(m.id)
      item.mediaIds = mediaIds
      setItems((prev) => [item, ...prev.filter((i) => i.id !== item.id)])
    } else {
      await putItem(item)
    }
    showToast(t("Saved to {name}", { name: placeInfo(place).name }), () => removeItemRaw(id).then(() => undefined))
    return item
  }, [persist, putItem, removeItemRaw])

  const createItem = useCallback(async (partial: Pick<Item, 'place' | 'kind' | 'title'> & Partial<Item>) => {
    const now = Date.now()
    const item: Item = { id: uid(), status: 'active', createdAt: now, updatedAt: now, ...partial }
    await putItem(item)
    return item
  }, [putItem])

  const attachFiles = useCallback(async (itemId: string, files: File[]) => {
    // Read from storage if the item was created a moment ago and state hasn't caught up yet.
    const cur = itemsRef.current.find((i) => i.id === itemId) ?? await (await db()).get('items', itemId)
    if (!cur || !files.length) return { dates: [] as string[], ids: [] as string[] }
    const now = Date.now()
    const dates: string[] = []
    const media: Media[] = []
    for (const f of files) {
      const img = await prepareImage(f, settingsRef.current.keepOriginals)
      if (img.date) dates.push(img.date)
      media.push({ id: uid(), itemId, blob: img.blob, type: img.type || 'application/octet-stream', thumb: img.thumb, name: f.name, createdAt: now })
    }
    const next: Item = { ...cur, mediaIds: [...(cur.mediaIds ?? []), ...media.map((m) => m.id)], updatedAt: now }
    await persist(async () => {
      const tx = (await db()).transaction(['items', 'media'], 'readwrite')
      for (const m of media) await tx.objectStore('media').put(m)
      await tx.objectStore('items').put(next)
      await tx.done
    })
    setItems((prev) => [next, ...prev.filter((i) => i.id !== itemId)])
    return { dates: dates.sort(), ids: media.map((m) => m.id) }
  }, [persist, setItems])

  const removeMedia = useCallback(async (itemId: string, mediaId: string) => {
    const cur = itemsRef.current.find((i) => i.id === itemId)
    if (!cur) return
    const d = await db()
    const m = await d.get('media', mediaId)
    const next: Item = { ...cur, mediaIds: (cur.mediaIds ?? []).filter((x) => x !== mediaId), updatedAt: Date.now() }
    await persist(async () => {
      const tx = d.transaction(['items', 'media'], 'readwrite')
      await tx.objectStore('media').delete(mediaId)
      await tx.objectStore('items').put(next)
      await tx.done
    })
    setItems((prev) => [next, ...prev.filter((i) => i.id !== itemId)])
    showToast(t("Attachment removed"), async () => {
      const tx = d.transaction(['items', 'media'], 'readwrite')
      if (m) await tx.objectStore('media').put(m)
      await tx.objectStore('items').put(cur)
      await tx.done
      setItems((prev) => [cur, ...prev.filter((i) => i.id !== itemId)])
    })
  }, [persist, showToast])

  const find = (id: string) => itemsRef.current.find((i) => i.id === id)

  const updateItem = useCallback(async (id: string, patch: Partial<Item>) => {
    const cur = find(id)
    if (!cur) return
    await putItem({ ...cur, ...patch, updatedAt: Date.now() })
  }, [putItem])

  const setStatus = useCallback(async (id: string, status: ItemStatus) => {
    const cur = find(id)
    if (!cur) return
    await putItem({ ...cur, status, updatedAt: Date.now() })
    const msg = status === 'done' ? t('Nice — marked done') : status === 'later' ? t('Moved to Later. It will wait for you.') : t('Back on your list')
    showToast(msg, () => putItem(cur))
  }, [putItem])

  const moveItem = useCallback(async (id: string, place: Place) => {
    const cur = find(id)
    if (!cur) return
    await putItem({ ...cur, place, updatedAt: Date.now() })
    showToast(t("Moved to {name}", { name: placeInfo(place).name }), () => putItem(cur))
  }, [putItem])

  const deleteItem = useCallback(async (id: string) => {
    const cur = find(id)
    if (!cur) return
    // Things that belong to it (e.g. a trip's journal) go with it — and come back with Undo.
    const children = itemsRef.current.filter((i) => i.parentId === id)
    const removed: { item: Item; media: Media[] }[] = []
    for (const it of [cur, ...children]) { forgetPending(it.id); removed.push({ item: it, media: await removeItemRaw(it.id) }) }
    if (openItemId === id || children.some((c) => c.id === openItemId)) setOpenItemId(null)
    const n = children.length
    const msg = !n ? t('Deleted') : cur.kind === 'trip' ? tn(n, 'Deleted with {n} journal entry', 'Deleted with {n} journal entries') : tn(n, 'Deleted with {n} saved idea', 'Deleted with {n} saved ideas')
    showToast(msg, async () => {
      const d = await db()
      for (const r of removed) {
        for (const m of r.media) await d.put('media', m)
        await putItem(r.item)
      }
    })
  }, [removeItemRaw, putItem, openItemId])

  const planRef = useRef(plan)
  planRef.current = plan

  const setSlot = useCallback(async (index: number, itemId: string | null) => {
    const cur = planRef.current.date === todayKey() ? planRef.current : emptyPlan()
    const slots = [...cur.slots]
    // An item can be in only one slot.
    if (itemId) for (let i = 0; i < slots.length; i++) if (slots[i] === itemId) slots[i] = null
    slots[index] = itemId
    await savePlan({ ...cur, slots })
  }, [savePlan])

  const addPriorityText = useCallback(async (index: number, text: string) => {
    const now = Date.now()
    const item: Item = { id: uid(), place: 'inbox', kind: 'task', title: text.trim(), status: 'active', createdAt: now, updatedAt: now }
    await putItem(item)
    await setSlot(index, item.id)
  }, [putItem, setSlot])

  const setMeal = useCallback(async (date: string, meal: Meal | null) => {
    const d = await db()
    const existing = date === todayKey() ? planRef.current : await d.get('days', date)
    const next: DayPlan = { ...(existing?.date === date ? existing : emptyPlan(date)), meal: meal ?? undefined }
    await persist(async () => d.put('days', next))
    if (date === todayKey()) setPlan(next)
    putDay(next)
    setMeals((prev) => {
      const copy = { ...prev }
      if (meal) copy[date] = meal
      else delete copy[date]
      return copy
    })
  }, [persist])

  const yesterdayLeftovers = useMemo(() => {
    if (!yesterday) return []
    const inToday = new Set(plan.slots)
    return yesterday.slots.filter((id): id is string => {
      if (!id || inToday.has(id)) return false
      const it = items.find((i) => i.id === id)
      return !!it && it.status === 'active'
    })
  }, [yesterday, plan, items])

  const bringOverLeftovers = useCallback(async () => {
    const slots = [...planRef.current.slots]
    for (const id of yesterdayLeftovers) {
      const free = slots.indexOf(null)
      if (free === -1) break
      slots[free] = id
    }
    await savePlan({ ...planRef.current, slots })
  }, [yesterdayLeftovers, savePlan])

  const updateSettings = useCallback(async (patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      persist(async () => (await db()).put('settings', next, 'main')).catch(() => {})
      return next
    })
  }, [persist])

  const updateDay = useCallback(async (date: string, patch: Partial<DayPlan>) => {
    const base = date === todayKey() && planRef.current.date === date ? planRef.current : daysRef.current[date] ?? emptyPlan(date)
    const next: DayPlan = { ...base, ...patch, date }
    if (date === todayKey()) { planRef.current = next; setPlan(next) }
    putDay(next)
    await persist(async () => (await db()).put('days', next))
  }, [persist, putDay])

  const openCapture = useCallback((place?: Place) => {
    setCaptureDefaultPlace(place ?? 'inbox')
    setCaptureSeq((n) => n + 1)
    setCaptureOpen(true)
  }, [])
  const closeCapture = useCallback(() => setCaptureOpen(false), [])
  const getMedia = useCallback(async (id: string) => (await db()).get('media', id), [])

  const value: Store = {
    ready, items, settings, plan, days, updateDay, meals, setMeal, yesterdayLeftovers, toast, captureOpen, captureDefaultPlace, captureSeq, openItemId, saveState,
    openCapture, closeCapture, capture, updateItem, setStatus, moveItem, deleteItem, setSlot, addPriorityText,
    bringOverLeftovers, updateSettings, showToast, dismissToast, openItem: setOpenItemId, getMedia, reload: load, createItem, attachFiles, removeMedia,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
