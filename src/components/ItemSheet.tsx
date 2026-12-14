import { t } from '../i18n'
import { useRef, useState } from 'react'
import { ENT_TYPES, Stars } from './Stars'
import { useStore } from '../state/store'
import { go } from '../state/router'
import { AI_PRESELECT } from '../ai/assistant'
import { MODULES, INBOX, placeInfo } from '../data/modules'
import { uid, todayKey } from '../data/db'
import type { EntState, EntType, Item, Place, Step } from '../data/types'
import { Sheet } from './Sheet'
import { useAutosave } from '../state/autosave'
import { Icon } from './Icon'
import { Attachments } from './Attachments'
import { TagEditor } from './TagEditor'
import { domain } from './ItemRow'
import { PhotoGrid } from './Photos'

export function ItemSheet() {
  const { openItemId, openItem, items } = useStore()
  const item = items.find((i) => i.id === openItemId)
  return (
    <Sheet open={!!item} onClose={() => openItem(null)} label={item ? item.title : t("Item")}>
      {item && <ItemEditor key={item.id} item={item} />}
    </Sheet>
  )
}

const NEW_TITLES = ['New note', 'New memory', 'New entry', 'New recipe']
const isNewTitle = (s: string) => NEW_TITLES.some((n) => n === s || t(n) === s)

