import { useState } from 'react'
import { useStore } from '../state/store'
import { todayKey } from '../data/db'
import { placeInfo } from '../data/modules'
import { Icon } from '../components/Icon'
import type { Item } from '../data/types'
import { lastBackupAt } from '../data/backup'
import { relativeDays } from './Data'
import { fmtRange, tripTiming } from '../data/dates'
import { useOpenAnywhere } from '../state/nav'

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return name ? `${part}, ${name}` : part
}

export function Home() {
  const { items, plan, settings, yesterdayLeftovers, bringOverLeftovers, openItem, openCapture } = useStore()
  const slots = plan.date === todayKey() ? plan.slots : [null, null, null]
  const byId = (id: string | null) => (id ? items.find((i) => i.id === id) : undefined)
  const todays = slots.map(byId)
  const inbox = items.filter((i) => i.place === 'inbox' && i.status === 'active')
  const later = items.filter((i) => i.status === 'later')
  // Only things you can pick back up: not quotes, lists, wish-list entries or keepsakes.
  const continueItem = items.find((i) => i.status === 'active' && !slots.includes(i.id) && i.place !== 'inbox'
    && !['quote', 'list', 'bucket'].includes(i.kind) && !(i.kind === 'media' && i.entState !== 'now'))

  // One suggested next action — never more.
  const firstOpen = todays.find((i) => i && i.status !== 'done')
  let next: { text: string; action?: () => void; cta?: string }
  if (firstOpen) {
    const step = firstOpen.steps?.find((s) => !s.done)
    next = { text: step ? `${step.text} — for “${firstOpen.title}”` : firstOpen.title, action: () => openItem(firstOpen.id), cta: 'Open' }
  } else if (todays.every((t) => !t)) {
    next = { text: 'Pick one thing that would make today feel good.' }
  } else if (todays.filter(Boolean).every((t) => t!.status === 'done')) {
    next = { text: 'Your priorities are done. Rest is allowed. 🌿' }
  } else {
    next = { text: 'Nothing pressing. Capture a thought whenever you like.', action: () => openCapture(), cta: 'Capture' }
  }

  const calm = settings.focus || settings.quiet
  const openAnywhere = useOpenAnywhere()
  const today = todayKey()
  const nextTrip = items
    .filter((i) => i.kind === 'trip' && i.status !== 'done' && i.date && (i.endDate ?? i.date) >= today)
    .sort((a, b) => a.date!.localeCompare(b.date!))[0]
  const lastBackup = lastBackupAt()
  const needsBackup = settings.backupNudge && !settings.quiet && items.length >= 5 &&
    (!lastBackup || Date.now() - lastBackup.getTime() > 14 * 86_400_000)

  return (
    <div className="stack">
      <header className="hello">
        <p className="muted">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting(settings.name)}</h1>
      </header>

      <section className="card next" aria-labelledby="next-h">
        <h2 id="next-h" className="label">Next step</h2>
        <p className="next-text">{next.text}</p>
        {next.action && <button className="btn primary" onClick={next.action}>{next.cta}</button>}
      </section>

      <section aria-labelledby="today-h">
        <div className="section-head">
          <h2 id="today-h">Today</h2>
          <span className="muted small">up to 3 things</span>
        </div>
        <ol className="today">
          {todays.map((it, i) => it && <PrioritySlot key={it.id} index={i} item={it} />)}
          {todays.findIndex((t) => !t) !== -1 && (
            <PrioritySlot key={`empty-${todays.findIndex((t) => !t)}`} index={todays.findIndex((t) => !t)} />
          )}
        </ol>
        {yesterdayLeftovers.length > 0 && slots.includes(null) && (
          <div className="soft-note">
            <span>{yesterdayLeftovers.length === 1 ? 'One thing' : `${yesterdayLeftovers.length} things`} from yesterday could come along — only if you want.</span>
            <button className="btn-link" onClick={bringOverLeftovers}>Bring over</button>
          </div>
        )}
      </section>

      {!calm && continueItem && (
        <section aria-labelledby="cont-h">
          <h2 id="cont-h" className="label">Continue where you left off</h2>
          <button className="card link-card" onClick={() => openAnywhere(continueItem)}>
            <span className="dot" style={{ background: placeInfo(continueItem.place).hue }} aria-hidden="true" />
            <span className="grow">
              <span className="row-title">{continueItem.title}</span>
              <span className="row-meta">{placeInfo(continueItem.place).name}</span>
            </span>
            <Icon name="chevron" />
          </button>
        </section>
      )}

      {!settings.focus && (
        <nav className="quiet-links" aria-label="Collections">
          <a href="#/inbox" className="quiet-link">
            <span>📥 Inbox</span>
            {!settings.quiet && <span className="muted">{inbox.length ? `${inbox.length} to sort, whenever` : 'empty'}</span>}
            <Icon name="chevron" size={18} />
          </a>
          <a href="#/later" className="quiet-link">
            <span>🅿️ Parking lot</span>
            {!settings.quiet && <span className="muted">{later.length ? `${later.length} waiting calmly` : 'empty'}</span>}
            <Icon name="chevron" size={18} />
          </a>
          {needsBackup && (
            <a href="#/data" className="quiet-link">
              <span>💾 Backup</span>
              <span className="muted">{lastBackup ? `last one ${relativeDays(lastBackup)}` : 'not made yet'}</span>
              <Icon name="chevron" size={18} />
            </a>
          )}
        </nav>
      )}

      {settings.showUpcoming && !calm && (
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="label">Coming up</h2>
          {nextTrip ? (
            <a className="card link-card" href={`#/modules/travel/trips/${nextTrip.id}`}>
              <span aria-hidden="true">🧳</span>
              <span className="grow">
                <span className="row-title">{nextTrip.title}</span>
                <span className="row-meta">{tripTiming(nextTrip.date, nextTrip.endDate)} · {fmtRange(nextTrip.date, nextTrip.endDate)}</span>
              </span>
              <Icon name="chevron" />
            </a>
          ) : <p className="muted small">Nothing planned — enjoy the space.</p>}
        </section>
      )}
    </div>
  )
}

