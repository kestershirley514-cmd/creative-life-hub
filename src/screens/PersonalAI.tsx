import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'
import { searchItems } from '../data/search'
import { placeInfo } from '../data/modules'
import { uid } from '../data/db'
import type { Item } from '../data/types'
import { AI_MODELS, AI_PRESELECT, AI_TASKS, AiError, MAX_CHARS, MAX_ITEMS, aiKey, askClaude, buildPrompt, copyText, toStepLines, type AiTask } from '../ai/assistant'


export function PersonalAI() {
  const { settings } = useStore()
  if (!settings.aiEnabled) {
    return (
      <div className="stack">
        <PageHeader title="✨ Personal AI" back="#/modules" />
        <div className="card stack-sm">
          <p><strong>Personal AI is off.</strong> That's the default, and everything else in the app works without it.</p>
          <p className="muted small">When you turn it on, it only runs when you press a button. You choose which notes to include, and you see exactly what would be sent — and to whom — before anything leaves this device. Photos, files and links are never included.</p>
          <a className="btn" href="#/settings#ai">Turn on in Settings</a>
        </div>
      </div>
    )
  }
  return <Assistant />
}

function Assistant() {
  const { settings, items, updateItem, createItem, showToast, openItem } = useStore()
  const [task, setTask] = useState<AiTask>('steps')
  const [question, setQuestion] = useState('')
  const [picked, setPicked] = useState<string[]>(() => {
    const id = sessionStorage.getItem(AI_PRESELECT)
    sessionStorage.removeItem(AI_PRESELECT)
    return id ? [id] : []
  })
  const [query, setQuery] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<{ text: string; task: AiTask; itemIds: string[] } | null>(null)
  const [error, setError] = useState('')
  const answerRef = useRef<HTMLHeadingElement>(null)
  // When an answer arrives, bring it into view and move focus there (screen readers announce it).
  useEffect(() => { if (answer) { answerRef.current?.scrollIntoView({ block: 'start' }); answerRef.current?.focus() } }, [answer])

  const info = AI_TASKS.find((t) => t.id === task)!
  const isClaude = settings.aiProvider === 'claude'
  const hasKey = !!aiKey.get()
  const online = typeof navigator === 'undefined' || navigator.onLine
  const max = info.maxItems ?? MAX_ITEMS
  const pickable = items.filter((i) => i.kind !== 'list')
  const pickedItems = picked.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i)
  const prompt = buildPrompt(task, question, pickedItems)
  const chars = prompt.system.length + prompt.user.length
  const tooBig = chars > MAX_CHARS
  const results = query.trim() ? searchItems(pickable, query).filter((i) => !picked.includes(i.id)).slice(0, 6) : []
  const recent = !query.trim() ? pickable.filter((i) => !picked.includes(i.id)).slice(0, 4) : []

  const blocker =
    !pickedItems.length && task !== 'ask' ? 'Pick something for the AI to look at.'
    : info.needsQuestion && !question.trim() ? 'Type your question first.'
    : pickedItems.length > max ? (max === 1 ? 'For small steps, pick just one thing.' : `Pick at most ${max} things.`)
    : tooBig ? 'That is a lot of text. Pick fewer or shorter notes — nothing gets cut off silently.'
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
      setError(err instanceof AiError ? err.message : 'Something went wrong. Nothing was changed in your notes.')
    } finally { setBusy(false) }
  }

  async function copyOut() {
    try {
      await navigator.clipboard.writeText(copyText(prompt))
      showToast('Copied. Paste it into any AI chat you already use.')
      setReviewing(false)
    } catch { setError('Copying was blocked by the browser. You can select the text and copy it by hand.') }
  }

  const target = answer?.task === 'steps' ? items.find((i) => i.id === answer.itemIds[0]) : undefined
  function addSteps() {
    if (!answer || !target) return
    const before = target.steps ?? []
    const added = toStepLines(answer.text).map((text) => ({ id: uid(), text, done: false, from: 'ai' }))
    updateItem(target.id, { steps: [...before, ...added] })
    showToast(`Added ${added.length} steps to “${target.title}”`, () => updateItem(target.id, { steps: before }))
  }
  async function saveNote() {
    if (!answer) return
    const label = AI_TASKS.find((t) => t.id === answer.task)!.label
    const first = items.find((i) => i.id === answer.itemIds[0])
    await createItem({ place: 'brain', kind: 'note', title: `${label}${first ? ` – ${first.title}` : ''}`, notes: answer.text, tags: ['ai'] })
    showToast('Saved as a note in My Second Brain')
  }

  return (
    <div className="stack">
      <PageHeader title="✨ Personal AI" back="#/modules" />
      <p className="muted small">
        {isClaude ? <>Uses <strong>Claude by Anthropic</strong> with your own key. Nothing is sent until you check it and press Send.</>
          : <>Copy &amp; paste mode: nothing is sent anywhere. You copy the text into an AI chat you already use.</>}
      </p>

      <fieldset className="card stack-sm ai-tasks">
        <legend className="label">1. What would help?</legend>
        <div className="chips" role="radiogroup" aria-label="What would help?">
          {AI_TASKS.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={task === t.id} className={`chip${task === t.id ? ' on' : ''}`}
              onClick={() => { setTask(t.id); if (t.maxItems === 1) setPicked((p) => p.slice(0, 1)) }}>{t.label}</button>
          ))}
        </div>
        <p className="muted small">{info.hint}</p>
      </fieldset>

      <section className="card stack-sm">
        <h2 className="label" id="pick-h">2. {task === 'ask' ? 'Include notes (optional)' : max === 1 ? 'Pick one thing' : `Pick up to ${max} things`}</h2>
        {pickedItems.length > 0 && (
          <ul className="plain-ul stack-tight" aria-label="Included">
            {pickedItems.map((i) => (
              <li key={i.id} className="picked-item">
                <span className="grow"><span className="row-title">{i.title}</span><span className="row-meta">{placeInfo(i.place).icon} {placeInfo(i.place).name}</span></span>
                <button className="icon-btn small" aria-label={`Leave out ${i.title}`} onClick={() => setPicked((p) => p.filter((x) => x !== i.id))}><Icon name="close" size={18} /></button>
              </li>
            ))}
          </ul>
        )}
        {pickedItems.length < max && (
          <>
            <input className="input" type="search" placeholder="Search your notes…" aria-label="Search notes to include" value={query} onChange={(e) => setQuery(e.target.value)} />
            {(results.length > 0 || recent.length > 0) && (
              <ul className="plain-ul pick-list" aria-label={query ? 'Matches' : 'Recent'}>
                {(query ? results : recent).map((i) => (
                  <li key={i.id}><button className="pick-btn" onClick={() => pick(i.id)}>
                    <span aria-hidden="true">＋</span> <span className="grow">{i.title}</span> <span className="row-meta">{placeInfo(i.place).name}</span>
                  </button></li>
                ))}
              </ul>
            )}
            {query && !results.length && <p className="muted small">Nothing found for “{query}”.</p>}
          </>
        )}
      </section>

      <label className="card field">
        <span className="label">3. {info.needsQuestion ? 'Your question' : 'Anything to add? (optional)'}</span>
        <textarea className="input" rows={3} value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder={info.needsQuestion ? 'e.g. What should I pack that I might forget?' : 'e.g. Keep it simple, I have 20 minutes'} />
      </label>

      {blocker ? <p className="muted small" role="status">{blocker}</p> : null}
      <button className="btn primary" disabled={!!blocker} onClick={() => { setError(''); setReviewing(true) }}>
        Review what will be {isClaude ? 'sent' : 'copied'}
      </button>

      {error && !reviewing && <p className="soft-note-box" role="alert">{error}</p>}

      {answer && (
        <section className="card stack-sm ai-answer" aria-labelledby="ans-h">
          <h2 className="label" id="ans-h" ref={answerRef} tabIndex={-1}>Answer</h2>
          <div className="ai-text">{answer.text}</div>
          <p className="muted small">Written by AI — it can be wrong. Nothing is saved unless you choose.</p>
          <div className="row-actions">
            {answer.task === 'steps' && target && <button className="btn primary" onClick={addSteps}>Add as steps to “{target.title}”</button>}
            <button className="btn" onClick={saveNote}>Save as note</button>
            <button className="btn" onClick={() => navigator.clipboard.writeText(answer.text).then(() => showToast('Copied'), () => {})}>Copy</button>
            {target && <button className="btn-link" onClick={() => openItem(target.id)}>Open “{target.title}”</button>}
            <button className="btn-link muted" onClick={() => setAnswer(null)}>Clear</button>
          </div>
        </section>
      )}

      <Sheet open={reviewing} onClose={() => !busy && setReviewing(false)} label="Check before sending">
        <div className="stack-sm">
          <h2>{isClaude ? 'Check before sending' : 'Check before copying'}</h2>
          {isClaude ? (
            <dl className="ai-facts">
              <dt>Sent to</dt><dd>Claude by Anthropic (api.anthropic.com), directly from this device</dd>
              <dt>Model</dt><dd>{AI_MODELS.find((m) => m.id === settings.aiModel)?.label}</dd>
              <dt>Paid by</dt><dd>Your own Anthropic account — each request may cost a little</dd>
              <dt>Includes</dt><dd>{pickedItems.length ? `${pickedItems.length} ${pickedItems.length === 1 ? 'note' : 'notes'}` : 'No notes'}, {chars.toLocaleString()} characters. No photos, files or links.</dd>
            </dl>
          ) : (
            <p className="muted small">Nothing is sent. This text goes to your clipboard; you decide where to paste it.</p>
          )}
          <p className="label">Exactly this text:</p>
          <pre className="ai-preview" tabIndex={0} aria-label="Text that will be sent">{prompt.user}</pre>
          <details className="small">
            <summary>Instructions sent with it</summary>
            <p className="muted">{prompt.system}</p>
          </details>
          {error && <p className="soft-note-box" role="alert">{error}</p>}
          {isClaude && !hasKey && <p className="soft-note-box" role="alert">Add your API key in Settings → Personal AI first.</p>}
          {isClaude && hasKey && !online && <p className="soft-note-box" role="status">You're offline. Try again when you're connected — or switch to Copy &amp; paste in Settings.</p>}
          <div className="row-actions">
            {isClaude
              ? <button className="btn primary" disabled={busy || !hasKey || !online} onClick={send}>{busy ? 'Waiting for Claude…' : 'Send to Claude'}</button>
              : <button className="btn primary" onClick={copyOut}>Copy text</button>}
            <button className="btn" disabled={busy} onClick={() => setReviewing(false)}>Cancel</button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}
