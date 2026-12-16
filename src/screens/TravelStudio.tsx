import { StudioArt } from '../components/StudioArt'
import { locale, t, tn } from '../i18n'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Attachments } from '../components/Attachments'
import { Thumb } from '../components/Thumb'
import { PhotoGrid } from '../components/Photos'
import { Icon } from '../components/Icon'
import { uid, todayKey } from '../data/db'
import { dayList, fmtDay, fmtRange, tripTiming } from '../data/dates'
import { go } from '../state/router'
import type { Expense, ExpenseCategory, Item, PhotoTask, PlanEntry, Step } from '../data/types'

const tripLast = (tk: Item) => tk.endDate ?? tk.date ?? ''

function TripCard({ trip }: { trip: Item }) {
  const timing = tripTiming(trip.date, trip.endDate)
  const packed = trip.packing?.filter((p) => p.done).length ?? 0
  return (
    <a className="trip-card" href={`#/modules/travel/trips/${trip.id}`}>
      <StudioArt id="travel" size={44} />
      <span className="grow">
        <span className="row-title">{trip.title}</span>
        <span className="row-meta">{[trip.location, fmtRange(trip.date, trip.endDate)].filter(Boolean).join(' · ')}</span>
        {timing && <span className="row-meta strong">{timing}{trip.packing?.length ? t(" · {packed} of {length} packed", { packed, length: trip.packing.length }) : ''}</span>}
      </span>
      <Icon name="chevron" size={18} />
    </a>
  )
}

export function TravelStudio() {
  const { items, createItem } = useStore()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [pastOpen, setPastOpen] = useState(false)
  const today = todayKey()
  const trips = items.filter((i) => i.place === 'travel' && i.kind === 'trip' && i.status !== 'done')
  const upcoming = trips.filter((tk) => tk.date && tripLast(tk) >= today).sort((a, b) => a.date!.localeCompare(b.date!))
  const someday = trips.filter((tk) => !tk.date).sort((a, b) => b.updatedAt - a.updatedAt)
  const past = trips.filter((tk) => tk.date && tripLast(tk) < today).sort((a, b) => b.date!.localeCompare(a.date!))
  const other = items.filter((i) => i.place === 'travel' && i.kind !== 'trip' && i.kind !== 'journal' && i.status === 'active')
  const { openItem } = useStore()

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const tk = await createItem({ place: 'travel', kind: 'trip', title: name.trim(), date: start || undefined, endDate: (start && end && end >= start) ? end : undefined, budget: { currency: 'EUR' } })
    setCreating(false); setName(''); setStart(''); setEnd('')
    go(`/modules/travel/trips/${tk.id}`)
  }

  return (
    <div className="stack">
      <PageHeader title={t("🧳 Travel Studio")} back="#/modules" art="travel" />
      {creating ? (
        <form className="card stack-sm" onSubmit={create}>
          <h2>{t("New trip")}</h2>
          <label className="field full-w"><span>{t("Where to?")}</span>
            <input autoFocus className="input" placeholder={t("e.g. Puglia with the family")} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="memory-meta full-w">
            <label className="field compact"><span>{t("From (optional)")}</span><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="field compact"><span>{t("To")}</span><input className="input" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} disabled={!start} /></label>
          </div>
          <p className="muted small">{t("No dates yet? That's fine — it becomes a “someday” trip.")}</p>
          <div className="actions">
            <button className="btn primary" type="submit" disabled={!name.trim()}>{t("Create trip")}</button>
            <button className="btn" type="button" onClick={() => setCreating(false)}>{t("Cancel")}</button>
          </div>
        </form>
      ) : (
        <button className="btn primary" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> {t("New trip")}</button>
      )}

      {trips.length === 0 && !creating && (
        <div className="empty"><p>{t("No trips yet. Plan a real one, or keep a dream trip for someday.")}</p></div>
      )}
      {upcoming.length > 0 && <Section title={t("Coming up")}>{upcoming.map((tk) => <TripCard key={tk.id} trip={tk} />)}</Section>}
      {someday.length > 0 && <Section title={t("Someday")}>{someday.map((tk) => <TripCard key={tk.id} trip={tk} />)}</Section>}
      {past.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={pastOpen} onClick={() => setPastOpen(!pastOpen)}>
            {t("Past trips (")}{past.length}) <span aria-hidden="true">{pastOpen ? '▴' : '▾'}</span>
          </button>
          {pastOpen && <div className="stack">{past.map((tk) => <TripCard key={tk.id} trip={tk} />)}</div>}
        </>
      )}
      {other.length > 0 && (
        <Section title={t("Saved travel ideas")}>
          <ul className="list">{other.map((i) => (
            <li key={i.id} className="row"><button className="row-main" onClick={() => openItem(i.id)}><span className="row-text"><span className="row-title">{i.title}</span></span></button></li>
          ))}</ul>
        </Section>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="stack-tight"><h2 className="label">{title}</h2>{children}</section>
}

type Tab = 'plan' | 'photos' | 'packing' | 'budget' | 'journal' | 'files'
const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', get label() { return t("Plan") } }, { id: 'photos', get label() { return t("Photo list") } }, { id: 'packing', get label() { return t("Packing") } }, { id: 'budget', get label() { return t("Budget") } },
  { id: 'journal', get label() { return t("Journal") } }, { id: 'files', get label() { return t("Files") } },
]

