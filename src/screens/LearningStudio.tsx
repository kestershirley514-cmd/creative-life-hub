import { useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Icon } from '../components/Icon'
import { todayKey, uid } from '../data/db'
import { daysBetween } from '../data/dates'
import { go } from '../state/router'
import type { Item, Step, Word } from '../data/types'

const GOAL_IDEAS = ['Italian', 'Dutch', 'English', 'Piano', 'Photography', 'Wine tasting', 'Watercolour', 'Excel']

function goalSummary(g: Item) {
  const lessons = g.steps ?? []
  const words = g.words ?? []
  const parts: string[] = []
  if (lessons.length) parts.push(`${lessons.filter((l) => l.done).length} of ${lessons.length} lessons`)
  if (words.length) parts.push(`${words.length} ${words.length === 1 ? 'word' : 'words'}`)
  return parts.join(' · ') || 'Just started'
}

export function LearningStudio() {
  const { items, createItem } = useStore()
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const goals = items.filter((i) => i.place === 'learning' && i.kind === 'goal' && i.status !== 'done').sort((a, b) => b.updatedAt - a.updatedAt)
  const create = async (t: string) => {
    if (!t.trim()) return
    const g = await createItem({ place: 'learning', kind: 'goal', title: t.trim() })
    setNaming(false); setName('')
    go(`/modules/learning/goals/${g.id}`)
  }
  return (
    <div className="stack">
      <PageHeader title="📚 Learning Studio" back="#/modules" />
      {naming ? (
        <div className="card stack-sm">
          <form className="inline-form full-w" onSubmit={(e) => { e.preventDefault(); create(name) }}>
            <input autoFocus className="input" placeholder="What would you like to learn?" aria-label="What would you like to learn?" value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn primary" type="submit" disabled={!name.trim()}>Start</button>
          </form>
          <div className="chips">{GOAL_IDEAS.filter((g) => !goals.some((x) => x.title === g)).map((g) => <button key={g} className="chip" onClick={() => create(g)}>{g}</button>)}</div>
          <button className="btn-link muted" onClick={() => setNaming(false)}>Cancel</button>
        </div>
      ) : (
        <button className="btn primary" onClick={() => setNaming(true)}><Icon name="plus" size={18} /> Learn something new</button>
      )}
      {goals.length ? (
        <ul className="stack-tight plain-ul">
          {goals.map((g) => (
            <li key={g.id}>
              <a className="trip-card" href={`#/modules/learning/goals/${g.id}`}>
                <span className="trip-icon learn" aria-hidden="true">📚</span>
                <span className="grow"><span className="row-title">{g.title}</span><span className="row-meta">{goalSummary(g)}</span></span>
                <Icon name="chevron" size={18} />
              </a>
            </li>
          ))}
        </ul>
      ) : !naming && <div className="empty"><p>Pick one thing you're curious about. Ten minutes now and then is plenty.</p></div>}
    </div>
  )
}

type Tab = 'lessons' | 'words' | 'progress'

export function GoalView({ id }: { id: string }) {
  const { items, openItem } = useStore()
  const goal = items.find((i) => i.id === id && i.kind === 'goal')
  const key = `clh.goal-tab.${id}`
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(key) as Tab) ?? 'lessons')
  if (!goal) {
    return (
      <div className="stack">
        <PageHeader title="Learning" back="#/modules/learning" />
        <div className="empty"><p>This isn't here anymore.</p><a className="btn" href="#/modules/learning">Back to Learning Studio</a></div>
      </div>
    )
  }
  const pick = (t: Tab) => { setTab(t); sessionStorage.setItem(key, t) }
  const next = (goal.steps ?? []).find((s) => !s.done)
  return (
    <div className="stack">
      <PageHeader title={goal.title} back="#/modules/learning">
        <button className="btn-link" onClick={() => openItem(goal.id)}>Edit</button>
      </PageHeader>
      {goal.notes && <p className="muted pre">{goal.notes}</p>}
      {next && tab !== 'lessons' && <p className="soft-note-box"><span className="label">Next small lesson</span><br />{next.text}</p>}
      <div className="tabs" role="tablist" aria-label="Learning sections">
        {([['lessons', 'Lessons'], ['words', 'Words'], ['progress', 'Progress']] as [Tab, string][]).map(([t, l]) => (
          <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="goal-panel" className={tab === t ? 'on' : ''} onClick={() => pick(t)}>{l}</button>
        ))}
      </div>
      <div id="goal-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'lessons' && <Lessons goal={goal} />}
        {tab === 'words' && <Words goal={goal} />}
        {tab === 'progress' && <Progress goal={goal} />}
      </div>
    </div>
  )
}

