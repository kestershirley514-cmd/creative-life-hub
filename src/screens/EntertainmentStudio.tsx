import { t } from '../i18n'
import { useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { todayKey } from '../data/db'
import type { EntState, EntType, Item } from '../data/types'
import { ENT_TYPES, Stars, typeInfo } from '../components/Stars'

function EntRow({ item }: { item: Item }) {
  const { updateItem, openItem, showToast } = useStore()
  const tk = typeInfo(item.entType)
  const set = (entState: EntState) => {
    const before = { entState: item.entState, doneOn: item.doneOn }
    updateItem(item.id, { entState, doneOn: entState === 'done' ? todayKey() : undefined })
    showToast(entState === 'now' ? t('Enjoy! Moved to {state}', { state: tk.now.toLowerCase() }) : entState === 'done' ? t("Finished — rate it if you like") : t("Back on your list"),
      () => updateItem(item.id, before))
  }
  return (
    <li className="ent-row">
      <button className="row-main" onClick={() => openItem(item.id)}>
        <span className="ent-icon" aria-hidden="true">{tk.icon}</span>
        <span className="row-text">
          <span className="row-title">{item.title}</span>
          <span className="row-meta">{[item.platform, item.progress].filter(Boolean).join(' · ') || tk.one}</span>
        </span>
      </button>
      <span className="ent-actions">
        {item.entState === 'want' && <button className="btn small-btn" onClick={() => set('now')}>{t("Start")}</button>}
        {item.entState === 'now' && <button className="btn small-btn" onClick={() => set('done')}>{t("Finished")}</button>}
        {item.entState === 'done' && <Stars value={item.rating} label={t("Rate {title}", { title: item.title })} onChange={(rating) => updateItem(item.id, { rating })} />}
      </span>
    </li>
  )
}

export function EntertainmentStudio() {
  const { items, createItem, openItem, updateItem } = useStore()
  const [type, setType] = useState<EntType | 'all'>(() => (sessionStorage.getItem('clh.ent-type') as EntType) ?? 'all')
  const [title, setTitle] = useState('')
  const [newType, setNewType] = useState<EntType>('film')
  const [doneOpen, setDoneOpen] = useState(false)
  const [picked, setPicked] = useState<Item | null>(null)
  const all = items.filter((i) => i.place === 'entertainment' && i.kind === 'media' && i.status !== 'done')
  const shown = all.filter((i) => type === 'all' || i.entType === type)
  const now = shown.filter((i) => i.entState === 'now')
  const want = shown.filter((i) => i.entState === 'want').sort((a, b) => b.createdAt - a.createdAt)
  const done = shown.filter((i) => i.entState === 'done').sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? ''))
  const loose = items.filter((i) => i.place === 'entertainment' && i.kind !== 'media' && i.status === 'active')
  const pickType = (tk: EntType | 'all') => { setType(tk); sessionStorage.setItem('clh.ent-type', tk); if (tk !== 'all') setNewType(tk); setPicked(null) }

  return (
    <div className="stack">
      <PageHeader title={t("🎬 Entertainment Studio")} back="#/modules" art="entertainment" />
      <div className="chips" role="radiogroup" aria-label={t("Show")}>
        <button role="radio" aria-checked={type === 'all'} className={`chip${type === 'all' ? ' on' : ''}`} onClick={() => pickType('all')}>{t("All")}</button>
        {ENT_TYPES.map((tk) => <button key={tk.id} role="radio" aria-checked={type === tk.id} className={`chip${type === tk.id ? ' on' : ''}`} onClick={() => pickType(tk.id)}>{tk.icon} {tk.label}</button>)}
      </div>

      <form className="card stack-sm" onSubmit={async (e) => {
        e.preventDefault()
        if (!title.trim()) return
        await createItem({ place: 'entertainment', kind: 'media', title: title.trim(), entType: newType, entState: 'want' })
        setTitle('')
      }}>
        <label className="field full-w"><span>{t("Add to your list")}</span>
          <input className="input" placeholder={t("Title of a film, series, book…")} aria-label={t("Title")} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="chips" role="radiogroup" aria-label={t("Type")}>
          {ENT_TYPES.map((tk) => <button type="button" key={tk.id} role="radio" aria-checked={newType === tk.id} className={`chip${newType === tk.id ? ' on' : ''}`} onClick={() => setNewType(tk.id)}>{tk.icon} {tk.one}</button>)}
        </div>
        <button className="btn primary" type="submit" disabled={!title.trim()}>{t("Add")}</button>
      </form>

      {now.length > 0 && (
        <section className="stack-tight">
          <h2 className="label">{t("Right now")}</h2>
          <ul className="list">{now.map((i) => <EntRow key={i.id} item={i} />)}</ul>
        </section>
      )}

      <section className="stack-tight">
        <div className="section-head"><h2 className="label">{t("Want to")} {type === 'all' ? t("enjoy") : typeInfo(type).verb}</h2>
          {want.length > 1 && <button className="btn-link" onClick={() => setPicked(want[Math.floor(Math.random() * want.length)])}>{t("🎲 Pick one for me")}</button>}
        </div>
        {picked && want.some((w) => w.id === picked.id) && (
          <div className="soft-note-box picked" aria-live="polite">
            <span className="label">{t("How about…")}</span><br />
            <strong>{typeInfo(picked.entType).icon} {picked.title}</strong>
            <div className="row-flex">
              <button className="btn-link" onClick={() => openItem(picked.id)}>{t("Open")}</button>
              <button className="btn-link" onClick={() => setPicked(want[Math.floor(Math.random() * want.length)])}>{t("Another one")}</button>
            </div>
          </div>
        )}
        {want.length ? <ul className="list">{want.map((i) => <EntRow key={i.id} item={i} />)}</ul>
          : <div className="empty"><p>{t("Nothing on your list yet. Add something you've been meaning to")} {type === 'all' ? t("watch or read") : typeInfo(type).verb}.</p></div>}
      </section>

      {done.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={doneOpen} onClick={() => setDoneOpen(!doneOpen)}>{t("Finished (")}{done.length}) <span aria-hidden="true">{doneOpen ? '▴' : '▾'}</span></button>
          {doneOpen && <ul className="list">{done.map((i) => <EntRow key={i.id} item={i} />)}</ul>}
        </>
      )}

      {loose.length > 0 && (
        <section className="stack-tight">
          <h2 className="label">{t("Captured, not sorted")}</h2>
          <ul className="list">{loose.map((i) => (
            <li key={i.id} className="row">
              <button className="row-main" onClick={() => openItem(i.id)}><span className="row-text"><span className="row-title">{i.title}</span></span></button>
              <button className="btn small-btn" onClick={() => { updateItem(i.id, { kind: 'media', entType: type === 'all' ? 'film' : type, entState: 'want' }); openItem(i.id) }}>{t("Add to list")}</button>
            </li>
          ))}</ul>
        </section>
      )}
    </div>
  )
}