export function TripView({ id }: { id: string }) {
  const { items, openItem, deleteItem } = useStore()
  const trip = items.find((i) => i.id === id && i.kind === 'trip')
  const key = `clh.trip-tab.${id}`
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(key) as Tab) ?? 'plan')
  if (!trip) {
    return (
      <div className="stack">
        <PageHeader title={t("Trip")} back="#/modules/travel" />
        <div className="empty"><p>{t("This trip isn't here anymore.")}</p><a className="btn" href="#/modules/travel">{t("Back to Travel Studio")}</a></div>
      </div>
    )
  }
  const pick = (tk: Tab) => { setTab(tk); sessionStorage.setItem(key, tk) }
  const timing = tripTiming(trip.date, trip.endDate)
  return (
    <div className="stack">
      <PageHeader title={trip.title} back="#/modules/travel">
        <button className="btn-link" onClick={() => openItem(trip.id)}>{t("Edit")}</button>
      </PageHeader>
      <p className="muted trip-sub">
        {[trip.location, fmtRange(trip.date, trip.endDate)].filter(Boolean).join(' · ')}
        {timing && <><br /><strong className="ink">{timing}</strong></>}
      </p>
      <div className="tabs trip-tabs" role="tablist" aria-label={t("Trip sections")}>
        {TABS.map((tk) => (
          <button key={tk.id} role="tab" id={`tab-${tk.id}`} aria-selected={tab === tk.id} aria-controls="trip-panel" className={tab === tk.id ? 'on' : ''} onClick={() => pick(tk.id)}>{tk.label}</button>
        ))}
      </div>
      <div id="trip-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'plan' && <PlanTab trip={trip} />}
        {tab === 'photos' && <PhotoListTab trip={trip} />}
        {tab === 'packing' && <PackingTab trip={trip} />}
        {tab === 'budget' && <BudgetTab trip={trip} />}
        {tab === 'journal' && <JournalTab trip={trip} />}
        {tab === 'files' && (
          <div className="stack-sm">
            <p className="muted small">{t("Tickets, bookings, insurance — kept on this device, available offline.")}</p>
            <Attachments item={{ ...trip, mediaIds: (trip.mediaIds ?? []).filter((m) => !trip.photoList?.some((p) => p.mediaId === m)) }} showAdd />
          </div>
        )}
      </div>
      <button className="btn quiet-danger trip-delete" onClick={async () => { await deleteItem(trip.id); go('/modules/travel') }}>
        <Icon name="trash" size={18} /> {t("Delete trip (you can undo)")}
      </button>
    </div>
  )
}