function markPractised(g: Item) {
  const today = todayKey()
  const days = g.practiceDays ?? []
  return days.includes(today) ? days : [...days, today].slice(-400)
}

function Lessons({ goal }: { goal: Item }) {
  const { updateItem, showToast } = useStore()
  const [text, setText] = useState('')
  const lessons = goal.steps ?? []
  const save = (next: Step[], practised = false) => updateItem(goal.id, { steps: next, ...(practised ? { practiceDays: markPractised(goal) } : {}) })
  const open = lessons.filter((l) => !l.done)
  const done = lessons.filter((l) => l.done)
  const [showDone, setShowDone] = useState(false)
  const row = (l: Step) => (
    <li key={l.id}>
      <label>
        <input type="checkbox" checked={l.done} onChange={() => {
          save(lessons.map((x) => x.id === l.id ? { ...x, done: !x.done } : x), !l.done)
          if (!l.done) showToast('Lesson done — well done 🌿')
        }} />
        <span className={l.done ? 'struck' : ''}>{l.text}</span>
      </label>
      <button className="icon-btn small" aria-label={`Remove lesson ${l.text}`} onClick={() => save(lessons.filter((x) => x.id !== l.id))}>×</button>
    </li>
  )
  return (
    <div className="stack">
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; save([...lessons, { id: uid(), text: text.trim(), done: false }]); setText('') }}>
        <input className="input" placeholder="A short lesson, e.g. 10 min Duolingo" aria-label="Add a lesson" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>Add</button>
      </form>
      {lessons.length === 0 ? <div className="empty"><p>Add small lessons — 10 to 20 minutes each. One at a time is enough.</p></div> : (
        <>
          {open.length > 0 ? <ul className="steps card">{open.map(row)}</ul> : <p className="muted">All lessons done. Add new ones whenever you like.</p>}
          {done.length > 0 && (
            <>
              <button className="disclosure" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>Done ({done.length}) <span aria-hidden="true">{showDone ? '▴' : '▾'}</span></button>
              {showDone && <ul className="steps card faded">{done.map(row)}</ul>}
            </>
          )}
        </>
      )}
    </div>
  )
}