function ItemEditor({ item }: { item: Item }) {
  const { updateItem, setStatus, moveItem, deleteItem, openItem, plan, setSlot, showToast, settings } = useStore()
  const [title, setTitle] = useState(item.title)
  const [notes, setNotes] = useState(item.notes ?? '')
  const [newStep, setNewStep] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [url, setUrl] = useState(item.url ?? '')
  const isBrain = item.place === 'brain'
  const isAlbum = item.kind === 'album'
  const isTrip = item.kind === 'trip'
  const isJournal = item.kind === 'journal'
  const isRoom = item.kind === 'room'
  const isMedia = item.kind === 'media'
  const isQuote = item.kind === 'quote'
  /** Memories and trip journal entries share the same editor: when, where, photos, story. */
  const isMemory = (item.place === 'memory' && !isAlbum) || isJournal
  /** Things to keep, not to finish: no Done/Later/Today buttons and no steps by default. */
  const isKeepsake = isMemory || isAlbum || isTrip || isRoom || isMedia || isQuote
  const [notesOpen, setNotesOpen] = useState(isBrain || isKeepsake || !!item.notes)
  const [stepsOpen, setStepsOpen] = useState(!isRoom && !isMedia && !isQuote && ((!isBrain && !isKeepsake) || item.kind === 'task' || !!item.steps?.length))
  const [tagsOpen, setTagsOpen] = useState(isBrain || !!item.tags?.length)
  const [location, setLocation] = useState(item.location ?? '')
  const [progress, setProgress] = useState(item.progress ?? '')
  const [platform, setPlatform] = useState(item.platform ?? '')
  const photoInput = useRef<HTMLInputElement>(null)
  const { items, attachFiles, removeMedia } = useStore()
  const albums = items.filter((i) => i.place === 'memory' && i.kind === 'album')

  // Autosave text after a short pause (and at once if the sheet closes).
  useAutosave([title, notes, url, location, progress, platform], () => {
    if (title === item.title && notes === (item.notes ?? '') && url === (item.url ?? '') && location === (item.location ?? '')
      && progress === (item.progress ?? '') && platform === (item.platform ?? '')) return
    updateItem(item.id, {
      title: title.trim() || t('Untitled'), notes: notes || undefined, url: url.trim() || undefined, location: location.trim() || undefined,
      progress: progress.trim() || undefined, platform: platform.trim() || undefined,
    })
  })

  const photoIds = item.mediaIds ?? []
  const steps = item.steps ?? []
  const saveSteps = (next: Step[]) => updateItem(item.id, { steps: next })
  const isToday = plan.date === todayKey() && plan.slots.includes(item.id)

  function addToToday() {
    if (isToday) { setSlot(plan.slots.indexOf(item.id), null); return }
    const free = plan.date === todayKey() ? plan.slots.indexOf(null) : 0
    if (free === -1) { showToast(t("Today already has 3. Finish or remove one first — that is plenty.")); return }
    setSlot(free, item.id)
    showToast(t("Added to today"))
  }

  return (
    <div className="editor">
      <div className="sheet-head">
        <span className="muted small">{placeInfo(item.place).icon} {placeInfo(item.place).name}</span>
        <button className="icon-btn" aria-label={t("Close")} onClick={() => openItem(null)}><Icon name="close" /></button>
      </div>

      <label className="sr-only" htmlFor="item-title">{t("Title")}</label>
      <input id="item-title" className="input title-input" value={title} onChange={(e) => setTitle(e.target.value)}
        data-autofocus={isNewTitle(item.title)} onFocus={(e) => { if (isNewTitle(e.target.value)) e.target.select() }} />

      {isTrip && (
        <div className="memory-meta">
          <label className="field compact">
            <span>{t("From")}</span>
            <input className="input" type="date" value={item.date ?? ''}
              onChange={(e) => {
                const date = e.target.value || undefined
                updateItem(item.id, { date, endDate: date && item.endDate && item.endDate >= date ? item.endDate : date ? item.endDate : undefined })
              }} />
          </label>
          <label className="field compact">
            <span>{t("To")}</span>
            <input className="input" type="date" value={item.endDate ?? ''} min={item.date} disabled={!item.date}
              onChange={(e) => updateItem(item.id, { endDate: e.target.value || undefined })} />
          </label>
          <label className="field compact">
            <span>{t("Destination")}</span>
            <input className="input" placeholder={t("Optional")} value={location} onChange={(e) => setLocation(e.target.value)} />
          </label>
        </div>
      )}

      {isMedia && (
        <div className="memory-meta">
          <label className="field compact">
            <span>{t("Type")}</span>
            <select className="input" value={item.entType ?? 'film'} onChange={(e) => updateItem(item.id, { entType: e.target.value as EntType })}>
              {ENT_TYPES.map((tk) => <option key={tk.id} value={tk.id}>{tk.icon} {tk.label}</option>)}
            </select>
          </label>
          <label className="field compact">
            <span>{t("Status")}</span>
            <select className="input" value={item.entState ?? 'want'}
              onChange={(e) => { const entState = e.target.value as EntState; updateItem(item.id, { entState, doneOn: entState === 'done' ? item.doneOn ?? todayKey() : undefined }) }}>
              <option value="want">{t("Want to")}</option><option value="now">{t("Right now")}</option><option value="done">{t("Finished")}</option>
            </select>
          </label>
          <label className="field compact">
            <span>{t("Where I left off")}</span>
            <input className="input" placeholder="e.g. S2 E4, p. 120" value={progress} onChange={(e) => setProgress(e.target.value)} />
          </label>
          <label className="field compact">
            <span>{t("Where to find it")}</span>
            <input className="input" placeholder={t("e.g. library, Netflix")} value={platform} onChange={(e) => setPlatform(e.target.value)} />
          </label>
          <div className="field compact">
            <span>{t("Rating")}</span>
            <Stars value={item.rating} label={t("Rating")} onChange={(rating) => updateItem(item.id, { rating })} />
          </div>
        </div>
      )}

      {isMemory && (
        <div className="memory-meta">
          <label className="field compact">
            <span>{t("When")}</span>
            <input className="input" type="date" value={item.date ?? ''} max="9999-12-31"
              onChange={(e) => updateItem(item.id, { date: e.target.value || undefined })} />
          </label>
          <label className="field compact">
            <span>{t("Where")}</span>
            <input className="input" placeholder={t("Optional")} value={location} onChange={(e) => setLocation(e.target.value)} />
          </label>
          {albums.length > 0 && item.place === 'memory' && (
            <label className="field compact">
              <span>{t("Album")}</span>
              <select className="input" value={item.albumId && albums.some((a) => a.id === item.albumId) ? item.albumId : ''}
                onChange={(e) => updateItem(item.id, { albumId: e.target.value || undefined })}>
                <option value="">{t("No album")}</option>
                {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {isMemory && (
        <div className="field">
          <PhotoGrid ids={photoIds} title={item.title} onRemove={(mid) => removeMedia(item.id, mid)} />
          <label className="btn small-btn">
            <Icon name="camera" size={18} /> {photoIds.length ? t("Add more photos") : t("Add photos")}
            <input ref={photoInput} type="file" accept="image/*" multiple className="sr-only"
              onChange={async (e) => {
                const files = [...(e.target.files ?? [])]
                if (photoInput.current) photoInput.current.value = ''
                const { dates } = await attachFiles(item.id, files)
                if (!item.mediaIds?.length && dates[0]) updateItem(item.id, { date: dates[0] })
              }} />
          </label>
        </div>
      )}

      {item.url && (
        <a className="link-out" href={item.url} target="_blank" rel="noopener noreferrer">
          🔗 {domain(item.url)} <span className="muted small">{t("— open link")}</span>
        </a>
      )}

      {!isMemory && !isRoom && !isTrip && !isQuote && <Attachments item={item} showAdd={isBrain} />}

      {notesOpen ? (
        <label className="field">
          <span>{isJournal ? t("Today") : isMemory ? t("Story") : isAlbum ? t("Description") : isQuote ? t("By") : isMedia ? t("Thoughts") : t("Notes")}</span>
          <textarea className="input notes" rows={isBrain || isMemory ? 8 : isQuote ? 1 : 4} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder={isJournal ? t("What did you see, eat, enjoy?") : isMemory ? t("What happened? Who was there? How did it feel?") : t("Write freely — it saves as you go")} />
        </label>
      ) : null}

      {tagsOpen && (
        <div className="field">
          <span>{t("Tags")}</span>
          <TagEditor tags={item.tags ?? []} onChange={(tags) => updateItem(item.id, { tags: tags.length ? tags : undefined })} />
        </div>
      )}

      {(!notesOpen || !tagsOpen || !stepsOpen) && (
        <div className="add-row">
          {!stepsOpen && <button className="btn-link" onClick={() => setStepsOpen(true)}>{t("+ Steps")}</button>}
          {!notesOpen && <button className="btn-link" onClick={() => setNotesOpen(true)}>{t("+ Notes")}</button>}
          {!tagsOpen && <button className="btn-link" onClick={() => setTagsOpen(true)}>{t("+ Tags")}</button>}
        </div>
      )}

      {stepsOpen && <section className="block">
        <h3 className="label">{t("Small steps")}</h3>
        {steps.length === 0 && <p className="muted small">{t("Break it into tiny steps — just the next one is enough.")}</p>}
        <ul className="steps">
          {steps.map((s) => (
            <li key={s.id}>
              <label>
                <input type="checkbox" checked={s.done}
                  onChange={() => saveSteps(steps.map((x) => x.id === s.id ? { ...x, done: !x.done } : x))} />
                <span className={s.done ? 'struck' : ''}>{s.text}</span>
              </label>
              <button className="icon-btn small" aria-label={t("Remove step {text}", { text: s.text })}
                onClick={() => saveSteps(steps.filter((x) => x.id !== s.id))}>×</button>
            </li>
          ))}
        </ul>
        <form className="inline-form" onSubmit={(e) => {
          e.preventDefault()
          if (!newStep.trim()) return
          saveSteps([...steps, { id: uid(), text: newStep.trim(), done: false }])
          setNewStep('')
        }}>
          <input className="input" placeholder={t("Add a step")} value={newStep} onChange={(e) => setNewStep(e.target.value)} aria-label={t("New step")} />
          <button className="btn" type="submit" disabled={!newStep.trim()}>{t("Add")}</button>
        </form>
      </section>}

      {!isKeepsake && <div className="actions">
        {item.status !== 'done'
          ? <button className="btn primary" onClick={() => setStatus(item.id, 'done')}><Icon name="check" size={18} /> {t("Done")}</button>
          : <button className="btn" onClick={() => setStatus(item.id, 'active')}>{t("Not done yet")}</button>}
        {item.status !== 'later'
          ? <button className="btn" onClick={() => setStatus(item.id, 'later')}><Icon name="later" size={18} /> {t("Later")}</button>
          : <button className="btn" onClick={() => setStatus(item.id, 'active')}>{t("Bring back")}</button>}
        {item.status !== 'done' && (
          <button className="btn" onClick={addToToday}>{isToday ? t("Remove from today") : t("Add to today")}</button>
        )}
      </div>}

      <button className="disclosure" aria-expanded={moreOpen} onClick={() => setMoreOpen(!moreOpen)}>
        {t("More options")} <span aria-hidden="true">{moreOpen ? '▴' : '▾'}</span>
      </button>
      {moreOpen && (
        <div className="block">
          <label className="field">
            <span>{t("Link")}</span>
            <input className="input" type="url" inputMode="url" placeholder={t("https://…")} value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          {!isBrain && !isKeepsake && <div className="field"><Attachments item={{ ...item, mediaIds: [] }} showAdd /></div>}
          {!isAlbum && !isTrip && !isJournal && !isRoom && <label className="field">
            <span>{t("Move to")}</span>
            <select className="input" value={item.place} onChange={(e) => moveItem(item.id, e.target.value as Place)}>
              <option value="inbox">{INBOX.icon} {t("Inbox")}</option>
              {MODULES.filter((m) => m.id !== 'ai').map((m) => <option key={m.id} value={m.id}>{m.icon} {m.name}</option>)}
            </select>
          </label>}
          {settings.aiEnabled && <button className="btn" onClick={() => { sessionStorage.setItem(AI_PRESELECT, item.id); openItem(null); go('/modules/ai') }}>{t("✨ Ask Personal AI about this")}</button>}
          <button className="btn quiet-danger" onClick={() => deleteItem(item.id)}><Icon name="trash" size={18} />
            {isAlbum ? t("Delete album (its memories stay)") : isTrip ? t("Delete trip and its journal (you can undo)") : isRoom ? t("Delete room and its saved ideas (you can undo)") : t("Delete (you can undo)")}</button>
        </div>
      )}
      <p className="hint">{t("Changes save automatically.")}</p>
    </div>
  )
}
