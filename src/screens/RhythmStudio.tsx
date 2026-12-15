import { RhythmCalendar } from '../components/RhythmCalendar'
import { locale, t, tn } from '../i18n'
import { useState } from 'react'
import { useStore } from '../state/store'
import { useAutosave } from '../state/autosave'
import { PageHeader } from '../components/AppShell'
import { Icon } from '../components/Icon'
import { todayKey, uid } from '../data/db'
import { fmtDay } from '../data/dates'
import { AI_CONTEXT } from '../ai/assistant'
import { SCALES, coachingText, computeInsights, hasCheckin, periodDays, periodFacts, periodStart, reflectionQuestions, scaleWord, weekStart } from '../data/rhythm'
import type { CheckIn, DayPlan, Item } from '../data/types'

type Tab = 'today' | 'reflect' | 'insights'
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', get label() { return t('Today') } },
  { id: 'reflect', get label() { return t('Reflect') } },
  { id: 'insights', get label() { return t('Insights') } },
]
const TAB_KEY = 'clh.rhythm-tab'

export function RhythmStudio() {
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(TAB_KEY) as Tab) ?? 'today')
  const pick = (tk: Tab) => { setTab(tk); sessionStorage.setItem(TAB_KEY, tk) }
  return (
    <div className="stack">
      <PageHeader title={t('🌤️ My Rhythm')} back="#/modules" art="rhythm" />
      <div className="tabs" role="tablist" aria-label={t('My Rhythm')}>
        {TABS.map((tk) => <button key={tk.id} role="tab" id={`tab-${tk.id}`} aria-selected={tab === tk.id} aria-controls="rhythm-panel" className={tab === tk.id ? 'on' : ''} onClick={() => pick(tk.id)}>{tk.label}</button>)}
      </div>
      <div id="rhythm-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="stack">
        {tab === 'today' && <TodayTab />}
        {tab === 'reflect' && <ReflectTab />}
        {tab === 'insights' && <InsightsTab />}
      </div>
    </div>
  )
}

/* ---------- Today ---------- */

function useToday() {
  const { plan, updateDay } = useStore()
  const today = todayKey()
  const day: DayPlan = plan.date === today ? plan : { date: today, slots: [null, null, null] }
  return { today, day, patch: (p: Partial<DayPlan>) => updateDay(today, p) }
}

