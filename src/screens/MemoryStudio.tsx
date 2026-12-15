import { locale, t } from '../i18n'
import { useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { PhotoGrid } from '../components/Photos'
import { useMedia } from '../components/Thumb'
import { Icon } from '../components/Icon'
import { todayKey } from '../data/db'
import type { Item } from '../data/types'

const isAlbum = (i: Item) => i.kind === 'album'
export const memoryDate = (i: Item) => i.date ?? todayKey(new Date(i.createdAt))
const imageIds = (i: Item) => i.mediaIds ?? []

function fmtDate(d: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day).toLocaleDateString(locale(), opts)
}

/** Creates a memory from chosen photos (date taken from the photos when possible) and opens it. */
function useNewMemory() {
  const { createItem, attachFiles, updateItem, openItem } = useStore()
  return async (files: File[], albumId?: string) => {
    const it = await createItem({ place: 'memory', kind: 'memory', title: t('New memory'), date: todayKey(), albumId })
    if (files.length) {
      const { dates } = await attachFiles(it.id, files)
      const fallback = files.map((f) => f.lastModified).filter(Boolean).sort()[0]
      const date = dates[0] ?? (fallback ? todayKey(new Date(fallback)) : undefined)
      if (date) await updateItem(it.id, { date })
    }
    openItem(it.id)
  }
}

function NewMemoryButtons({ albumId }: { albumId?: string }) {
  const newMemory = useNewMemory()
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="row-flex">
      <label className="btn primary">
        <Icon name="camera" size={18} /> {t("New memory with photos")}
        <input ref={input} type="file" accept="image/*" multiple className="sr-only"
          onChange={async (e) => { const f = [...(e.target.files ?? [])]; if (input.current) input.current.value = ''; if (f.length) await newMemory(f, albumId) }} />
      </label>
      <button className="btn-link" onClick={() => newMemory([], albumId)}>{t("or just write one")}</button>
    </div>
  )
}

export function MemoryCard({ item, showAlbum }: { item: Item; showAlbum?: boolean }) {
  const { openItem, items } = useStore()
  const album = showAlbum && item.albumId ? items.find((a) => a.id === item.albumId) : undefined
  return (
    <article className="memory card">
      <PhotoGrid ids={imageIds(item)} limit={3} title={item.title} />
      <button className="memory-text" onClick={() => openItem(item.id)}>
        <span className="row-title">{item.title}</span>
        <span className="row-meta">
          {fmtDate(memoryDate(item))}{item.location && ` · ${item.location}`}{album && ` · ${album.title}`}
        </span>
        {item.notes && <span className="excerpt">{item.notes}</span>}
        {item.tags?.length ? <span className="row-meta">{item.tags.map((tk) => '#' + tk).join(' ')}</span> : null}
      </button>
    </article>
  )
}

/** Memories grouped by month, newest first; shows a calm number at a time. */
export function Timeline({ memories, empty }: { memories: Item[]; empty: React.ReactNode }) {
  const [limit, setLimit] = useState(10)
  const sorted = useMemo(() => [...memories].sort((a, b) => memoryDate(b).localeCompare(memoryDate(a)) || b.createdAt - a.createdAt), [memories])
  if (!sorted.length) return <div className="empty">{empty}</div>
  const shown = sorted.slice(0, limit)
  const groups: { key: string; items: Item[] }[] = []
  for (const m of shown) {
    const key = memoryDate(m).slice(0, 7)
    const g = groups[groups.length - 1]
    if (g && g.key === key) g.items.push(m)
    else groups.push({ key, items: [m] })
  }
  return (
    <div className="timeline">
      {groups.map((g) => (
        <section key={g.key} aria-label={fmtDate(g.key + '-01', { month: 'long', year: 'numeric' })}>
          <h2 className="month">{fmtDate(g.key + '-01', { month: 'long', year: 'numeric' })}</h2>
          <div className="stack">{g.items.map((m) => <MemoryCard key={m.id} item={m} />)}</div>
        </section>
      ))}
      {sorted.length > limit && (
        <button className="btn ghost full" onClick={() => setLimit(limit + 10)}>{t("Show earlier memories")}</button>
      )}
    </div>
  )
}

function OnThisDay({ memories }: { memories: Item[] }) {
  const today = todayKey()
  const md = today.slice(5)
  const hits = memories.filter((m) => memoryDate(m).slice(5) === md && memoryDate(m) < today)
  if (!hits.length) return null
  const m = hits[0]
  const years = Number(today.slice(0, 4)) - Number(memoryDate(m).slice(0, 4))
  return (
    <section className="card on-this-day" aria-labelledby="otd-h">
      <h2 id="otd-h" className="label">{t("On this day ·")} {years === 1 ? t("1 year ago") : t("{years} years ago", { years })}</h2>
      <MemoryCard item={m} />
      {hits.length > 1 && <p className="muted small">{t("and")} {hits.length - 1} {t("more from this day")}</p>}
    </section>
  )
}

