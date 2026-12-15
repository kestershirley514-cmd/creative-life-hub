import { t } from '../i18n'
import { useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { ItemList } from '../components/ItemRow'
import { Icon } from '../components/Icon'
import { searchItems } from '../data/search'
import type { Item } from '../data/types'

type Filter = 'all' | 'notes' | 'ideas' | 'links' | 'docs'
const FILTERS: { id: Filter; label: string; match: (i: Item) => boolean }[] = [
  { id: 'all', get label() { return t("All") }, match: () => true },
  { id: 'notes', get label() { return t("Notes") }, match: (i) => i.kind === 'note' || i.kind === 'thought' || i.kind === 'task' },
  { id: 'ideas', get label() { return t("Ideas") }, match: (i) => i.kind === 'idea' },
  { id: 'links', get label() { return t("Links") }, match: (i) => !!i.url },
  { id: 'docs', get label() { return t("Files") }, match: (i) => i.kind === 'document' || i.kind === 'photo' || !!i.mediaIds?.length },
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
    mine.forEach((i) => i.tags?.forEach((tk) => m.set(tk, (m.get(tk) ?? 0) + 1)))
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
    const it = await createItem({ place: 'brain', kind: 'note', title: t('New note') })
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
      <PageHeader title={t("🧠 My Second Brain")} back="#/modules" art="brain" />

      <div className="search">
        <label className="sr-only" htmlFor="brain-search">{t("Search")}</label>
        <input id="brain-search" type="search" className="input" placeholder={t("Search notes, ideas, links, #tags")}
          value={query} onChange={(e) => setQuery(e.target.value)} />
        {searching && (
          <label className="check-line small">
            <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} />
            {t("Also search the other studios and Inbox")}
          </label>
        )}
      </div>

      {!searching && (
        <div className="row-flex">
          <button className="btn primary" onClick={newNote}><Icon name="plus" size={18} /> {t("New note")}</button>
          <label className="btn">
            {t("📄 Add file")}
            <input ref={docInput} type="file" multiple className="sr-only" onChange={(e) => addDocs([...(e.target.files ?? [])])} />
          </label>
        </div>
      )}

      {mine.length > 0 && (
        <div>
          <div className="chips" role="radiogroup" aria-label={t("Show")}>
            {FILTERS.map((x) => (
              <button key={x.id} role="radio" aria-checked={filter === x.id} className={`chip${filter === x.id ? ' on' : ''}`} onClick={() => setFilter(x.id)}>{x.label}</button>
            ))}
          </div>
          {tag && (
            <p className="small filter-note">{t("Showing")} <strong>#{tag}</strong> <button className="btn-link" onClick={() => setTag(null)}>{t("Clear")}</button></p>
          )}
          {tagCounts.length > 0 && (
            <>
              <button className="disclosure" aria-expanded={tagsOpen} onClick={() => setTagsOpen(!tagsOpen)}>
                {t("Tags (")}{tagCounts.length}) <span aria-hidden="true">{tagsOpen ? '▴' : '▾'}</span>
              </button>
              {tagsOpen && (
                <div className="chips">
                  {tagCounts.map(([tk, n]) => (
                    <button key={tk} className={`chip${tag === tk ? ' on' : ''}`} aria-pressed={tag === tk} onClick={() => setTag(tag === tk ? null : tk)}>
                      #{tk}{!settings.quiet && <span className="muted"> {n}</span>}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {searching && <p className="muted small" aria-live="polite">{results.length === 1 ? t("1 result") : t("{length} results", { length: results.length })}</p>}

      <ItemList key={`${filter}-${tag}-${query}-${sort}`} items={active} showPlace={searching && everywhere} empty={
        searching ? <p>{t("Nothing found for “")}{query}{t("”. Try fewer or shorter words")}{!everywhere && t(", or search the other studios too")}.</p>
          : filtered ? <p>{t("Nothing here with this filter.")}</p>
          : <>
              <p>{t("Your second brain is empty — a calm place for notes, ideas, links and files.")}</p>
              <p className="small">{t("Tip: in quick capture, add")} <strong>{t("#tags")}</strong> {t("and paste links — they're sorted out for you.")}</p>
            </>
      } />

      {!searching && active.length > 1 && (
        <label className="check-line small muted">
          {t("Sort")}
          <select className="input mini" value={sort} onChange={(e) => setSort(e.target.value as 'recent' | 'az')}>
            <option value="recent">{t("Recently changed")}</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      )}

      {later.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showLater} onClick={() => setShowLater(!showLater)}>
            {t("Later (")}{later.length}) <span aria-hidden="true">{showLater ? '▴' : '▾'}</span>
          </button>
          {showLater && <ItemList items={later} empty={null} />}
        </>
      )}
      {done.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {searching ? t("Done / archived") : t("Done")} ({done.length}) <span aria-hidden="true">{showDone ? '▴' : '▾'}</span>
          </button>
          {showDone && <ItemList items={done} empty={null} showPlace={searching && everywhere} />}
        </>
      )}
    </div>
  )
}