function TodayTab() {
  const { items, settings, updateItem, createItem, openItem, showToast } = useStore()
  const { today, day, patch } = useToday()
  const mine = items.filter((i) => i.place === 'rhythm' && i.status === 'active')
  const routines = mine.filter((i) => i.kind === 'routine')
  const habits = mine.filter((i) => i.kind === 'habit')
  const goals = items.filter((i) => i.place === 'life' && i.kind === 'goal' && i.status === 'active')
  const skipped = new Set(day.skipped ?? [])
  const hour = new Date().getHours()
  const partNow: 'morning' | 'evening' = hour < 15 ? 'morning' : 'evening'

  const toggleSkip = (id: string, label: string) => {
    const before = day.skipped ?? []
    const on = before.includes(id)
    patch({ skipped: on ? before.filter((x) => x !== id) : [...before, id] })
    if (!on) showToast(t('Set aside for today: {label}. It won’t come back as a backlog.', { label }), () => patch({ skipped: before }))
  }

  // One gentle next step: a routine step for this part of the day, then a goal step, else rest.
  const routineNow = routines.filter((r) => (r.routineTime ?? 'morning') === partNow && !skipped.has(r.id))
  let next: { text: string; act?: () => void; cta?: string } | null = null
  for (const r of routineNow) {
    const done = new Set(day.routines?.[r.id] ?? [])
    const step = visibleSteps(r, day).find((s) => !done.has(s.id))
    if (step) { next = { text: t('{step} — {routine}', { step: step.text, routine: r.title }), act: () => tickRoutine(r.id, step.id), cta: t('Done') }; break }
  }
  const goalStep = goals.map((g) => ({ g, s: (g.steps ?? []).find((s) => !s.done) })).find((x) => x.s)
  if (!next && goalStep) next = { text: t('{step} — for “{title}”', { step: goalStep.s!.text, title: goalStep.g.title }), act: () => openItem(goalStep.g.id), cta: t('Open') }
  if (!next) next = { text: day.rest ? t('Today is a rest day. That counts, too. 🌿') : t('Nothing you have to do here. Rest is a good choice, too.') }

  function tickRoutine(id: string, stepId: string) {
    const cur = day.routines?.[id] ?? []
    const nextList = cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId]
    patch({ routines: { ...(day.routines ?? {}), [id]: nextList } })
  }

  const addRoutine = async (time: 'morning' | 'evening') => {
    const examples = time === 'morning'
      ? [t('Glass of water'), t('Open the curtains'), t('Pick one thing for today')]
      : [t('Phone away'), t('Get tomorrow’s things ready'), t('Something kind for yourself')]
    const r = await createItem({ place: 'rhythm', kind: 'routine', routineTime: time, title: time === 'morning' ? t('Morning routine') : t('Evening routine'), steps: examples.map((text) => ({ id: uid(), text, done: false })) })
    openItem(r.id)
  }

  return (
    <>
      <section className="card next" aria-labelledby="rnext-h">
        <h2 id="rnext-h" className="label">{t('Next step')}</h2>
        <p className="next-text">{next.text}</p>
        {next.act && <button className="btn primary" onClick={next.act}>{next.cta}</button>}
      </section>

      {!skipped.has('checkin') ? <CheckInCard day={day} patch={patch} onSkip={() => toggleSkip('checkin', t('check-in'))} />
        : <p className="muted small">{t('Check-in set aside for today.')} <button className="btn-link" onClick={() => toggleSkip('checkin', t('check-in'))}>{t('Bring back')}</button></p>}

      <section aria-labelledby="routines-h" className="stack-sm full">
        <div className="section-head"><h2 id="routines-h">{t('Routines')}</h2><span className="muted small">{t('flexible — skip or shorten any day')}</span></div>
        {(['morning', 'evening'] as const).map((time) => {
          const list = routines.filter((r) => (r.routineTime ?? 'morning') === time)
          return (
            <div key={time} className="stack-sm full">
              <h3 className="label">{time === 'morning' ? t('☀️ Morning') : t('🌙 Evening')}</h3>
              {list.map((r) => skipped.has(r.id)
                ? <p key={r.id} className="muted small">{t('{title} — set aside for today.', { title: r.title })} <button className="btn-link" onClick={() => toggleSkip(r.id, r.title)}>{t('Bring back')}</button></p>
                : <RoutineCard key={r.id} r={r} day={day} onTick={(s) => tickRoutine(r.id, s)} patch={patch} onSkip={() => toggleSkip(r.id, r.title)} quiet={settings.quiet} />)}
              {!list.length && <button className="btn" onClick={() => addRoutine(time)}>{time === 'morning' ? t('＋ Morning routine') : t('＋ Evening routine')}</button>}
            </div>
          )
        })}
      </section>

      <Habits habits={habits} today={today} skipped={skipped} onSkip={toggleSkip} quiet={settings.quiet} updateItem={updateItem} createItem={createItem} openItem={openItem} />

      {goals.length > 0 && (
        <section aria-labelledby="goals-h" className="stack-sm full">
          <div className="section-head"><h2 id="goals-h">{t('Goals')}</h2><a className="btn-link small" href="#/modules/life" onClick={() => sessionStorage.setItem('clh.life-tab', 'goals')}>{t('All goals')}</a></div>
          <ul className="list">
            {goals.slice(0, 3).map((g) => {
              const s = (g.steps ?? []).find((x) => !x.done)
              return (
                <li key={g.id} className="row">
                  {s && <button className="check" aria-label={t('Mark “{title}” done', { title: s.text })} onClick={() => {
                    const before = g.steps ?? []
                    updateItem(g.id, { steps: before.map((x) => x.id === s.id ? { ...x, done: true } : x) })
                    showToast(t('Nice — marked done'), () => updateItem(g.id, { steps: before }))
                  }} />}
                  <button className="row-main" onClick={() => openItem(g.id)}><span className="row-text">
                    <span className="row-title">{s ? s.text : t('Add a first small step')}</span>
                    <span className="row-meta">{g.title}</span>
                  </span></button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function CheckInCard({ day, patch, onSkip }: { day: DayPlan; patch: (p: Partial<DayPlan>) => Promise<void>; onSkip: () => void }) {
  const c = day.checkin ?? {}
  const done = hasCheckin(c) || !!day.rest
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(c.note ?? '')
  const set = (p: Partial<CheckIn>) => patch({ checkin: { ...(day.checkin ?? {}), ...p } })
  useAutosave([note], () => set({ note: note.trim() ? note : undefined }))

  if (!open) {
    const summary = SCALES.map((s) => (c[s.id] ? `${s.label}: ${scaleWord(s.id, c[s.id])}` : '')).filter(Boolean)
    if (day.rest) summary.push(t('rest day 🌿'))
    return (
      <section className="card stack-sm" aria-labelledby="ci-h">
        <h2 id="ci-h" className="label">{t('Check-in')} <span className="muted">· {t('optional')}</span></h2>
        <p>{done ? summary.join(' · ') || t('Checked in') : t('How are you today? Four quick questions at most.')}</p>
        <div className="row-actions">
          <button className="btn" onClick={() => setOpen(true)}>{done ? t('Change') : t('Check in')}</button>
          {!done && <button className="btn-link" onClick={onSkip}>{t('Not today')}</button>}
        </div>
      </section>
    )
  }
  return (
    <section className="card stack-sm" aria-labelledby="ci-h">
      <h2 id="ci-h" className="label">{t('Check-in')} <span className="muted">· {t('skip anything you like')}</span></h2>
      {SCALES.map((s) => (
        <fieldset key={s.id} className="scale">
          <legend className="row-title">{s.label}</legend>
          <div className="chips">
            {s.words.map((w, n) => (
              <button key={w} type="button" className={`chip${c[s.id] === n + 1 ? ' on' : ''}`} aria-pressed={c[s.id] === n + 1}
                onClick={() => set({ [s.id]: c[s.id] === n + 1 ? undefined : n + 1 })}>{w}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <label className="field full">
        <span className="row-title">{t('What would help today?')}</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('e.g. a walk, an early night, asking for help')} />
      </label>
      <button type="button" className={`chip${day.rest ? ' on' : ''}`} aria-pressed={!!day.rest} onClick={() => patch({ rest: !day.rest })}>{t('🌿 Today is a rest day')}</button>
      <p className="muted small">{t('Only for you. Nothing is scored, and skipping is always fine.')}</p>
      <button className="btn primary" onClick={() => setOpen(false)}>{t('Done')}</button>
    </section>
  )
}

/** In the short version, only the first two steps. */
function visibleSteps(r: Item, day: DayPlan) {
  const steps = r.steps ?? []
  return day.short?.includes(r.id) ? steps.slice(0, 2) : steps
}

function RoutineCard({ r, day, onTick, patch, onSkip, quiet }: { r: Item; day: DayPlan; onTick: (stepId: string) => void; patch: (p: Partial<DayPlan>) => Promise<void>; onSkip: () => void; quiet: boolean }) {
  const { openItem } = useStore()
  const done = new Set(day.routines?.[r.id] ?? [])
  const steps = visibleSteps(r, day)
  const isShort = !!day.short?.includes(r.id)
  const n = steps.filter((s) => done.has(s.id)).length
  return (
    <div className="card stack-sm full">
      <div className="section-head full">
        <button className="btn-link strong" onClick={() => openItem(r.id)}>{r.title}</button>
        {!quiet && steps.length > 0 && <span className="muted small">{n === steps.length ? t('all done 🌿') : t('{n} of {total}', { n, total: steps.length })}</span>}
      </div>
      {steps.length ? (
        <ul className="plain-ul stack-tight full">
          {steps.map((s) => (
            <li key={s.id} className={`tick-row${done.has(s.id) ? ' is-done' : ''}`}>
              <button className={`check${done.has(s.id) ? ' on' : ''}`} aria-pressed={done.has(s.id)} aria-label={s.text} onClick={() => onTick(s.id)}>{done.has(s.id) ? '✓' : ''}</button>
              <span className="row-title">{s.text}</span>
            </li>
          ))}
        </ul>
      ) : <p className="muted small">{t('No steps yet. Tap the name to add a few.')}</p>}
      <div className="row-actions">
        {(r.steps?.length ?? 0) > 2 && <button className="btn-link" onClick={() => patch({ short: isShort ? (day.short ?? []).filter((x) => x !== r.id) : [...(day.short ?? []), r.id] })}>{isShort ? t('Full version') : t('Short version today')}</button>}
        <button className="btn-link" onClick={onSkip}>{t('Skip today')}</button>
      </div>
    </div>
  )
}

const HABIT_IDEAS = ['Drink water', 'Short walk', 'Stretch', 'Read a little', 'Rest', 'Fresh air']

function Habits({ habits, today, skipped, onSkip, quiet, updateItem, createItem, openItem }: {
  habits: Item[]; today: string; skipped: Set<string>; onSkip: (id: string, label: string) => void; quiet: boolean
  updateItem: (id: string, p: Partial<Item>) => Promise<void>; createItem: ReturnType<typeof useStore>['createItem']; openItem: (id: string) => void
}) {
  const [text, setText] = useState('')
  const week = new Set(periodDays('week', weekStart(today)))
  const shown = habits.filter((h) => !skipped.has(h.id))
  const aside = habits.filter((h) => skipped.has(h.id))
  const add = (title: string) => createItem({ place: 'rhythm', kind: 'habit', title, practiceDays: [] })
  return (
    <section aria-labelledby="habits-h" className="stack-sm full">
      <div className="section-head"><h2 id="habits-h">{t('Habits')}</h2><span className="muted small">{t('whenever it fits — no streaks')}</span></div>
      {shown.length > 0 && (
        <ul className="list full">
          {shown.map((h) => {
            const doneToday = (h.practiceDays ?? []).includes(today)
            const n = (h.practiceDays ?? []).filter((d) => week.has(d)).length
            return (
              <li key={h.id} className={`row${doneToday ? ' is-done' : ''}`}>
                <button className={`check${doneToday ? ' on' : ''}`} aria-pressed={doneToday} aria-label={h.title}
                  onClick={() => updateItem(h.id, { practiceDays: doneToday ? (h.practiceDays ?? []).filter((d) => d !== today) : [...(h.practiceDays ?? []), today] })}>{doneToday ? '✓' : ''}</button>
                <button className="row-main" onClick={() => openItem(h.id)}><span className="row-text">
                  <span className="row-title">{h.title}</span>
                  {!quiet && n > 0 && <span className="row-meta">{tn(n, 'once this week', '{n} times this week')}</span>}
                </span></button>
                {!doneToday && <button className="icon-btn small" aria-label={t('Not today: {title}', { title: h.title })} title={t('Not today')} onClick={() => onSkip(h.id, h.title)}><Icon name="close" size={18} /></button>}
              </li>
            )
          })}
        </ul>
      )}
      {aside.length > 0 && <p className="muted small">{tn(aside.length, '{n} habit set aside for today.', '{n} habits set aside for today.')} <button className="btn-link" onClick={() => aside.forEach((h) => onSkip(h.id, h.title))}>{t('Bring back')}</button></p>}
      <form className="inline-form full" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await add(text.trim()); setText('') }}>
        <input className="input" placeholder={t('A small habit, e.g. drink water')} aria-label={t('Add a habit')} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>{t('Add')}</button>
      </form>
      {!habits.length && (
        <div className="chips">{HABIT_IDEAS.map((h) => t(h)).map((h) => <button key={h} className="chip" onClick={() => add(h)}>{h}</button>)}</div>
      )}
    </section>
  )
}

/* ---------- Reflect ---------- */

function ReflectTab() {
  const { items, days, settings } = useStore()
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [pastOpen, setPastOpen] = useState(false)
  const start = periodStart(period)
  const reflections = items.filter((i) => i.place === 'rhythm' && i.kind === 'reflection')
  const current = reflections.find((r) => r.period === period && r.date === start)
  const past = reflections.filter((r) => r.period === period && r.date !== start && r.answers?.some((a) => a?.trim())).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const facts = periodFacts(periodDays(period, start), days, items.filter((i) => i.place === 'rhythm' && i.kind === 'habit'))
  const when = period === 'week' ? t('Week of {date}', { date: fmtDay(start, { day: 'numeric', month: 'long' }) }) : fmtDay(start, { month: 'long', year: 'numeric' })
  return (
    <>
      <div className="segmented wide" role="radiogroup" aria-label={t('Reflection')}>
        <button role="radio" aria-checked={period === 'week'} className={period === 'week' ? 'on' : ''} onClick={() => setPeriod('week')}>{t('This week')}</button>
        <button role="radio" aria-checked={period === 'month'} className={period === 'month' ? 'on' : ''} onClick={() => setPeriod('month')}>{t('This month')}</button>
      </div>
      <p className="muted small">{when} · {t('Answer one, all or none. It saves as you type.')}</p>
      {!settings.quiet && (facts.checkins > 0 || facts.rest > 0 || facts.habits.length > 0) && (
        <p className="soft-note-box small">
          {[facts.checkins ? tn(facts.checkins, '{n} check-in', '{n} check-ins') : '', facts.rest ? tn(facts.rest, '{n} rest day', '{n} rest days') : '', ...facts.habits.map((h) => `${h.title} ${h.n}×`)].filter(Boolean).join(' · ')}
        </p>
      )}
      <ReflectionForm key={`${period}-${start}`} period={period} start={start} existing={current} />
      {past.length > 0 && (
        <>
          <button className="disclosure" aria-expanded={pastOpen} onClick={() => setPastOpen(!pastOpen)}>{t('Earlier reflections ({n})', { n: past.length })} <span aria-hidden="true">{pastOpen ? '▴' : '▾'}</span></button>
          {pastOpen && past.map((r) => (
            <article key={r.id} className="card stack-sm">
              <h3 className="label">{r.period === 'week' ? t('Week of {date}', { date: fmtDay(r.date!, { day: 'numeric', month: 'long' }) }) : fmtDay(r.date!, { month: 'long', year: 'numeric' })}</h3>
              {reflectionQuestions(r.period).map((q, n) => r.answers?.[n]?.trim() ? <p key={n}><span className="muted small">{q}</span><br />{r.answers[n]}</p> : null)}
            </article>
          ))}
        </>
      )}
    </>
  )
}

function ReflectionForm({ period, start, existing }: { period: 'week' | 'month'; start: string; existing?: Item }) {
  const { createItem, updateItem } = useStore()
  const qs = reflectionQuestions(period)
  const [answers, setAnswers] = useState<string[]>(() => qs.map((_, n) => existing?.answers?.[n] ?? ''))
  const [id, setId] = useState(existing?.id)
  // Save first: the reflection is created on the first word typed, never before.
  useAutosave([answers], async () => {
    if (!answers.some((a) => a.trim()) && !id) return
    if (id) await updateItem(id, { answers })
    else {
      const title = period === 'week' ? t('Week reflection · {date}', { date: fmtDay(start, { day: 'numeric', month: 'short' }) }) : t('Month reflection · {date}', { date: fmtDay(start, { month: 'long', year: 'numeric' }) })
      const r = await createItem({ place: 'rhythm', kind: 'reflection', period, date: start, title, answers })
      setId(r.id)
    }
  })
  return (
    <div className="card stack-sm">
      {qs.map((q, n) => (
        <label key={n} className="field full">
          <span className="row-title">{q}</span>
          <textarea className="input" rows={2} value={answers[n]} onChange={(e) => setAnswers(answers.map((a, k) => k === n ? e.target.value : a))} />
        </label>
      ))}
    </div>
  )
}

/* ---------- Insights (only on request) ---------- */

function InsightsTab() {
  const { items, days, settings } = useStore()
  const [shown, setShown] = useState(false)
  const habits = items.filter((i) => i.place === 'rhythm' && i.kind === 'habit')
  const reflections = items.filter((i) => i.place === 'rhythm' && i.kind === 'reflection')
  if (!shown) {
    return (
      <div className="card stack-sm">
        <p>{t('Insights appear only when you ask. They describe what you entered — nothing more, and never a score.')}</p>
        <button className="btn primary" onClick={() => setShown(true)}>{t('Show my patterns (last 4 weeks)')}</button>
      </div>
    )
  }
  const ins = computeInsights(days, habits, 28, locale())
  const coach = () => {
    sessionStorage.setItem(AI_CONTEXT, JSON.stringify({ label: t('My check-ins and latest reflection (last 2 weeks)'), text: coachingText(days, reflections) }))
    location.hash = '#/modules/ai'
  }
  return (
    <>
      {ins.checkins === 0 ? (
        <div className="empty"><p>{t('No check-ins in the last 4 weeks — and that’s fine. Patterns show up after a few check-ins.')}</p></div>
      ) : (
        <>
          <RhythmCalendar days={days} />
          <section className="card stack-sm" aria-labelledby="ins-h">
            <h2 id="ins-h" className="label">{t('Last {n} check-ins', { n: ins.recent.length })}</h2>
            <ul className="plain-ul stack-tight full insight-list">
              {ins.recent.map((r) => (
                <li key={r.date}>
                  <span className="muted small">{fmtDay(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                  <span>{SCALES.map((s) => (r[s.id] ? `${s.label}: ${scaleWord(s.id, r[s.id])}` : '')).filter(Boolean).join(' · ')}{r.rest ? ` · ${t('rest day 🌿')}` : ''}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card stack-sm" aria-labelledby="pat-h">
            <h2 id="pat-h" className="label">{t('What stands out')}</h2>
            <ul className="plain-ul stack-tight">
              {ins.brighterDay && <li>{t('Your energy tended to be a bit higher on {day}.', { day: ins.brighterDay })}</li>}
              {ins.habitLinks.map((h) => <li key={h.title}>{h.withIt > h.without ? t('On days with “{title}”, your energy was often a bit higher.', { title: h.title }) : t('On days with “{title}”, your energy was often a bit lower — maybe it costs energy, or you chose it on heavy days.', { title: h.title })}</li>)}
              {ins.restDays > 0 && <li>{tn(ins.restDays, 'You took {n} rest day. Rest counts.', 'You took {n} rest days. Rest counts.')}</li>}
              {!ins.brighterDay && !ins.habitLinks.length && !ins.restDays && <li className="muted">{t('Nothing clear yet. A few more check-ins help — only if you feel like it.')}</li>}
            </ul>
            <p className="muted small">{t('These are only patterns in what you entered: not a judgement, not a diagnosis.')}</p>
          </section>
        </>
      )}
      {settings.aiEnabled
        ? <button className="btn" onClick={coach}>{t('✨ Gentle coaching with Personal AI')}</button>
        : <p className="muted small">{t('Optional: gentle AI coaching is available once you turn on Personal AI in Settings.')}</p>}
      <button className="btn-link" onClick={() => setShown(false)}>{t('Hide insights')}</button>
    </>
  )
}