/* ---------- Plan ---------- */
function PlanTab({ trip }: { trip: Item }) {
  const { updateItem } = useStore()
  const entries = trip.itinerary ?? []
  const days = trip.date ? dayList(trip.date, trip.endDate ?? trip.date) : []
  const [text, setText] = useState('')
  const [day, setDay] = useState('')
  const [time, setTime] = useState('')
  const save = (next: PlanEntry[]) => updateItem(trip.id, { itinerary: next })
  // Entries with a time are sorted by it; an entry without a time ("evening", "after the ferry") stays right after the one before it.
  const byDay = (d?: string) => {
    let last = '00:00'
    return entries.filter((e) => (e.day ?? '') === (d ?? ''))
      .map((e) => ({ e, k: (last = e.time ?? last) }))
      .sort((a, b) => a.k.localeCompare(b.k)).map((x) => x.e)
  }
  const ideas = entries.filter((e) => !e.day || !days.includes(e.day))

  const [open, setOpen] = useState<Set<string>>(new Set())
  const row = (e: PlanEntry) => {
    // "Title — details": the title stays visible, long details fold away until asked for.
    const cut = e.text.indexOf(' — ')
    const head = cut > 0 ? e.text.slice(0, cut) : e.text
    const detail = cut > 0 ? e.text.slice(cut + 3) : ''
    const long = detail.length > 70
    const isOpen = open.has(e.id)
    return (
      <li key={e.id} className="plan-row">
        <label>
          <input type="checkbox" checked={e.done} onChange={() => save(entries.map((x) => x.id === e.id ? { ...x, done: !x.done } : x))} />
          <span className={e.done ? 'struck' : ''}>
            <span className="plan-head">{e.time && <span className="time">{e.time}</span>}{head}</span>
            {detail && <span className={`plan-detail${long && !isOpen ? ' clamp' : ''}`}>{detail}</span>}
          </span>
        </label>
        <span className="plan-actions">
          {long && <button className="btn-link small" aria-expanded={isOpen} onClick={() => setOpen((o) => { const n = new Set(o); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })}>{isOpen ? t('Less') : t('More')}</button>}
          <button className="icon-btn small" aria-label={t("Remove {text}", { text: head })} onClick={() => save(entries.filter((x) => x.id !== e.id))}>×</button>
        </span>
      </li>
    )
  }

  return (
    <div className="stack">
      <form className="card stack-sm" onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        save([...entries, { id: uid(), text: text.trim(), day: day || undefined, time: (day && time) || undefined, done: false }])
        setText(''); setTime('')
      }}>
        <label className="field full-w"><span>{t("Add to the plan")}</span>
          <input className="input" placeholder={t("e.g. Trulli walk, or a place to see")} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="memory-meta full-w">
          <label className="field compact"><span>{t("Day")}</span>
            <select className="input" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">{t("No day yet")}</option>
              {days.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
            </select>
          </label>
          <label className="field compact"><span>{t("Time (optional)")}</span>
            <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={!day} />
          </label>
        </div>
        <button className="btn primary" type="submit" disabled={!text.trim()}>{t("Add")}</button>
      </form>

      {days.map((d, i) => {
        const list = byDay(d)
        return (
          <section key={d} className="day">
            <h3 className="day-h">{t("Day")} {i + 1} · {fmtDay(d)}</h3>
            {list.length ? <ul className="steps">{list.map(row)}</ul> : <p className="muted small">{t("Free day — nothing planned.")}</p>}
          </section>
        )
      })}
      <section className="day">
        <h3 className="day-h">{t("Ideas & places to see")}</h3>
        {ideas.length ? <ul className="steps">{ideas.map(row)}</ul> : <p className="muted small">{t("Collect ideas here without choosing a day.")}</p>}
      </section>
    </div>
  )
}

/* ---------- Packing ---------- */
const ESSENTIALS = ['Passport / ID', 'Tickets & bookings', 'Phone charger', 'Medication', 'Wallet & cards', 'Toiletries', 'Sunglasses', 'Comfortable shoes', 'Clothes for each day', 'Pyjamas', 'Adapter plug', 'Reusable water bottle']

