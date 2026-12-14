import { useMemo, useState, type ReactNode } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Attachments } from '../components/Attachments'
import { PhotoGrid } from '../components/Photos'
import { Icon } from '../components/Icon'
import { uid, todayKey } from '../data/db'
import { dayList, fmtDay, fmtRange, tripTiming } from '../data/dates'
import { go } from '../state/router'
import type { Expense, ExpenseCategory, Item, PlanEntry, Step } from '../data/types'

const tripLast = (t: Item) => t.endDate ?? t.date ?? ''

function TripCard({ trip }: { trip: Item }) {
  const timing = tripTiming(trip.date, trip.endDate)
  const packed = trip.packing?.filter((p) => p.done).length ?? 0
  return (
    <a className="trip-card" href={`#/modules/travel/trips/${trip.id}`}>
      <span className="trip-icon" aria-hidden="true">🧳</span>
      <span className="grow">
        <span className="row-title">{trip.title}</span>
        <span className="row-meta">{[trip.location, fmtRange(trip.date, trip.endDate)].filter(Boolean).join(' · ')}</span>
        {timing && <span className="row-meta strong">{timing}{trip.packing?.length ? ` · ${packed} of ${trip.packing.length} packed` : ''}</span>}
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
  const upcoming = trips.filter((t) => t.date && tripLast(t) >= today).sort((a, b) => a.date!.localeCompare(b.date!))
  const someday = trips.filter((t) => !t.date).sort((a, b) => b.updatedAt - a.updatedAt)
  const past = trips.filter((t) => t.date && tripLast(t) < today).sort((a, b) => b.date!.localeCompare(a.date!))
  const other = items.filter((i) => i.place === 'travel' && i.kind !== 'trip' && i.kind !== 'journal' && i.status === 'active')
  const { openItem } = useStore()

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const t = await createItem({ place: 'travel', kind: 'trip', title: name.trim(), date: start || undefined, endDate: (start && end && end >= start) ? end : undefined, budget: { currency: 'EUR' } })
    setCreating(false); setName(''); setStart(''); setEnd('')
    go(`/modules/travel/trips/${t.id}`)
  }

  return (
    <div className="stack">
      <PageHeader title="🧳 Travel Studio" back="#/modules" />
      {creating ? (
        <form className="card stack-sm" onSubmit={create}>
          <h2>New trip</h2>
          <label className="field full-w"><span>Where to?</span>
            <input autoFocus className="input" placeholder="e.g. Puglia with the family" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div className="memory-meta full-w">
            <label className="field compact"><span>From (optional)</span><input className="input" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
            <label className="field compact"><span>To</span><input className="input" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} disabled={!start} /></label>
          </div>
          <p className="muted small">No dates yet? That's fine — it becomes a “someday” trip.</p>
          <div className="actions">
            <button className="btn primary" type="submit" disabled={!name.trim()}>Create trip</button>
            <button className="btn" type="button" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <button className="btn primary" onClick={() => setCreating(true)}><Icon name="plus" size={18} /> New trip</button>
      )}

      {trips.length === 0 && !creating && (
        <div className="empty"><p>No trips yet. Plan a real one, or keep a dream trip for someday.</p></div>
      )}
      {upcoming.length > 0 && <Section title="Coming up">{upcoming.map((t) => <TripCard key={t.id} trip={t} />)}</Section>}
      {someday.length > 0 && <Section title="Someday">{someday.map((t) => <TripCard key={t.id} trip={t} />)}</Section>}
      {past.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={pastOpen} onClick={() => setPastOpen(!pastOpen)}>
            Past trips ({past.length}) <span aria-hidden="true">{pastOpen ? '▴' : '▾'}</span>
          </button>
          {pastOpen && <div className="stack">{past.map((t) => <TripCard key={t.id} trip={t} />)}</div>}
        </>
      )}
      {other.length > 0 && (
        <Section title="Saved travel ideas">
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

type Tab = 'plan' | 'packing' | 'budget' | 'journal' | 'files'
const TABS: { id: Tab; label: string }[] = [
  { id: 'plan', label: 'Plan' }, { id: 'packing', label: 'Packing' }, { id: 'budget', label: 'Budget' },
  { id: 'journal', label: 'Journal' }, { id: 'files', label: 'Files' },
]

export function TripView({ id }: { id: string }) {
  const { items, openItem } = useStore()
  const trip = items.find((i) => i.id === id && i.kind === 'trip')
  const key = `clh.trip-tab.${id}`
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(key) as Tab) ?? 'plan')
  if (!trip) {
    return (
      <div className="stack">
        <PageHeader title="Trip" back="#/modules/travel" />
        <div className="empty"><p>This trip isn't here anymore.</p><a className="btn" href="#/modules/travel">Back to Travel Studio</a></div>
      </div>
    )
  }
  const pick = (t: Tab) => { setTab(t); sessionStorage.setItem(key, t) }
  const timing = tripTiming(trip.date, trip.endDate)
  return (
    <div className="stack">
      <PageHeader title={trip.title} back="#/modules/travel">
        <button className="btn-link" onClick={() => openItem(trip.id)}>Edit</button>
      </PageHeader>
      <p className="muted trip-sub">
        {[trip.location, fmtRange(trip.date, trip.endDate)].filter(Boolean).join(' · ')}
        {timing && <><br /><strong className="ink">{timing}</strong></>}
      </p>
      <div className="tabs" role="tablist" aria-label="Trip sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="trip-panel" className={tab === t.id ? 'on' : ''} onClick={() => pick(t.id)}>{t.label}</button>
        ))}
      </div>
      <div id="trip-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'plan' && <PlanTab trip={trip} />}
        {tab === 'packing' && <PackingTab trip={trip} />}
        {tab === 'budget' && <BudgetTab trip={trip} />}
        {tab === 'journal' && <JournalTab trip={trip} />}
        {tab === 'files' && (
          <div className="stack-sm">
            <p className="muted small">Tickets, bookings, insurance — kept on this device, available offline.</p>
            <Attachments item={trip} showAdd />
          </div>
        )}
      </div>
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
  const byDay = (d?: string) => entries.filter((e) => (e.day ?? '') === (d ?? '')).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  const ideas = entries.filter((e) => !e.day || !days.includes(e.day))

  const row = (e: PlanEntry) => (
    <li key={e.id}>
      <label>
        <input type="checkbox" checked={e.done} onChange={() => save(entries.map((x) => x.id === e.id ? { ...x, done: !x.done } : x))} />
        <span className={e.done ? 'struck' : ''}>{e.time && <span className="time">{e.time}</span>}{e.text}</span>
      </label>
      <button className="icon-btn small" aria-label={`Remove ${e.text}`} onClick={() => save(entries.filter((x) => x.id !== e.id))}>×</button>
    </li>
  )

  return (
    <div className="stack">
      <form className="card stack-sm" onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        save([...entries, { id: uid(), text: text.trim(), day: day || undefined, time: (day && time) || undefined, done: false }])
        setText(''); setTime('')
      }}>
        <label className="field full-w"><span>Add to the plan</span>
          <input className="input" placeholder="e.g. Trulli walk, or a place to see" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="memory-meta full-w">
          <label className="field compact"><span>Day</span>
            <select className="input" value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">No day yet</option>
              {days.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
            </select>
          </label>
          <label className="field compact"><span>Time (optional)</span>
            <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={!day} />
          </label>
        </div>
        <button className="btn primary" type="submit" disabled={!text.trim()}>Add</button>
      </form>

      {days.map((d, i) => {
        const list = byDay(d)
        return (
          <section key={d} className="day">
            <h3 className="day-h">Day {i + 1} · {fmtDay(d)}</h3>
            {list.length ? <ul className="steps">{list.map(row)}</ul> : <p className="muted small">Free day — nothing planned.</p>}
          </section>
        )
      })}
      <section className="day">
        <h3 className="day-h">Ideas & places to see</h3>
        {ideas.length ? <ul className="steps">{ideas.map(row)}</ul> : <p className="muted small">Collect ideas here without choosing a day.</p>}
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
      {list.length > 0 && <p className="muted">{packed} of {list.length} packed{packed === list.length ? ' — all set 🌿' : ''}</p>}
      <form className="inline-form" onSubmit={(e) => {
        e.preventDefault()
        if (!text.trim()) return
        save([...list, { id: uid(), text: text.trim(), done: false }]); setText('')
      }}>
        <input className="input" placeholder="Add something to pack" aria-label="Add something to pack" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
      </form>
      {list.length === 0 ? (
        <div className="empty">
          <p>Your packing list is empty.</p>
          <button className="btn" onClick={() => save(ESSENTIALS.map((t) => ({ id: uid(), text: t, done: false })))}>Start with the essentials ({ESSENTIALS.length})</button>
        </div>
      ) : (
        <ul className="steps card">
          {sorted.map((p) => (
            <li key={p.id}>
              <label>
                <input type="checkbox" checked={p.done} onChange={() => save(list.map((x) => x.id === p.id ? { ...x, done: !x.done } : x))} />
                <span className={p.done ? 'struck' : ''}>{p.text}</span>
              </label>
              <button className="icon-btn small" aria-label={`Remove ${p.text}`} onClick={() => save(list.filter((x) => x.id !== p.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
      {packed > 0 && (
        <button className="btn-link muted" onClick={() => {
          const before = list
          save(list.map((x) => ({ ...x, done: false })))
          showToast('All unticked — ready to pack for the way home', () => save(before))
        }}>Untick all (for the way home)</button>
      )}
    </div>
  )
}

/* ---------- Budget ---------- */
const CATS: { id: ExpenseCategory; label: string; icon: string }[] = [
  { id: 'travel', label: 'Getting there', icon: '🚆' }, { id: 'stay', label: 'Stay', icon: '🛏️' },
  { id: 'food', label: 'Food', icon: '🍝' }, { id: 'fun', label: 'Fun', icon: '🎟️' }, { id: 'other', label: 'Other', icon: '🧾' },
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
  const fmt = useMemo(() => new Intl.NumberFormat(undefined, { style: 'currency', currency }), [currency])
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
          <label className="field compact"><span>Budget (optional)</span>
            <input className="input" inputMode="decimal" placeholder="e.g. 1500" value={totalText}
              onChange={(e) => setTotalText(e.target.value)}
              onBlur={() => updateItem(trip.id, { budget: { currency, total: parseAmount(totalText) ?? undefined } })} />
          </label>
          <label className="field compact"><span>Currency</span>
            <select className="input" value={currency} onChange={(e) => updateItem(trip.id, { budget: { ...trip.budget, currency: e.target.value } })}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <p className="budget-line">
          <strong>{fmt.format(spent)}</strong> spent
          {total != null && total > 0 && (spent <= total
            ? <> of {fmt.format(total)} · <span className="muted">{fmt.format(total - spent)} left</span></>
            : <> of {fmt.format(total)} · <span className="muted">{fmt.format(spent - total)} over — that's okay, just so you know</span></>)}
        </p>
        {total != null && total > 0 && (
          <div className="meter" role="meter" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(100, (spent / total) * 100))}>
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
        <h3 className="label">Add a cost</h3>
        <div className="memory-meta full-w">
          <label className="field compact"><span>What</span><input className="input" placeholder="e.g. Train to Bari" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
          <label className="field compact"><span>Amount</span><input className="input" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={!!amount && amt == null} /></label>
        </div>
        <div className="chips" role="radiogroup" aria-label="Category">
          {CATS.map((c) => <button type="button" key={c.id} role="radio" aria-checked={cat === c.id} className={`chip${cat === c.id ? ' on' : ''}`} onClick={() => setCat(c.id)}>{c.icon} {c.label}</button>)}
        </div>
        {!!amount && amt == null && <p className="small soft-warn">That amount looks unusual — try something like 12,50.</p>}
        <button className="btn primary" type="submit" disabled={!label.trim() || amt == null}>Add cost</button>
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
                <button className="icon-btn small" aria-label={`Remove ${e.label}`} onClick={() => save(expenses.filter((x) => x.id !== e.id))}>×</button>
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
    const it = await createItem({ place: 'travel', kind: 'journal', title: 'New entry', parentId: trip.id, date: inTrip || !trip.date ? today : trip.date, location: trip.location })
    openItem(it.id)
  }
  return (
    <div className="stack">
      <button className="btn primary" onClick={newEntry}><Icon name="plus" size={18} /> Write today's entry</button>
      {entries.length === 0 ? (
        <div className="empty"><p>A line or two a day is plenty. Add photos if you like.</p></div>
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