function AlbumCover({ album, memories }: { album: Item; memories: Item[] }) {
  const inAlbum = memories.filter((m) => m.albumId === album.id).sort((a, b) => memoryDate(b).localeCompare(memoryDate(a)))
  const cover = inAlbum.find((m) => m.mediaIds?.length)?.mediaIds?.[0]
  const m = useMedia(cover ?? '', true)
  return (
    <a className="album-card" href={`#/modules/memory/albums/${album.id}`}>
      <span className="album-cover">{cover && m ? <img src={m.url} alt="" /> : <span aria-hidden="true">📷</span>}</span>
      <span className="row-title">{album.title}</span>
      <span className="row-meta">{inAlbum.length === 1 ? t("1 memory") : t("{length} memories", { length: inAlbum.length })}</span>
    </a>
  )
}

const TAB_KEY = 'clh.memory-tab'

export function MemoryStudio() {
  const { items, createItem, settings } = useStore()
  const [tab, setTab] = useState<'timeline' | 'albums'>(() => (sessionStorage.getItem(TAB_KEY) as 'albums') ?? 'timeline')
  const [naming, setNaming] = useState(false)
  const [albumName, setAlbumName] = useState('')
  const all = items.filter((i) => i.place === 'memory' && i.status !== 'done')
  const memories = all.filter((i) => !isAlbum(i))
  const albums = all.filter(isAlbum).sort((a, b) => a.title.localeCompare(b.title))
  const pick = (tk: 'timeline' | 'albums') => { setTab(tk); sessionStorage.setItem(TAB_KEY, tk) }

  return (
    <div className="stack">
      <PageHeader title={t("📷 Memory Studio")} back="#/modules" art="memory" />
      <div className="segmented wide" role="tablist" aria-label={t("View")}>
        {(['timeline', 'albums'] as const).map((tk) => (
          <button key={tk} role="tab" aria-selected={tab === tk} className={tab === tk ? 'on' : ''} onClick={() => pick(tk)}>
            {tk === 'timeline' ? t("Timeline") : t("Albums{v1}", { v1: albums.length ? ` (${albums.length})` : '' })}
          </button>
        ))}
      </div>

      {tab === 'timeline' ? (
        <>
          <NewMemoryButtons />
          {!settings.quiet && !settings.focus && <OnThisDay memories={memories} />}
          <Timeline memories={memories} empty={
            <>
              <p>{t("No memories yet. Start with one photo you love — a story can come later.")}</p>
              <p className="small">{t("Everything stays private on this device.")}</p>
            </>
          } />
        </>
      ) : (
        <>
          {naming ? (
            <form className="inline-form" onSubmit={async (e) => {
              e.preventDefault()
              if (!albumName.trim()) return
              await createItem({ place: 'memory', kind: 'album', title: albumName.trim() })
              setAlbumName(''); setNaming(false)
            }}>
              <input autoFocus className="input" placeholder={t("Album name, e.g. Summer in Sicily")} aria-label={t("Album name")}
                value={albumName} onChange={(e) => setAlbumName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setNaming(false) }} />
              <button className="btn primary" type="submit" disabled={!albumName.trim()}>{t("Create")}</button>
            </form>
          ) : (
            <button className="btn primary" onClick={() => setNaming(true)}><Icon name="plus" size={18} /> {t("New album")}</button>
          )}
          {albums.length ? (
            <div className="album-grid">{albums.map((a) => <AlbumCover key={a.id} album={a} memories={memories} />)}</div>
          ) : (
            <div className="empty"><p>{t("No albums yet. Albums are optional — the timeline works fine without them.")}</p></div>
          )}
        </>
      )}
    </div>
  )
}

export function AlbumView({ id }: { id: string }) {
  const { items, openItem, updateItem, showToast } = useStore()
  const [addOpen, setAddOpen] = useState(false)
  const album = items.find((i) => i.id === id && isAlbum(i))
  if (!album) {
    return (
      <div className="stack">
        <PageHeader title={t("Album")} back="#/modules/memory" />
        <div className="empty"><p>{t("This album isn't here anymore. Its memories are still in your timeline.")}</p></div>
      </div>
    )
  }
  const memories = items.filter((i) => i.place === 'memory' && !isAlbum(i) && i.status !== 'done')
  const inAlbum = memories.filter((m) => m.albumId === album.id)
  const loose = memories.filter((m) => !m.albumId || !items.some((a) => a.id === m.albumId)).slice(0, 20)

  return (
    <div className="stack">
      <PageHeader title={album.title} back="#/modules/memory">
        <button className="btn-link" onClick={() => openItem(album.id)}>{t("Edit")}</button>
      </PageHeader>
      {album.notes && <p className="muted">{album.notes}</p>}
      <NewMemoryButtons albumId={album.id} />
      {loose.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={addOpen} onClick={() => setAddOpen(!addOpen)}>
            {t("Add memories you already have")} <span aria-hidden="true">{addOpen ? '▴' : '▾'}</span>
          </button>
          {addOpen && (
            <ul className="list">
              {loose.map((m) => (
                <li key={m.id} className="row">
                  <span className="row-main static"><span className="row-text"><span className="row-title">{m.title}</span><span className="row-meta">{fmtDate(memoryDate(m))}</span></span></span>
                  <button className="btn" onClick={async () => { await updateItem(m.id, { albumId: album.id }); showToast(t("Added to {title}", { title: album.title })) }}>{t("Add")}</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Timeline memories={inAlbum} empty={<p>{t("This album is empty. Add a new memory, or one you already have.")}</p>} />
    </div>
  )
}
