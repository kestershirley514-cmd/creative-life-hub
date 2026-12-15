import { locale, t, tn } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'
import { searchItems } from '../data/search'
import { placeInfo } from '../data/modules'
import { uid } from '../data/db'
import type { Item } from '../data/types'
import { AI_CONTEXT, type AiContext, AI_MODELS, AI_PRESELECT, AI_TASKS, AiError, MAX_CHARS, MAX_ITEMS, aiKey, askClaude, buildPrompt, copyText, toStepLines, type AiTask } from '../ai/assistant'


export function PersonalAI() {
  const { settings } = useStore()
  if (!settings.aiEnabled) {
    return (
      <div className="stack">
        <PageHeader title={t("✨ Personal AI")} back="#/modules" art="ai" />
        <div className="card stack-sm">
          <p><strong>{t("Personal AI is off.")}</strong> {t("That's the default, and everything else in the app works without it.")}</p>
          <p className="muted small">{t("When you turn it on, it only runs when you press a button. You choose which notes to include, and you see exactly what would be sent — and to whom — before anything leaves this device. Photos, files and links are never included.")}</p>
          <a className="btn" href="#/settings#ai">{t("Turn on in Settings")}</a>
        </div>
      </div>
    )
  }
  return <Assistant />
}

function Assistant() {
  const { settings, items, updateItem, createItem, showToast, openItem } = useStore()
  const [question, setQuestion] = useState('')
  const [picked, setPicked] = useState<string[]>(() => {
    const id = sessionStorage.getItem(AI_PRESELECT)
    sessionStorage.removeItem(AI_PRESELECT)
    return id ? [id] : []
  })
  // Context handed over by My Rhythm (check-ins, reflections). Shown below and removable; sent only after review.
  const [context, setContext] = useState<AiContext | null>(() => {
    try { const raw = sessionStorage.getItem(AI_CONTEXT); sessionStorage.removeItem(AI_CONTEXT); return raw ? JSON.parse(raw) as AiContext : null } catch { return null }
  })
  const [task, setTask] = useState<AiTask>(() => (context ? 'coach' : 'steps'))
  const [query, setQuery] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<{ text: string; task: AiTask; itemIds: string[] } | null>(null)
  const [error, setError] = useState('')
  const answerRef = useRef<HTMLHeadingElement>(null)
  // When an answer arrives, bring it into view and move focus there (screen readers announce it).
  useEffect(() => { if (answer) { answerRef.current?.scrollIntoView({ block: 'start' }); answerRef.current?.focus() } }, [answer])

  const info = AI_TASKS.find((tk) => tk.id === task)!
  const isClaude = settings.aiProvider === 'claude'
  const hasKey = !!aiKey.get()
  const online = typeof navigator === 'undefined' || navigator.onLine
  const max = info.maxItems ?? MAX_ITEMS
  const pickable = items.filter((i) => i.kind !== 'list')
  const pickedItems = picked.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i)
  const prompt = buildPrompt(task, question, pickedItems, context)
  const chars = prompt.system.length + prompt.user.length
  const tooBig = chars > MAX_CHARS
  const results = query.trim() ? searchItems(pickable, query).filter((i) => !picked.includes(i.id)).slice(0, 6) : []
  const recent = !query.trim() ? pickable.filter((i) => !picked.includes(i.id)).slice(0, 4) : []

  const blocker =
    !pickedItems.length && !context && task !== 'ask' ? t('Pick something for the AI to look at.')
    : info.needsQuestion && !question.trim() ? t('Type your question first.')
    : pickedItems.length > max ? (max === 1 ? t('For small steps, pick just one thing.') : t('Pick at most {max} things.', { max }))
    : tooBig ? t('That is a lot of text. Pick fewer or shorter notes — nothing gets cut off silently.')
    : ''

  const pick = (id: string) => {
    setPicked((p) => (max === 1 ? [id] : p.length >= max ? p : [...p, id]))
    setQuery('')
  }

  async function send() {
    setError(''); setBusy(true)
    try {
      const text = await askClaude(aiKey.get(), settings.aiModel, prompt)
      setAnswer({ text, task, itemIds: pickedItems.map((i) => i.id) })
      setReviewing(false)
    } catch (err) {
      setError(err instanceof AiError ? err.message : t("Something went wrong. Nothing was changed in your notes."))
    } finally { setBusy(false) }
  }

  async function copyOut() {
    try {
      await navigator.clipboard.writeText(copyText(prompt))
      showToast(t("Copied. Paste it into any AI chat you already use."))
      setReviewing(false)
    } catch { setError(t("Copying was blocked by the browser. You can select the text and copy it by hand.")) }
  }

  const target = answer?.task === 'steps' ? items.find((i) => i.id === answer.itemIds[0]) : undefined
  function addSteps() {
    if (!answer || !target) return
    const before = target.steps ?? []
    const added = toStepLines(answer.text).map((text) => ({ id: uid(), text, done: false, from: 'ai' }))
    updateItem(target.id, { steps: [...before, ...added] })
    showToast(t("Added {length} steps to “{title}”", { length: added.length, title: target.title }), () => updateItem(target.id, { steps: before }))
  }
  async function saveNote() {
    if (!answer) return
    const label = AI_TASKS.find((tk) => tk.id === answer.task)!.label
    const first = items.find((i) => i.id === answer.itemIds[0])
    await createItem({ place: 'brain', kind: 'note', title: `${label}${first ? ` – ${first.title}` : ''}`, notes: answer.text, tags: ['ai'] })
    showToast(t("Saved as a note in My Second Brain"))
  }

  return (
    <div className="stack">
      <PageHeader title={t("✨ Personal AI")} back="#/modules" art="ai" />
      <p className="muted small">
        {isClaude ? <>{t("Uses")} <strong>{t("Claude by Anthropic")}</strong> {t("with your own key. Nothing is sent until you check it and press Send.")}</>
          : <>{t("Copy & paste mode: nothing is sent anywhere. You copy the text into an AI chat you already use.")}</>}
      </p>

      <fieldset className="card stack-sm ai-tasks">
        <legend className="label">{t("1. What would help?")}</legend>
        <div className="chips" role="radiogroup" aria-label={t("What would help?")}>
          {AI_TASKS.map((tk) => (
            <button key={tk.id} type="button" role="radio" aria-checked={task === tk.id} className={`chip${task === tk.id ? ' on' : ''}`}
              onClick={() => { setTask(tk.id); if (tk.maxItems === 1) setPicked((p) => p.slice(0, 1)) }}>{tk.label}</button>
          ))}
        </div>
        <p className="muted small">{info.hint}</p>
      </fieldset>

      <section className="card stack-sm">
        <h2 className="label" id="pick-h">2. {task === 'ask' ? t("Include notes (optional)") : max === 1 ? t("Pick one thing") : t("Pick up to {max} things", { max })}</h2>
        {context && (
          <div className="picked-item">
            <span className="grow"><span className="row-title">{context.label}</span><span className="row-meta">{t("🌤️ My Rhythm — only what you entered")}</span></span>
            <button className="icon-btn small" aria-label={t("Leave out {title}", { title: context.label })} onClick={() => setContext(null)}><Icon name="close" size={18} /></button>
          </div>
        )}
        {pickedItems.length > 0 && (
          <ul className="plain-ul stack-tight" aria-label={t("Included")}>
            {pickedItems.map((i) => (
              <li key={i.id} className="picked-item">
                <span className="grow"><span className="row-title">{i.title}</span><span className="row-meta">{placeInfo(i.place).icon} {placeInfo(i.place).name}</span></span>
                <button className="icon-btn small" aria-label={t("Leave out {title}", { title: i.title })} onClick={() => setPicked((p) => p.filter((x) => x !== i.id))}><Icon name="close" size={18} /></button>
              </li>
            ))}
          </ul>
        )}
        {pickedItems.length < max && (
          <>
            <input className="input" type="search" placeholder={t("Search your notes…")} aria-label={t("Search notes to include")} value={query} onChange={(e) => setQuery(e.target.value)} />
            {(results.length > 0 || recent.length > 0) && (
              <ul className="plain-ul pick-list" aria-label={query ? t("Matches") : t("Recent")}>
                {(query ? results : recent).map((i) => (
                  <li key={i.id}><button className="pick-btn" onClick={() => pick(i.id)}>
                    <span aria-hidden="true">＋</span> <span className="grow">{i.title}</span> <span className="row-meta">{placeInfo(i.place).name}</span>
                  </button></li>
                ))}
              </ul>
            )}
            {query && !results.length && <p className="muted small">{t("Nothing found for “")}{query}”.</p>}
          </>
        )}
      </section>

      <label className="card field">
        <span className="label">3. {info.needsQuestion ? t("Your question") : t("Anything to add? (optional)")}</span>
        <textarea className="input" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder={info.needsQuestion ? t("e.g. What should I pack that I might forget?") : t("e.g. Keep it simple, I have 20 minutes")} />
      </label>

      {blocker ? <p className="muted small" role="status">{blocker}</p> : null}
      <button className="btn primary" disabled={!!blocker} onClick={() => { setError(''); setReviewing(true) }}>
        {isClaude ? t("Review what will be sent") : t("Review what will be copied")}
      </button>

      {error && !reviewing && <p className="soft-note-box" role="alert">{error}</p>}

      {answer && (
        <section className="card stack-sm ai-answer" aria-labelledby="ans-h">
          <h2 className="label" id="ans-h" ref={answerRef} tabIndex={-1}>{t("Answer")}</h2>
          <div className="ai-text">{answer.text}</div>
          <p className="muted small">{t("Written by AI — it can be wrong. Nothing is saved unless you choose.")}</p>
          <div className="row-actions">
            {answer.task === 'steps' && target && <button className="btn primary" onClick={addSteps}>{t("Add as steps to “")}{target.title}”</button>}
            <button className="btn" onClick={saveNote}>{t("Save as note")}</button>
            <button className="btn" onClick={() => navigator.clipboard.writeText(answer.text).then(() => showToast(t("Copied")), () => {})}>{t("Copy")}</button>
            {target && <button className="btn-link" onClick={() => openItem(target.id)}>{t("Open “")}{target.title}”</button>}
            <button className="btn-link muted" onClick={() => setAnswer(null)}>{t("Clear")}</button>
          </div>
        </section>
      )}

      <Sheet open={reviewing} onClose={() => !busy && setReviewing(false)} label={t("Check before sending")}>
        <div className="stack-sm">
          <h2>{isClaude ? t("Check before sending") : t("Check before copying")}</h2>
          {isClaude ? (
            <dl className="ai-facts">
              <dt>{t("Sent to")}</dt><dd>{t("Claude by Anthropic (api.anthropic.com), directly from this device")}</dd>
              <dt>{t("Model")}</dt><dd>{AI_MODELS.find((m) => m.id === settings.aiModel)?.label}</dd>
              <dt>{t("Paid by")}</dt><dd>{t("Your own Anthropic account — each request may cost a little")}</dd>
              <dt>{t("Includes")}</dt><dd>{context && <>{context.label}, </>}{pickedItems.length ? tn(pickedItems.length, '{n} note', '{n} notes') : t("No notes")}, {chars.toLocaleString(locale())} {t("characters. No photos, files or links.")}</dd>
            </dl>
          ) : (
            <p className="muted small">{t("Nothing is sent. This text goes to your clipboard; you decide where to paste it.")}</p>
          )}
          <p className="label">{t("Exactly this text:")}</p>
          <pre className="ai-preview" tabIndex={0} aria-label={t("Text that will be sent")}>{prompt.user}</pre>
          <details className="small">
            <summary>{t("Instructions sent with it")}</summary>
            <p className="muted">{prompt.system}</p>
          </details>
          {error && <p className="soft-note-box" role="alert">{error}</p>}
          {isClaude && !hasKey && <p className="soft-note-box" role="alert">{t("Add your API key in Settings → Personal AI first.")}</p>}
          {isClaude && hasKey && !online && <p className="soft-note-box" role="status">{t("You're offline. Try again when you're connected — or switch to Copy & paste in Settings.")}</p>}
          <div className="row-actions">
            {isClaude
              ? <button className="btn primary" disabled={busy || !hasKey || !online} onClick={send}>{busy ? t("Waiting for Claude…") : t("Send to Claude")}</button>
              : <button className="btn primary" onClick={copyOut}>{t("Copy text")}</button>}
            <button className="btn" disabled={busy} onClick={() => setReviewing(false)}>{t("Cancel")}</button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
