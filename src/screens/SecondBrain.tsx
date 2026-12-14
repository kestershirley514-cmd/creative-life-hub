import { useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { ItemList } from '../components/ItemRow'
import { Icon } from '../components/Icon'
import { searchItems } from '../data/search'
import type { Item } from '../data/types'

type Filter = 'all' | 'notes' | 'ideas' | 'links' | 'docs'
const FILTERS: { id: Filter; label: string; match: (i: Item) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'notes', label: 'Notes', match: (i) => i.kind === 'note' || i.kind === 'thought' || i.kind === 'task' },
  { id: 'ideas', label: 'Ideas', match: (i) => i.kind === 'idea' },
  { id: 'links', label: 'Links', match: (i) => !!i.url },
  { id: 'docs', label: 'Files', match: (i) => i.kind === 'document' || i.kind === 'photo' || !!i.mediaIds?.length },
]

export function SecondBrain() {
  const { items, createItem, attachFiles, openItem, settings } = useStore()
  const [query, setQuery] = useState('')
  const [everywhere, setEverywhere] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [tag, setTag] = useState<string | null>(null)
  const [tagsOpen, setTagsOpen] = useState(false)
  const [sort, setSort] = useState<'recent' | 'az'>('recent')
  const [showLater, setShowLater] = useState(false)
  const [showDone, setShowDone] = useState(false)
  const docInput = useRef<HTMLInputElement>(null)

  const mine = useMemo(() => items.filter((i) => i.place === 'brain'), [items])
  const tagCounts = useMemo(() => {
    const m = new Map<string, number>()
    mine.forEach((i) => i.tags?.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)))
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [mine])

  const searching = query.trim().length > 0
  const pool = searching && everywhere ? items : mine
  const f = FILTERS.find((x) => x.id === filter)!
  let results = pool.filter((i) => f.match(i) && (!tag || i.tags?.includes(tag)))
  results = searchItems(results, query)
  if (!searching && sort === 'az') results = [...results].sort((a, b) => a.title.localeCompare(b.title))
  const active = searching ? results.filter((i) => i.status !== 'done') : results.filter((i) => i.status === 'active')
  const later = searching ? [] : results.filter((i) => i.status === 'later')
  const done = searching ? results.filter((i) => i.status === 'done') : results.filter((i) => i.status === 'done')

  async function newNote() {
    const it = await createItem({ place: 'brain', kind: 'note', title: 'New note' })
    openItem(it.id)
  }
  async function addDocs(files: File[]) {
    for (const file of files) {
      const it = await createItem({ place: 'brain', kind: 'document', title: file.name.replace(/\.[^.]+$/, '') })
      await attachFiles(it.id, [file])
    }
    if (docInput.current) docInput.current.value = ''
  }

  const filtered = filter !== 'all' || !!tag

  return (
    <div className="stack">
      <PageHeader title="🧠 My Second Brain" back="#/modules" />

      <div className="search">
        <label className="sr-only" htmlFor="brain-search">Search</label>
        <input id="brain-search" type="search" className="input" placeholder="Search notes, ideas, links, #tags"
          value={query} onChange={(e) => setQuery(e.target.value)} />
        {searching && (
          <label className="check-line small">
            <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} />
            Also search the other studios and Inbox
          </label>
        )}
      </div>

      {!searching && (
        <div className="row-flex">
          <button className="btn primary" onClick={newNote}><Icon name="plus" size={18} /> New note</button>
          <label className="btn">
            📄 Add file
            <input ref={docInput} type="file" multiple className="sr-only" onChange={(e) => addDocs([...(e.target.files ?? [])])} />
          </label>
        </div>
      )}

      {mine.length > 0 && (
        <div>
          <div className="chips" role="radiogroup" aria-label="Show">
            {FILTERS.map((x) => (
              <button key={x.id} role="radio" aria-checked={filter === x.id} className={`chip${filter === x.id ? ' on' : ''}`} onClick={() => setFilter(x.id)}>{x.label}</button>
            ))}
          </div>
          {tag && (
            <p className="small filter-note">Showing <strong>#{tag}</strong> <button className="btn-link" onClick={() => setTag(null)}>Clear</button></p>
          )}
          {tagCounts.length > 0 && (
            <>
              <button className="disclosure" aria-expanded={tagsOpen} onClick={() => setTagsOpen(!tagsOpen)}>
                Tags ({tagCounts.length}) <span aria-hidden="true">{tagsOpen ? '▴' : '▾'}</span>
              </button>
              {tagsOpen && (
                <div className="chips">
                  {tagCounts.map(([t, n]) => (
                    <button key={t} className={`chip${tag === t ? ' on' : ''}`} aria-pressed={tag === t} onClick={() => setTag(tag === t ? null : t)}>
                      #{t}{!settings.quiet && <span className="muted"> {n}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {searching && <p className="muted small" aria-live="polite">{results.length === 1 ? '1 result' : `${results.length} results`}</p>}

      <ItemList key={`${filter}-${tag}-${query}-${sort}`} items={active} showPlace={searching && everywhere} empty={
        searching ? <p>Nothing found for “{query}”. Try fewer or shorter words{!everywhere && ', or search the other studios too'}.</p>
          : filtered ? <p>Nothing here with this filter.</p>
          : <>
              <p>Your second brain is empty — a calm place for notes, ideas, links and files.</p>
              <p className="small">Tip: in quick capture, add <strong>#tags</strong> and paste links — they're sorted out for you.</p>
            </>
      } />

      {!searching && active.length > 1 && (
        <label className="check-line small muted">
          Sort
          <select className="input mini" value={sort} onChange={(e) => setSort(e.target.value as 'recent' | 'az')}>
            <option value="recent">Recently changed</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      )}

      {later.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showLater} onClick={() => setShowLater(!showLater)}>
            Later ({later.length}) <span aria-hidden="true">{showLater ? '▴' : '▾'}</span>
          </button>
          {showLater && <ItemList items={later} empty={null} />}
        </>
      )}
      {done.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {searching ? 'Done / archived' : 'Done'} ({done.length}) <span aria-hidden="true">{showDone ? '▴' : '▾'}</span>
          </button>
          {showDone && <ItemList items={done} empty={null} showPlace={searching && everywhere} />}
        </>
      )}
    </div>
  )
}
