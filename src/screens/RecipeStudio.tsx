import { t } from '../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { PhotoGrid } from '../components/Photos'
import { useMedia } from '../components/Thumb'
import { TagEditor } from '../components/TagEditor'
import { domain } from '../components/ItemRow'
import { Icon } from '../components/Icon'
import { todayKey, uid } from '../data/db'
import { addDays, fmtDay, parseDay } from '../data/dates'
import { scaleLine, toLines } from '../data/recipes'
import { searchItems } from '../data/search'
import { go } from '../state/router'
import { useAutosave } from '../state/autosave'
import type { Item, Step } from '../data/types'

const isRecipe = (i: Item) => i.place === 'recipe' && i.kind === 'recipe'

/** The one shopping list. Created the first time something is added. */
function useShopping() {
  const { items, createItem, updateItem } = useStore()
  const list = items.find((i) => i.place === 'recipe' && i.kind === 'list')
  const listRef = useRef(list)
  listRef.current = list
  const save = async (fn: (cur: Step[]) => Step[]) => {
    const cur = listRef.current
    if (cur) await updateItem(cur.id, { steps: fn(cur.steps ?? []) })
    else listRef.current = await createItem({ place: 'recipe', kind: 'list', title: t('Shopping list'), steps: fn([]) })
  }
  const add = async (lines: string[], from?: string) => {
    let added = 0
    await save((cur) => {
      const have = new Set(cur.filter((s) => !s.done).map((s) => s.text.toLowerCase()))
      const fresh = lines.filter((l) => !have.has(l.toLowerCase()))
      added = fresh.length
      return [...cur, ...fresh.map((text) => ({ id: uid(), text, done: false, from }))]
    })
    return added
  }
  return { list, steps: list?.steps ?? [], save, add }
}

function RecipeThumb({ r }: { r: Item }) {
  const m = useMedia(r.mediaIds?.[0] ?? '', true)
  return <span className="recipe-thumb">{r.mediaIds?.[0] && m ? <img src={m.url} alt="" /> : <span aria-hidden="true">🍝</span>}</span>
}

type Tab = 'recipes' | 'week' | 'shopping'
const TAB_KEY = 'clh.recipe-tab'

export function RecipeStudio() {
  const { steps } = useShopping()
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem(TAB_KEY) as Tab) ?? 'recipes')
  const pick = (tk: Tab) => { setTab(tk); sessionStorage.setItem(TAB_KEY, tk) }
  const open = steps.filter((s) => !s.done).length
  return (
    <div className="stack">
      <PageHeader title={t("🍝 Recipe Studio")} back="#/modules" art="recipe" />
      <div className="tabs" role="tablist" aria-label={t("Recipe Studio")}>
        {([['recipes', t('Recipes')], ['week', t('Week plan')], ['shopping', `${t('Shopping')}${open ? ` (${open})` : ''}`]] as [Tab, string][]).map(([tk, l]) => (
          <button key={tk} role="tab" id={`tab-${tk}`} aria-selected={tab === tk} aria-controls="recipe-panel" className={tab === tk ? 'on' : ''} onClick={() => pick(tk)}>{l}</button>
        ))}
      </div>
      <div id="recipe-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'recipes' && <RecipesTab />}
        {tab === 'week' && <WeekTab />}
        {tab === 'shopping' && <ShoppingTab />}
      </div>
    </div>
  )
}