function Words({ goal }: { goal: Item }) {
  const { updateItem, showToast } = useStore()
  const words = goal.words ?? []
  const [term, setTerm] = useState('')
  const [meaning, setMeaning] = useState('')
  const [practising, setPractising] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const save = (next: Word[]) => updateItem(goal.id, { words: next })

  if (practising) return <Practice goal={goal} onEnd={() => setPractising(false)} />

  return (
    <div className="stack">
      {words.length > 0 && (
        <div className="card stack-sm">
          <p>{words.length} {words.length === 1 ? 'word' : 'words'} · {words.filter((w) => w.known).length} feel familiar</p>
          <button className="btn primary" onClick={() => setPractising(true)}>Practise {Math.min(10, words.length)} words</button>
          <p className="muted small">No timer and no score. Just see what you remember.</p>
        </div>
      )}
      <form className="card stack-sm" onSubmit={(e) => {
        e.preventDefault()
        if (!term.trim() || !meaning.trim()) return
        save([...words, { id: uid(), term: term.trim(), meaning: meaning.trim(), known: false, seen: 0 }])
        setTerm(''); setMeaning('')
      }}>
        <h3 className="label">Add a word</h3>
        <div className="memory-meta full-w">
          <label className="field compact"><span>Word or phrase</span><input className="input" placeholder="e.g. la forchetta" value={term} onChange={(e) => setTerm(e.target.value)} /></label>
          <label className="field compact"><span>Meaning</span><input className="input" placeholder="e.g. the fork" value={meaning} onChange={(e) => setMeaning(e.target.value)} /></label>
        </div>
        <button className="btn" type="submit" disabled={!term.trim() || !meaning.trim()}>Add word</button>
      </form>
      {words.length === 0 ? <div className="empty"><p>Add a few words you want to remember. Five is a great start.</p></div> : (
        <>
          <button className="disclosure" aria-expanded={listOpen} onClick={() => setListOpen(!listOpen)}>All words ({words.length}) <span aria-hidden="true">{listOpen ? '▴' : '▾'}</span></button>
          {listOpen && (
            <ul className="list">
              {words.map((w) => (
                <li key={w.id} className="row">
                  <span className="row-main static"><span className="row-text"><span className="row-title">{w.term}</span><span className="row-meta">{w.meaning}{w.known ? ' · familiar' : ''}</span></span></span>
                  <button className="icon-btn small" aria-label={`Remove ${w.term}`} onClick={() => { save(words.filter((x) => x.id !== w.id)); showToast('Word removed', () => save(words)) }}>×</button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

/** Gentle flashcards: words not yet familiar come first; a short round of at most 10. */
function Practice({ goal, onEnd }: { goal: Item; onEnd: () => void }) {
  const { updateItem } = useStore()
  // Shuffled once when the round starts (useState initialiser runs once).
  const [round] = useState(() => {
    const ws = [...(goal.words ?? [])]
    for (let i = ws.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ws[i], ws[j]] = [ws[j], ws[i]] }
    return ws.sort((a, b) => Number(a.known) - Number(b.known) || a.seen - b.seen).slice(0, 10).map((w) => w.id)
  })
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const [knew, setKnew] = useState(0)
  const word = (goal.words ?? []).find((w) => w.id === round[i])

  const answer = (known: boolean) => {
    const words = (goal.words ?? []).map((w) => w.id === round[i] ? { ...w, known, seen: w.seen + 1 } : w)
    updateItem(goal.id, { words, practiceDays: markPractised(goal) })
    if (known) setKnew(knew + 1)
    setShown(false); setI(i + 1)
  }

  if (i >= round.length || !word) {
    return (
      <div key="end" className="card stack-sm practice-end">
        <h2>Nice practice 🌿</h2>
        <p>You went through {round.length} {round.length === 1 ? 'word' : 'words'}{knew ? `, and ${knew} came back to you` : ''}.</p>
        <p className="muted small">The ones that didn't will come up first next time — that's how remembering works.</p>
        <button className="btn primary" onClick={onEnd}>Back to words</button>
      </div>
    )
  }
  return (
    <div className="stack">
      <p className="muted small" aria-live="polite">Word {i + 1} of {round.length}</p>
      <div className="flashcard card" aria-live="polite">
        <p className="fc-term">{word.term}</p>
        {shown ? <p className="fc-meaning">{word.meaning}</p> : <p className="muted small">Think of the meaning, then show it.</p>}
      </div>
      {!shown ? (
        <button className="btn primary full" onClick={() => setShown(true)} autoFocus>Show meaning</button>
      ) : (
        <div className="row-flex">
          <button className="btn primary grow-btn" onClick={() => answer(true)} autoFocus>I knew it</button>
          <button className="btn grow-btn" onClick={() => answer(false)}>Not yet</button>
        </div>
      )}
      <button className="btn-link muted" onClick={onEnd}>Stop here — that's fine</button>
    </div>
  )
}

function Progress({ goal }: { goal: Item }) {
  const lessons = goal.steps ?? []
  const words = goal.words ?? []
  const days = goal.practiceDays ?? []
  const today = todayKey()
  const last = days.length ? [...days].sort().at(-1)! : null
  const thisMonth = days.filter((d) => d.slice(0, 7) === today.slice(0, 7)).length
  const lastText = last ? (last === today ? 'today' : daysBetween(last, today) === 1 ? 'yesterday' : `${daysBetween(last, today)} days ago`) : null
  const doneLessons = lessons.filter((l) => l.done).length
  return (
    <div className="stack">
      <ul className="plain-list card">
        <li><span>Lessons done</span><span>{doneLessons} of {lessons.length}</span></li>
        <li><span>Words</span><span>{words.length}</span></li>
        <li><span>Feel familiar</span><span>{words.filter((w) => w.known).length}</span></li>
        <li><span>Days you practised this month</span><span>{thisMonth}</span></li>
      </ul>
      {lessons.length > 0 && (
        <div className="meter" role="meter" aria-label="Lessons done" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((doneLessons / lessons.length) * 100)}>
          <span style={{ width: `${(doneLessons / lessons.length) * 100}%` }} />
        </div>
      )}
      <p className="muted">
        {lastText ? `Last practised ${lastText}. ` : ''}
        Every bit counts — there are no streaks to keep up here, and a break is never lost progress.
      </p>
    </div>
  )
}
