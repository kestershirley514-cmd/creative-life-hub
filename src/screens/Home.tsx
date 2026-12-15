import { locale, t } from '../i18n'
import { useState } from 'react'
import { useStore } from '../state/store'
import { todayKey } from '../data/db'
import { placeInfo } from '../data/modules'
import { Icon } from '../components/Icon'
import type { Item } from '../data/types'
import { lastBackupAt } from '../data/backup'
import { relativeDays } from './Data'
import { fmtRange, tripTiming } from '../data/dates'
import { hasCheckin } from '../data/rhythm'
import { useOpenAnywhere } from '../state/nav'
import { StudioArt } from '../components/StudioArt'
import { HomePhoto } from '../components/HomePhoto'

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h < 12 ? t('Good morning') : h < 18 ? t('Good afternoon') : t('Good evening')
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
    next = { text: step ? t('{step} — for “{title}”', { step: step.text, title: firstOpen.title }) : firstOpen.title, action: () => openItem(firstOpen.id), get cta() { return t("Open") } }
  } else if (todays.every((tk) => !tk)) {
    next = { text: t('Pick one thing that would make today feel good.') }
  } else if (todays.filter(Boolean).every((tk) => tk!.status === 'done')) {
    next = { text: t('Your priorities are done. Rest is allowed. 🌿') }
  } else {
    next = { text: t('Nothing pressing. Capture a thought whenever you like.'), action: () => openCapture(), get cta() { return t("Capture") } }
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
        <p className="muted">{new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting(settings.name)}</h1>
      </header>

      {!settings.focus && <HomePhoto />}

      <section className="card next" aria-labelledby="next-h">
        <h2 id="next-h" className="label">{t("Next step")}</h2>
        <p className="next-text">{next.text}</p>
        {next.action && <button className="btn primary" onClick={next.action}>{next.cta}</button>}
      </section>

      <section aria-labelledby="today-h">
        <div className="section-head">
          <h2 id="today-h">{t("Today")}</h2>
          <span className="muted small">{t("up to 3 things")}</span>
        </div>
        <ol className="today">
          {todays.map((it, i) => it && <PrioritySlot key={it.id} index={i} item={it} />)}
          {todays.findIndex((tk) => !tk) !== -1 && (
            <PrioritySlot key={`empty-${todays.findIndex((tk) => !tk)}`} index={todays.findIndex((tk) => !tk)} />
          )}
        </ol>
        {yesterdayLeftovers.length > 0 && slots.includes(null) && (
          <div className="soft-note">
            <span>{yesterdayLeftovers.length === 1 ? t("One thing") : t("{length} things", { length: yesterdayLeftovers.length })} {t("from yesterday could come along — only if you want.")}</span>
            <button className="btn-link" onClick={bringOverLeftovers}>{t("Bring over")}</button>
          </div>
        )}
      </section>

      {!calm && continueItem && (
        <section aria-labelledby="cont-h">
          <h2 id="cont-h" className="label">{t("Continue where you left off")}</h2>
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
        <nav className="quiet-links" aria-label={t("Collections")}>
          <a href="#/inbox" className="quiet-link">
            <span className="ql-title"><StudioArt id="inbox" size={36} />{t("Inbox")}</span>
            {!settings.quiet && <span className="muted">{inbox.length ? t("{length} to sort, whenever", { length: inbox.length }) : t("empty")}</span>}
            <Icon name="chevron" size={18} />
          </a>
          {settings.checkinOnHome && (
            <a href="#/modules/rhythm" className="quiet-link" onClick={() => sessionStorage.setItem('clh.rhythm-tab', 'today')}>
              <span className="ql-title"><StudioArt id="rhythm" size={36} />{t("Check-in")}</span>
              <span className="muted">{plan.date === todayKey() && (hasCheckin(plan.checkin) || plan.rest) ? t("done today 🌿") : t("optional")}</span>
              <Icon name="chevron" size={18} />
            </a>
          )}
          <a href="#/later" className="quiet-link">
            <span className="ql-title"><StudioArt id="later" size={36} />{t("Parking lot")}</span>
            {!settings.quiet && <span className="muted">{later.length ? t("{length} waiting calmly", { length: later.length }) : t("empty")}</span>}
            <Icon name="chevron" size={18} />
          </a>
          {needsBackup && (
            <a href="#/data" className="quiet-link">
              <span className="ql-title"><StudioArt id="backup" size={36} />{t("Backup")}</span>
              <span className="muted">{lastBackup ? t("last one {v1}", { v1: relativeDays(lastBackup) ?? '' }) : t("not made yet")}</span>
              <Icon name="chevron" size={18} />
            </a>
          )}
        </nav>
      )}

      {settings.showUpcoming && !calm && (
        <section aria-labelledby="up-h">
          <h2 id="up-h" className="label">{t("Coming up")}</h2>
          {nextTrip ? (
            <a className="card link-card" href={`#/modules/travel/trips/${nextTrip.id}`}>
              <span aria-hidden="true">🧳</span>
              <span className="grow">
                <span className="row-title">{nextTrip.title}</span>
                <span className="row-meta">{tripTiming(nextTrip.date, nextTrip.endDate)} · {fmtRange(nextTrip.date, nextTrip.endDate)}</span>
              </span>
              <Icon name="chevron" />
            </a>
          ) : <p className="muted small">{t("Nothing planned — enjoy the space.")}</p>}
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
        <button className={`check${done ? ' on' : ''}`} aria-label={done ? t("Mark “{title}” not done", { title: item.title }) : t("Mark “{title}” done", { title: item.title })}
          onClick={() => setStatus(item.id, done ? 'active' : 'done')}>{done ? '✓' : ''}</button>
        <button className="slot-title" onClick={() => openItem(item.id)}>{item.title}</button>
        <button className="icon-btn small" aria-label={t("Remove “{title}” from today", { title: item.title })} title={t("Not today")}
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
          <input autoFocus className="input" placeholder={t("One thing for today")} value={text}
            onChange={(e) => setText(e.target.value)} aria-label={t("Priority {v1}", { v1: index + 1 })}
            onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false) }} />
          <button className="btn primary" type="submit" disabled={!text.trim()}>{t("Add")}</button>
        </form>
        {candidates.length > 0 && (
          <>
            <button className="disclosure" aria-expanded={picking} onClick={() => setPicking(!picking)}>
              {t("…or pick something you saved")} <span aria-hidden="true">{picking ? '▴' : '▾'}</span>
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
        <button className="btn-link muted" onClick={() => setEditing(false)}>{t("Cancel")}</button>
      </li>
    )
  }

  return (
    <li className="slot empty-slot">
      <button className="slot-add" onClick={() => setEditing(true)}>
        <span className="plus" aria-hidden="true">+</span> {t("Add something for today")}
      </button>
    </li>
  )
}
