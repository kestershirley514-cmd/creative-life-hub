import { useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Icon } from '../components/Icon'
import { todayKey } from '../data/db'
import { fmtDay } from '../data/dates'
import type { CaptureKind, Item } from '../data/types'

type Tab = 'bucket' | 'projects' | 'goals' | 'quotes'
const TABS: { id: Tab; label: string; kind: CaptureKind }[] = [
  { id: 'bucket', label: 'Bucket list', kind: 'bucket' },
  { id: 'projects', label: 'Projects', kind: 'project' },
  { id: 'goals', label: 'Goals', kind: 'goal' },
  { id: 'quotes', label: 'Quotes', kind: 'quote' },
]

function DailyQuote({ quotes }: { quotes: Item[] }) {
  // Same quote all day; a new one tomorrow. No auto-rotation.
  const today = todayKey()
  const n = [...today].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)
  const q = quotes[Math.abs(n) % quotes.length]
  return (
    <figure className="quote card">
      <blockquote>“{q.title}”</blockquote>
      {q.notes && <figcaption className="muted">— {q.notes}</figcaption>}
    </figure>
  )
}

export function LifeStudio() {
  const { items, settings } = useStore()
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('clh.life-tab') as Tab) ?? 'bucket')
  const pick = (t: Tab) => { setTab(t); sessionStorage.setItem('clh.life-tab', t) }
  const mine = items.filter((i) => i.place === 'life')
  const quotes = mine.filter((i) => i.kind === 'quote' && i.status !== 'done')
  return (
    <div className="stack">
      <PageHeader title="🌱 Life & Inspiration" back="#/modules" />
      {quotes.length > 0 && !settings.focus && tab !== 'quotes' && <DailyQuote quotes={quotes} />}
      <div className="tabs" role="tablist" aria-label="Life & Inspiration">
        {TABS.map((t) => <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls="life-panel" className={tab === t.id ? 'on' : ''} onClick={() => pick(t.id)}>{t.label}</button>)}
      </div>
      <div id="life-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'bucket' && <Bucket items={mine.filter((i) => i.kind === 'bucket')} />}
        {tab === 'projects' && <Projects kind="project" items={mine.filter((i) => i.kind === 'project')} />}
        {tab === 'goals' && <Projects kind="goal" items={mine.filter((i) => i.kind === 'goal')} />}
        {tab === 'quotes' && <Quotes items={quotes} />}
      </div>
      <Unsorted items={mine.filter((i) => !['bucket', 'project', 'goal', 'quote'].includes(i.kind) && i.status === 'active')} />
    </div>
  )
}

function AddLine({ placeholder, label, onAdd }: { placeholder: string; label: string; onAdd: (t: string) => Promise<unknown> | void }) {
  const [text, setText] = useState('')
  return (
    <form className="inline-form" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await onAdd(text.trim()); setText('') }}>
      <input className="input" placeholder={placeholder} aria-label={label} value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
    </form>
  )
}