function RecipesTab() {
  const { items, createItem, updateItem, openItem } = useStore()
  const [q, setQ] = useState('')
  const [fav, setFav] = useState(false)
  const [tag, setTag] = useState<string | null>(null)
  const recipes = items.filter((i) => isRecipe(i) && i.status !== 'done')
  const tags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags ?? []))].sort(), [recipes])
  let shown = recipes.filter((r) => (!fav || r.favorite) && (!tag || r.tags?.includes(tag)))
  shown = q.trim() ? searchItems(shown, q) : [...shown].sort((a, b) => a.title.localeCompare(b.title))
  const saved = items.filter((i) => i.place === 'recipe' && !['recipe', 'list'].includes(i.kind) && i.status === 'active')

  const newRecipe = async () => {
    const r = await createItem({ place: 'recipe', kind: 'recipe', title: t('New recipe'), servings: 4 })
    go(`/modules/recipe/r/${r.id}/edit`)
  }

  return (
    <div className="stack">
      <button className="btn primary" onClick={newRecipe}><Icon name="plus" size={18} /> {t("New recipe")}</button>
      {recipes.length > 0 && (
        <>
          <label className="sr-only" htmlFor="recipe-search">{t("Search recipes")}</label>
          <input id="recipe-search" type="search" className="input pill" placeholder={t("Search recipes or ingredients")} value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips">
            <button className={`chip${fav ? ' on' : ''}`} aria-pressed={fav} onClick={() => setFav(!fav)}>{t("♥ Favourites")}</button>
            {tags.map((tk) => <button key={tk} className={`chip${tag === tk ? ' on' : ''}`} aria-pressed={tag === tk} onClick={() => setTag(tag === tk ? null : tk)}>#{tk}</button>)}
          </div>
        </>
      )}
      {recipes.length === 0 ? (
        <div className="empty"><p>{t("No recipes yet. Start with one you already love making.")}</p></div>
      ) : shown.length === 0 ? (
        <div className="empty"><p>{t("Nothing matches. Try another word, or clear the filters.")}</p></div>
      ) : (
        <ul className="list">
          {shown.map((r) => (
            <li key={r.id} className="row">
              <a className="row-main" href={`#/modules/recipe/r/${r.id}`}>
                <RecipeThumb r={r} />
                <span className="row-text">
                  <span className="row-title">{r.title}{r.favorite && <span className="fav" aria-label={t("favourite")}> ♥</span>}</span>
                  <span className="row-meta">{[r.duration, r.ingredients?.length ? `${r.ingredients.length} ingredients` : null].filter(Boolean).join(' · ') || t("Recipe")}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {saved.length > 0 && (
        <section className="stack-tight">
          <h2 className="label">{t("Saved ideas")}</h2>
          <ul className="list">
            {saved.map((i) => (
              <li key={i.id} className="row">
                <button className="row-main" onClick={() => openItem(i.id)}>
                  <span className="row-text"><span className="row-title">{i.title}</span>{i.url && <span className="row-meta">{domain(i.url)}</span>}</span>
                </button>
                <button className="btn small-btn" onClick={async () => { await updateItem(i.id, { kind: 'recipe', servings: 4 }); go(`/modules/recipe/r/${i.id}/edit`) }}>{t("Make recipe")}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

const monday = (d: string) => { const x = parseDay(d); return addDays(d, -((x.getDay() + 6) % 7)) }

function WeekTab() {
  const { items, meals, setMeal, showToast } = useStore()
  const { add } = useShopping()
  const [offset, setOffset] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const [text, setText] = useState('')
  const start = addDays(monday(todayKey()), offset * 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const recipes = items.filter(isRecipe).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || a.title.localeCompare(b.title))
  const title = (d: string) => {
    const m = meals[d]
    if (!m) return null
    if (m.recipeId) return items.find((i) => i.id === m.recipeId)?.title ?? m.text ?? 'A recipe'
    return m.text ?? null
  }
  const planned = days.map((d) => meals[d]?.recipeId).filter((x): x is string => !!x).map((id) => items.find((i) => i.id === id)).filter((r): r is Item => !!r)
  const today = todayKey()

  return (
    <div className="stack">
      <div className="week-nav">
        <button className="icon-btn" aria-label={t("Previous week")} onClick={() => setOffset(offset - 1)}><Icon name="back" /></button>
        <span className="row-title">{offset === 0 ? t("This week") : offset === 1 ? t("Next week") : t("Week of {v1}", { v1: fmtDay(start, { day: 'numeric', month: 'short' }) })}</span>
        <button className="icon-btn flip" aria-label={t("Next week")} onClick={() => setOffset(offset + 1)}><Icon name="back" /></button>
      </div>
      <ul className="week">
        {days.map((d) => {
          const tk = title(d)
          return (
            <li key={d} className={d === today ? 'is-today' : ''}>
              <span className="week-day">{fmtDay(d, { weekday: 'short', day: 'numeric' })}{d === today && <span className="sr-only"> {t("(today)")}</span>}</span>
              {editing === d ? (
                <div className="week-edit">
                  <form className="inline-form" onSubmit={async (e) => { e.preventDefault(); if (text.trim()) { await setMeal(d, { text: text.trim() }); setEditing(null) } }}>
                    <input autoFocus className="input" placeholder={t("e.g. Leftovers, pizza night")} aria-label={t("Dinner on {v1}", { v1: fmtDay(d) })} value={text} onChange={(e) => setText(e.target.value)} />
                    <button className="btn" type="submit" disabled={!text.trim()}>{t("Save")}</button>
                  </form>
                  {recipes.length > 0 && (
                    <div className="chips">
                      {recipes.slice(0, 12).map((r) => <button key={r.id} className="chip" onClick={async () => { await setMeal(d, { recipeId: r.id }); setEditing(null) }}>{r.favorite ? '♥ ' : ''}{r.title}</button>)}
                    </div>
                  )}
                  <div className="row-flex">
                    {tk && <button className="btn-link muted" onClick={async () => { await setMeal(d, null); setEditing(null) }}>{t("Clear this day")}</button>}
                    <button className="btn-link muted" onClick={() => setEditing(null)}>{t("Cancel")}</button>
                  </div>
                </div>
              ) : (
                <button className={`week-meal${tk ? '' : ' empty-meal'}`} onClick={() => { setEditing(d); setText(meals[d]?.text ?? '') }}>
                  {tk ?? t("Nothing planned")}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {planned.length > 0 && (
        <button className="btn" onClick={async () => {
          let n = 0
          for (const r of planned) n += await add(r.ingredients ?? [], r.title)
          showToast(n ? t("Added {n} ingredients to your shopping list", { n }) : t("Everything is already on your list"))
        }}>{t("🛒 Add this week's ingredients to shopping")}</button>
      )}
      <p className="muted small">{t("Plan as much or as little as you like. Empty days are fine.")}</p>
    </div>
  )
}

function ShoppingTab() {
  const { steps, save, add } = useShopping()
  const { showToast } = useStore()
  const [text, setText] = useState('')
  const open = steps.filter((s) => !s.done)
  const done = steps.filter((s) => s.done)
  const row = (s: Step) => (
    <li key={s.id}>
      <label>
        <input type="checkbox" checked={s.done} onChange={() => save((cur) => cur.map((x) => x.id === s.id ? { ...x, done: !x.done } : x))} />
        <span className={s.done ? 'struck' : ''}>{s.text}{s.from && <span className="muted small"> · {s.from}</span>}</span>
      </label>
      <button className="icon-btn small" aria-label={t("Remove {text}", { text: s.text })} onClick={() => save((cur) => cur.filter((x) => x.id !== s.id))}>×</button>
    </li>
  )
  return (
    <div className="stack">
      <form className="inline-form" onSubmit={async (e) => { e.preventDefault(); if (!text.trim()) return; await add(toLines(text.replace(/,\s*/g, '\n'))); setText('') }}>
        <input className="input" placeholder={t("Add items (commas for several)")} aria-label={t("Add to shopping list")} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn" type="submit" disabled={!text.trim()}>{t("Add")}</button>
      </form>
      {steps.length === 0 ? <div className="empty"><p>{t("Your shopping list is empty. Add items here, or from a recipe.")}</p></div> : (
        <>
          {open.length > 0 ? <ul className="steps card">{open.map(row)}</ul> : <p className="muted">{t("All done — nice. 🌿")}</p>}
          {done.length > 0 && (
            <>
              <ul className="steps card faded">{done.map(row)}</ul>
              <button className="btn-link muted" onClick={() => {
                let before: Step[] = []
                save((cur) => { before = cur; return cur.filter((s) => !s.done) })
                showToast(t("Cleared {length} ticked", { length: done.length }), () => save(() => before))
              }}>{t("Clear ticked (")}{done.length})</button>
            </>
          )}
        </>
      )}
    </div>
  )
}

/* ---------- One recipe ---------- */
export function RecipeView({ id, edit }: { id: string; edit: boolean }) {
  const { items } = useStore()
  const r = items.find((i) => i.id === id && isRecipe(i))
  if (!r) {
    return (
      <div className="stack">
        <PageHeader title={t("Recipe")} back="#/modules/recipe" />
        <div className="empty"><p>{t("This recipe isn't here anymore.")}</p><a className="btn" href="#/modules/recipe">{t("Back to recipes")}</a></div>
      </div>
    )
  }
  return edit ? <RecipeEdit key={r.id} r={r} /> : <RecipeRead key={r.id} r={r} />
}

function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const get = () => navigator.wakeLock.request('screen').then((l) => { if (alive) lock = l; else l.release() }).catch(() => {})
    get()
    const vis = () => { if (document.visibilityState === 'visible') get() }
    document.addEventListener('visibilitychange', vis)
    return () => { alive = false; lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', vis) }
  }, [on])
}

function RecipeRead({ r }: { r: Item }) {
  const { updateItem, showToast, setMeal, meals } = useStore()
  const { add } = useShopping()
  const base = r.servings ?? 4
  // Follows the saved number until you change it here (scaling is just for this view).
  const [chosen, setServings] = useState<number | null>(null)
  const servings = chosen ?? base
  const [got, setGot] = useState<Set<number>>(new Set())
  const [stepAt, setStepAt] = useState<number | null>(null)
  const [awake, setAwake] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  useWakeLock(awake)
  const factor = servings / base
  const lines = (r.ingredients ?? []).map((l) => scaleLine(l, factor))
  const nextDays = Array.from({ length: 7 }, (_, i) => addDays(todayKey(), i))
  return (
    <div className="stack">
      <PageHeader title={r.title} back="#/modules/recipe">
        <a className="btn-link" href={`#/modules/recipe/r/${r.id}/edit`}>{t("Edit")}</a>
      </PageHeader>
      <PhotoGrid ids={r.mediaIds ?? []} limit={3} title={r.title} />
      <div className="row-flex recipe-meta">
        {r.duration && <span className="muted">⏱ {r.duration}</span>}
        <span className="servings" role="group" aria-label={t("Servings")}>
          <button className="icon-btn small" aria-label={t("Fewer servings")} disabled={servings <= 1} onClick={() => setServings(servings - 1)}>−</button>
          <span aria-live="polite">{servings} {servings === 1 ? t("serving") : t("servings")}</span>
          <button className="icon-btn small" aria-label={t("More servings")} onClick={() => setServings(servings + 1)}>+</button>
        </span>
        <button className="btn-link" aria-pressed={!!r.favorite} onClick={() => updateItem(r.id, { favorite: !r.favorite })}>{r.favorite ? t("♥ Favourite") : t("♡ Favourite")}</button>
      </div>
      {r.url && <a className="link-out" href={r.url} target="_blank" rel="noopener noreferrer">🔗 {domain(r.url)} {t("— original recipe")}</a>}

      <section className="card stack-sm" aria-labelledby="ing-h">
        <h2 id="ing-h">{t("Ingredients")}</h2>
        {lines.length ? (
          <ul className="steps full-w">
            {lines.map((l, i) => (
              <li key={i}><label>
                <input type="checkbox" checked={got.has(i)} onChange={() => { const n = new Set(got); if (n.has(i)) n.delete(i); else n.add(i); setGot(n) }} />
                <span className={got.has(i) ? 'struck' : ''}>{l}</span>
              </label></li>
            ))}
          </ul>
        ) : <p className="muted">{t("No ingredients yet.")} <a href={`#/modules/recipe/r/${r.id}/edit`}>{t("Add them")}</a>.</p>}
        {lines.length > 0 && (
          <button className="btn" onClick={async () => {
            const n = await add(lines, r.title)
            showToast(n ? t("Added {n} to your shopping list", { n }) : t("Already on your shopping list"))
          }}>{t("🛒 Add to shopping list")}</button>
        )}
      </section>

      {(r.method?.length ?? 0) > 0 && (
        <section className="card stack-sm" aria-labelledby="meth-h">
          <h2 id="meth-h">{t("Method")}</h2>
          <ol className="method">
            {r.method!.map((m, i) => (
              <li key={i} className={stepAt === i ? 'current' : stepAt != null && i < stepAt ? 'past' : ''}>
                <button onClick={() => setStepAt(stepAt === i ? null : i)} aria-current={stepAt === i ? 'step' : undefined}>
                  <span className="step-n" aria-hidden="true">{i + 1}</span><span>{m}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="muted small">{t("Tap the step you're on — it stays highlighted.")}</p>
          {'wakeLock' in navigator && (
            <label className="check-line small"><input type="checkbox" checked={awake} onChange={(e) => setAwake(e.target.checked)} /> {t("Keep the screen on while cooking")}</label>
          )}
        </section>
      )}

      {r.notes && <section className="card"><h2 className="label">{t("Notes")}</h2><p className="pre">{r.notes}</p></section>}

      <button className="disclosure" aria-expanded={planOpen} onClick={() => setPlanOpen(!planOpen)}>
        {t("Plan this for dinner")} <span aria-hidden="true">{planOpen ? '▴' : '▾'}</span>
      </button>
      {planOpen && (
        <div className="chips">
          {nextDays.map((d) => (
            <button key={d} className={`chip${meals[d]?.recipeId === r.id ? ' on' : ''}`} onClick={async () => {
              await setMeal(d, { recipeId: r.id })
              showToast(t("Planned for {v1}", { v1: fmtDay(d, { weekday: 'long' }) }))
            }}>{d === todayKey() ? t("Today") : fmtDay(d, { weekday: 'short', day: 'numeric' })}</button>
          ))}
        </div>
      )}
    </div>
  )
}

function RecipeEdit({ r }: { r: Item }) {
  const { updateItem, attachFiles, removeMedia, deleteItem } = useStore()
  const [title, setTitle] = useState(r.title)
  const [duration, setDuration] = useState(r.duration ?? '')
  const [servings, setServings] = useState(String(r.servings ?? 4))
  const [ingredients, setIngredients] = useState((r.ingredients ?? []).join('\n'))
  const [method, setMethod] = useState((r.method ?? []).join('\n'))
  const [notes, setNotes] = useState(r.notes ?? '')
  const [url, setUrl] = useState(r.url ?? '')
  const photo = useRef<HTMLInputElement>(null)
  useAutosave([title, duration, servings, ingredients, method, notes, url], () => {
    const s = parseInt(servings, 10)
    updateItem(r.id, {
      title: title.trim() || t('Untitled recipe'), duration: duration.trim() || undefined,
      servings: s > 0 ? s : r.servings, ingredients: toLines(ingredients), method: toLines(method),
      notes: notes || undefined, url: url.trim() || undefined,
    })
  })

  return (
    <div className="stack">
      <PageHeader title={t("Edit recipe")} back={`#/modules/recipe/r/${r.id}`}>
        <a className="btn primary small-btn" href={`#/modules/recipe/r/${r.id}`}>{t("Done")}</a>
      </PageHeader>
      <label className="field"><span>{t("Name")}</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)}
          autoFocus={r.title === t('New recipe')} onFocus={(e) => { if (e.target.value === t('New recipe')) e.target.select() }} />
      </label>
      <div className="memory-meta">
        <label className="field compact"><span>{t("Time")}</span><input className="input" placeholder={t("e.g. 45 min")} value={duration} onChange={(e) => setDuration(e.target.value)} /></label>
        <label className="field compact"><span>{t("Servings")}</span><input className="input" inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value.replace(/\D/g, ''))} /></label>
      </div>
      <div className="field">
        <PhotoGrid ids={r.mediaIds ?? []} title={r.title} onRemove={(m) => removeMedia(r.id, m)} />
        <label className="btn small-btn">
          <Icon name="camera" size={18} /> {r.mediaIds?.length ? t("Add another photo") : t("Add a photo")}
          <input ref={photo} type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = [...(e.target.files ?? [])]; if (photo.current) photo.current.value = ''; await attachFiles(r.id, f) }} />
        </label>
      </div>
      <label className="field"><span>{t("Ingredients — one per line")}</span>
        <textarea className="input" rows={8} placeholder={t("400 g spaghetti\n2 cloves garlic\n1 tbsp olive oil")} value={ingredients} onChange={(e) => setIngredients(e.target.value)} />
      </label>
      <label className="field"><span>{t("Method — one step per line")}</span>
        <textarea className="input" rows={8} placeholder={t("Boil the pasta.\nFry the garlic gently.\nToss together.")} value={method} onChange={(e) => setMethod(e.target.value)} />
      </label>
      <p className="muted small">{t("Pasting a list? Bullets and numbers are tidied up for you.")}</p>
      <div className="field"><span>{t("Tags")}</span><TagEditor tags={r.tags ?? []} onChange={(tk) => updateItem(r.id, { tags: tk.length ? tk : undefined })} /></div>
      <label className="field"><span>{t("Notes (optional)")}</span><textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      <label className="field"><span>{t("Link to the original (optional)")}</span><input className="input" type="url" inputMode="url" placeholder={t("https://…")} value={url} onChange={(e) => setUrl(e.target.value)} /></label>
      <p className="hint">{t("Changes save automatically.")}</p>
      <button className="btn quiet-danger" onClick={async () => { await deleteItem(r.id); go('/modules/recipe') }}><Icon name="trash" size={18} /> {t("Delete recipe (you can undo)")}</button>
    </div>
  )
}