function PackingTab({ trip }: { trip: Item }) {
  const { updateItem, showToast } = useStore()
  const list = trip.packing ?? []
  const [text, setText] = useState('')
  const save = (next: Step[]) => updateItem(trip.id, { packing: next })
  const packed = list.filter((p) => p.done).length
  const sorted = [...list.filter((p) => !p.done), ...list.filter((p) => p.done)]
  return (
    <div className="stack">
      {list.length > 0 && <p className="muted">{packed} {t("of")} {list.length} {t("packed")}{packed === list.length ? t(" — all set 🌿") : ''}</p>}
      <form className="inline-form" onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        save([...list, { id: uid(), text: text.trim(), done: false }]); setText('')
      }}>
        <input className="input" placeholder={t("Add something to pack")} aria-label={t("Add something to pack")} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>{t("Add")}</button>
      </form>
      {list.length === 0 ? (
        <div className="empty">
          <p>{t("Your packing list is empty.")}</p>
          <button className="btn" onClick={() => save(ESSENTIALS.map((tk) => ({ id: uid(), text: t(tk), done: false })))}>{t("Start with the essentials (")}{ESSENTIALS.length})</button>
        </div>
      ) : (
        <ul className="steps card">
          {sorted.map((p) => (
            <li key={p.id}>
              <label>
                <input type="checkbox" checked={p.done} onChange={() => save(list.map((x) => x.id === p.id ? { ...x, done: !x.done } : x))} />
                <span className={p.done ? 'struck' : ''}>{p.text}</span>
              </label>
              <button className="icon-btn small" aria-label={t("Remove {text}", { text: p.text })} onClick={() => save(list.filter((x) => x.id !== p.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      {packed > 0 && (
        <button className="btn-link muted" onClick={() => {
          const before = list
          save(list.map((x) => ({ ...x, done: false })))
          showToast(t("All unticked — ready to pack for the way home"), () => save(before))
        }}>{t("Untick all (for the way home)")}</button>
      )}
    </div>
  )
}

/* ---------- Budget ---------- */
const CATS: { id: ExpenseCategory; label: string; icon: string }[] = [
  { id: 'travel', get label() { return t("Getting there") }, icon: '🚆' }, { id: 'stay', get label() { return t("Stay") }, icon: '🛏️' },
  { id: 'food', get label() { return t("Food") }, icon: '🍝' }, { id: 'fun', get label() { return t("Fun") }, icon: '🎟️' }, { id: 'other', get label() { return t("Other") }, icon: '🧾' },
]
const CURRENCIES = ['EUR', 'GBP', 'USD', 'CHF', 'DKK', 'SEK', 'NOK', 'PLN', 'CZK', 'HUF', 'JPY', 'AUD', 'CAD']
/** Accepts "12,50", "12.50", "1.234,50" and "1,234.50". */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[^\d.,-]/g, '')
  if (!s) return null
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

function BudgetTab({ trip }: { trip: Item }) {
  const { updateItem } = useStore()
  const currency = trip.budget?.currency ?? 'EUR'
  const fmt = useMemo(() => new Intl.NumberFormat(locale(), { style: 'currency', currency }), [currency])
  const expenses = trip.expenses ?? []
  const spent = expenses.reduce((n, e) => n + e.amount, 0)
  const total = trip.budget?.total
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [cat, setCat] = useState<ExpenseCategory>('food')
  const [totalText, setTotalText] = useState(total != null ? String(total) : '')
  const amt = parseAmount(amount)
  const save = (next: Expense[]) => updateItem(trip.id, { expenses: next })

  return (
    <div className="stack">
      <div className="card stack-sm">
        <div className="memory-meta full-w">
          <label className="field compact"><span>{t("Budget (optional)")}</span>
            <input className="input" inputMode="decimal" placeholder="e.g. 1500" value={totalText}
              onChange={(e) => setTotalText(e.target.value)}
              onBlur={() => updateItem(trip.id, { budget: { currency, total: parseAmount(totalText) ?? undefined } })} />
          </label>
          <label className="field compact"><span>{t("Currency")}</span>
            <select className="input" value={currency} onChange={(e) => updateItem(trip.id, { budget: { ...trip.budget, currency: e.target.value } })}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <p className="budget-line">
          <strong>{fmt.format(spent)}</strong> {t("spent")}
          {total != null && total > 0 && (spent <= total
            ? <> {t("of")} {fmt.format(total)} · <span className="muted">{fmt.format(total - spent)} {t("left")}</span></>
            : <> {t("of")} {fmt.format(total)} · <span className="muted">{fmt.format(spent - total)} {t("over — that's okay, just so you know")}</span></>)}
        </p>
        {total != null && total > 0 && (
          <div className="meter" role="meter" aria-label={t("Budget used")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, (spent / total) * 100))}>
            <span style={{ width: `${Math.min(100, (spent / total) * 100)}%` }} />
          </div>
        )}
      </div>

      <form className="card stack-sm" onSubmit={(e) => {
        e.preventDefault()
        if (!label.trim() || amt == null) return
        save([...expenses, { id: uid(), label: label.trim(), amount: amt, category: cat }])
        setLabel(''); setAmount('')
      }}>
        <h3 className="label">{t("Add a cost")}</h3>
        <div className="memory-meta full-w">
          <label className="field compact"><span>{t("What")}</span><input className="input" placeholder={t("e.g. Train to Bari")} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
          <label className="field compact"><span>{t("Amount")}</span><input className="input" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!amount && amt == null} /></label>
        </div>
        <div className="chips" role="radiogroup" aria-label={t("Category")}>
          {CATS.map((c) => <button type="button" key={c.id} role="radio" aria-checked={cat === c.id} className={`chip${cat === c.id ? ' on' : ''}`} onClick={() => setCat(c.id)}>{c.icon} {c.label}</button>)}
        </div>
        {!!amount && amt == null && <p className="small soft-warn">{t("That amount looks unusual — try something like 12,50.")}</p>}
        <button className="btn primary" type="submit" disabled={!label.trim() || amt == null}>{t("Add cost")}</button>
      </form>

      {expenses.length > 0 && (
        <>
          <ul className="plain-list card">
            {CATS.map((c) => {
              const n = expenses.filter((e) => e.category === c.id).reduce((s, e) => s + e.amount, 0)
              return n > 0 ? <li key={c.id}><span>{c.icon} {c.label}</span><span>{fmt.format(n)}</span></li> : null
            })}
          </ul>
          <ul className="list">
            {[...expenses].reverse().map((e) => (
              <li key={e.id} className="row">
                <span className="row-main static"><span className="row-text"><span className="row-title">{e.label}</span><span className="row-meta">{CATS.find((c) => c.id === e.category)?.label}</span></span></span>
                <span className="amount">{fmt.format(e.amount)}</span>
                <button className="icon-btn small" aria-label={t("Remove {label}", { label: e.label })} onClick={() => save(expenses.filter((x) => x.id !== e.id))}>×</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/* ---------- Journal ---------- */
function JournalTab({ trip }: { trip: Item }) {
  const { items, createItem, openItem } = useStore()
  const entries = items.filter((i) => i.parentId === trip.id).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.createdAt - a.createdAt)
  const today = todayKey()
  const inTrip = trip.date && today >= trip.date && today <= (trip.endDate ?? trip.date)
  const newEntry = async () => {
    const it = await createItem({ place: 'travel', kind: 'journal', title: t('New entry'), parentId: trip.id, date: inTrip || !trip.date ? today : trip.date, location: trip.location })
    openItem(it.id)
  }
  return (
    <div className="stack">
      <button className="btn primary" onClick={newEntry}><Icon name="plus" size={18} /> {t("Write today's entry")}</button>
      {entries.length === 0 ? (
        <div className="empty"><p>{t("A line or two a day is plenty. Add photos if you like.")}</p></div>
      ) : entries.map((e) => (
        <article key={e.id} className="memory card">
          <PhotoGrid ids={e.mediaIds ?? []} limit={3} title={e.title} />
          <button className="memory-text" onClick={() => openItem(e.id)}>
            <span className="row-title">{e.title}</span>
            <span className="row-meta">{e.date ? fmtDay(e.date, { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</span>
            {e.notes && <span className="excerpt">{e.notes}</span>}
          </button>
        </article>
      ))}
    </div>
  )
}

/* ---------- Photo list: small photo assignments, ticked off with your own photo ---------- */

const PHOTO_IDEAS = () => [
  t('Something you only see here'), t('A door or window with character'), t('A close-up of food you never had before'),
  t('Golden hour light'), t('A detail: texture, pattern or shadow'), t('A reflection in water or glass'),
  t('A road that disappears into the landscape'), t('A quiet moment'), t('Something in your favourite colour'),
  t('A place from an unusual height: very low or very high'),
]

function PhotoListTab({ trip }: { trip: Item }) {
  const { updateItem, attachFiles, removeMedia } = useStore()
  const list = trip.photoList ?? []
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const target = useRef<string | null>(null)
  const save = (next: PhotoTask[]) => updateItem(trip.id, { photoList: next })
  const taken = list.filter((p) => p.done).length

  const addPhoto = async (file?: File) => {
    const id = target.current
    if (!file || !id) return
    setBusy(id)
    try {
      const { ids } = await attachFiles(trip.id, [file])
      // updateItem reads the freshest version, so the new photo stays attached.
      if (ids[0]) await save(list.map((p) => (p.id === id ? { ...p, mediaId: ids[0], done: true } : p)))
    } finally { setBusy(null); if (input.current) input.current.value = '' }
  }
  const removePhoto = async (p: PhotoTask) => {
    if (!p.mediaId) return
    await removeMedia(trip.id, p.mediaId) // its Undo brings the photo and the tick back
    await save(list.map((x) => (x.id === p.id ? { ...x, mediaId: undefined, done: false } : x)))
  }
  const addIdeas = () => {
    const have = new Set(list.map((p) => p.text))
    save([...list, ...PHOTO_IDEAS().filter((x) => !have.has(x)).map((x) => ({ id: uid(), text: x, done: false }))])
  }

  return (
    <div className="stack">
      <p className="muted small">{t('Photo moments to look forward to — not a must. Tick one off by adding your photo, or just tick it.')}</p>
      {list.length > 0 && <p className="small"><strong>{tn(taken, '{n} photo moment caught', '{n} photo moments caught')}</strong> {t('of {total}', { total: list.length })}</p>}
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => addPhoto(e.target.files?.[0])} />
      {list.length === 0 && (
        <div className="empty stack-sm">
          <p>{t('No photo moments yet. Add your own, or start with a few ideas.')}</p>
          <button className="btn" onClick={addIdeas}>{t('Add 10 ideas')}</button>
        </div>
      )}
      <ul className="photo-list">
        {list.map((p) => (
          <li key={p.id} className={`photo-task card${p.done ? ' done' : ''}`}>
            <label className="photo-task-head">
              <input type="checkbox" checked={p.done} onChange={() => save(list.map((x) => (x.id === p.id ? { ...x, done: !x.done } : x)))} />
              <span>
                <span className="plan-head">{p.text}</span>
                {p.hint && <span className="plan-detail">{p.hint}</span>}
              </span>
            </label>
            {p.mediaId ? (
              <div className="photo-task-photo">
                <Thumb mediaId={p.mediaId} large />
                <button className="btn-link small" onClick={() => removePhoto(p)}>{t('Remove photo')}</button>
              </div>
            ) : (
              <div className="row-actions">
                <button className="btn small-btn" disabled={busy === p.id} onClick={() => { target.current = p.id; input.current?.click() }}>
                  {busy === p.id ? t('Saving…') : t('Add photo')}
                </button>
                <button className="icon-btn small" aria-label={t('Remove {text}', { text: p.text })} onClick={() => save(list.filter((x) => x.id !== p.id))}>×</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form className="card stack-sm" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; save([...list, { id: uid(), text: text.trim(), done: false }]); setText('') }}>
        <label className="field full-w"><span>{t('Add a photo moment')}</span>
          <input className="input" placeholder={t('e.g. A toucan in the morning light')} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="row-actions">
          <button className="btn primary" type="submit" disabled={!text.trim()}>{t('Add')}</button>
          {list.length > 0 && <button type="button" className="btn-link" onClick={addIdeas}>{t('Add 10 ideas')}</button>}
        </div>
      </form>
    </div>
  )
}