function Bucket({ items }: { items: Item[] }) {
  const { createItem, updateItem, openItem, showToast } = useStore()
  const [livedOpen, setLivedOpen] = useState(false)
  const open = items.filter((i) => i.status !== 'done').sort((a, b) => b.createdAt - a.createdAt)
  const lived = items.filter((i) => i.status === 'done').sort((a, b) => (b.doneOn ?? '').localeCompare(a.doneOn ?? ''))
  const live = (i: Item) => {
    updateItem(i.id, { status: 'done', doneOn: todayKey() })
    showToast('You did it ✨', () => updateItem(i.id, { status: 'active', doneOn: undefined }))
  }
  const toMemory = async (i: Item) => {
    const m = await createItem({ place: 'memory', kind: 'memory', title: i.title, date: i.doneOn ?? todayKey() })
    openItem(m.id)
  }
  return (
    <div className="stack">
      <AddLine placeholder="Something you'd love to do one day" label="Add to bucket list" onAdd={(t) => createItem({ place: 'life', kind: 'bucket', title: t })} />
      {open.length ? (
        <ul className="list">
          {open.map((i) => (
            <li key={i.id} className="row">
              <button className="row-main" onClick={() => openItem(i.id)}><span className="row-text"><span className="row-title">{i.title}</span>{i.notes && <span className="row-meta excerpt-1">{i.notes}</span>}</span></button>
              <button className="btn small-btn" onClick={() => live(i)}>Did it!</button>
            </li>
          ))}
        </ul>
      ) : <div className="empty"><p>{lived.length ? 'Everything here is lived. Time to dream up something new?' : 'Dreams big and small — a sunrise hike, learning to make pasta by hand, seeing the northern lights.'}</p></div>}
      {lived.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={livedOpen} onClick={() => setLivedOpen(!livedOpen)}>Lived it ({lived.length}) <span aria-hidden="true">{livedOpen ? '▴' : '▾'}</span></button>
          {livedOpen && (
            <ul className="list">
              {lived.map((i) => (
                <li key={i.id} className="row">
                  <span className="row-main static"><span className="row-text"><span className="row-title">✓ {i.title}</span>{i.doneOn && <span className="row-meta">{fmtDay(i.doneOn, { day: 'numeric', month: 'long', year: 'numeric' })}</span>}</span></span>
                  <button className="btn small-btn" onClick={() => toMemory(i)}>📷 Make it a memory</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

function Projects({ kind, items }: { kind: 'project' | 'goal'; items: Item[] }) {
  const { createItem, openItem, settings } = useStore()
  const [laterOpen, setLaterOpen] = useState(false)
  const [doneOpen, setDoneOpen] = useState(false)
  const active = items.filter((i) => i.status === 'active').sort((a, b) => b.updatedAt - a.updatedAt)
  const later = items.filter((i) => i.status === 'later')
  const done = items.filter((i) => i.status === 'done')
  const card = (i: Item) => {
    const steps = i.steps ?? []
    const next = steps.find((s) => !s.done)
    return (
      <li key={i.id}>
        <button className="project-card" onClick={() => openItem(i.id)}>
          <span className="row-title">{i.title}</span>
          {next ? <span className="row-meta">Next: {next.text}</span> : <span className="row-meta">{steps.length ? 'All steps done 🌿' : 'Add a first small step'}</span>}
          {steps.length > 0 && !settings.quiet && <span className="row-meta">{steps.filter((s) => s.done).length} of {steps.length} steps</span>}
        </button>
      </li>
    )
  }
  const word = kind === 'project' ? 'project or hobby' : 'goal'
  return (
    <div className="stack">
      <AddLine placeholder={kind === 'project' ? 'e.g. Sew a summer dress, start a herb garden' : 'e.g. Walk more, read 10 books this year'} label={`Add a ${word}`}
        onAdd={async (t) => { const it = await createItem({ place: 'life', kind, title: t }); openItem(it.id) }} />
      {active.length ? <ul className="stack-tight plain-ul">{active.map(card)}</ul>
        : <div className="empty"><p>No active {kind === 'project' ? 'projects' : 'goals'}. One at a time is plenty.</p></div>}
      {active.length > 3 && <p className="muted small">That's quite a few at once. It's okay to move some to “Later”.</p>}
      {later.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={laterOpen} onClick={() => setLaterOpen(!laterOpen)}>Later ({later.length}) <span aria-hidden="true">{laterOpen ? '▴' : '▾'}</span></button>
          {laterOpen && <ul className="stack-tight plain-ul">{later.map(card)}</ul>}
        </>
      )}
      {done.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={doneOpen} onClick={() => setDoneOpen(!doneOpen)}>Done ({done.length}) <span aria-hidden="true">{doneOpen ? '▴' : '▾'}</span></button>
          {doneOpen && <ul className="stack-tight plain-ul">{done.map(card)}</ul>}
        </>
      )}
    </div>
  )
}

function Quotes({ items }: { items: Item[] }) {
  const { createItem, openItem } = useStore()
  const [text, setText] = useState('')
  const [by, setBy] = useState('')
  return (
    <div className="stack">
      <form className="card stack-sm" onSubmit={async (e) => {
        e.preventDefault(); if (!text.trim()) return
        await createItem({ place: 'life', kind: 'quote', title: text.trim().replace(/^["“]|["”]$/g, ''), notes: by.trim() || undefined })
        setText(''); setBy('')
      }}>
        <label className="field full-w"><span>A quote or thought that lifts you</span>
          <textarea className="input" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label className="field full-w"><span>By (optional)</span><input className="input" value={by} onChange={(e) => setBy(e.target.value)} /></label>
        <button className="btn primary" type="submit" disabled={!text.trim()}><Icon name="plus" size={18} /> Save quote</button>
      </form>
      <p className="muted small">One of your quotes appears at the top of this studio each day.</p>
      {items.length ? (
        <ul className="stack-tight plain-ul">
          {items.map((q) => (
            <li key={q.id}><button className="quote card quote-btn" onClick={() => openItem(q.id)}>
              <span className="q-text">“{q.title}”</span>{q.notes && <span className="muted small">— {q.notes}</span>}
            </button></li>
          ))}
        </ul>
      ) : <div className="empty"><p>No quotes yet.</p></div>}
    </div>
  )
}

function Unsorted({ items }: { items: Item[] }) {
  const { openItem, updateItem } = useStore()
  if (!items.length) return null
  return (
    <section className="stack-tight">
      <h2 className="label">Captured, not sorted</h2>
      <ul className="list">
        {items.map((i) => (
          <li key={i.id} className="row">
            <button className="row-main" onClick={() => openItem(i.id)}><span className="row-text"><span className="row-title">{i.title}</span></span></button>
            <button className="btn small-btn" onClick={() => updateItem(i.id, { kind: 'bucket' })}>Bucket list</button>
            <button className="btn small-btn" onClick={() => updateItem(i.id, { kind: 'project' })}>Project</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