function PrioritySlot({ index, item }: { index: number; item?: Item }) {
  const { setStatus, setSlot, openItem, addPriorityText, items } = useStore()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState('')
  const [picking, setPicking] = useState(false)

  if (item) {
    const done = item.status === 'done'
    return (
      <li className={`slot filled${done ? ' is-done' : ''}`}>
        <button className={`check${done ? ' on' : ''}`} aria-label={done ? `Mark “${item.title}” not done` : `Mark “${item.title}” done`}
          onClick={() => setStatus(item.id, done ? 'active' : 'done')}>{done ? '✓' : ''}</button>
        <button className="slot-title" onClick={() => openItem(item.id)}>{item.title}</button>
        <button className="icon-btn small" aria-label={`Remove “${item.title}” from today`} title="Not today"
          onClick={() => setSlot(index, null)}>×</button>
      </li>
    )
  }

  if (editing) {
    const candidates = items.filter((i) => i.status === 'active').slice(0, 6)
    return (
      <li className="slot editing">
        <form className="inline-form" onSubmit={async (e) => {
          e.preventDefault()
          if (!text.trim()) return
          await addPriorityText(index, text)
          setText(''); setEditing(false)
        }}>
          <input autoFocus className="input" placeholder="One thing for today" value={text}
            onChange={(e) => setText(e.target.value)} aria-label={`Priority ${index + 1}`}
            onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false) }} />
          <button className="btn primary" type="submit" disabled={!text.trim()}>Add</button>
        </form>
        {candidates.length > 0 && (
          <>
            <button className="disclosure" aria-expanded={picking} onClick={() => setPicking(!picking)}>
              …or pick something you saved <span aria-hidden="true">{picking ? '▴' : '▾'}</span>
            </button>
            {picking && (
              <ul className="pick">
                {candidates.map((c) => (
                  <li key={c.id}><button className="btn-link" onClick={() => { setSlot(index, c.id); setEditing(false) }}>{c.title}</button></li>
                ))}
              </ul>
            )}
          </>
        )}
        <button className="btn-link muted" onClick={() => setEditing(false)}>Cancel</button>
      </li>
    )
  }

  return (
    <li className="slot empty-slot">
      <button className="slot-add" onClick={() => setEditing(true)}>
        <span className="plus" aria-hidden="true">+</span> Add something for today
      </button>
    </li>
  )
}
