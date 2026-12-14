import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { MODULES, INBOX } from '../data/modules'
import type { CaptureKind, Place } from '../data/types'
import { Sheet } from './Sheet'
import { Icon } from './Icon'

const KINDS: { id: CaptureKind; label: string }[] = [
  { id: 'thought', label: 'Thought' },
  { id: 'task', label: 'Task' },
  { id: 'idea', label: 'Idea' },
  { id: 'link', label: 'Link' },
]

const DRAFT_KEY = 'clh.capture-draft'

export function QuickCapture() {
  const { captureOpen, closeCapture, capture, captureDefaultPlace, captureSeq } = useStore()
  const [text, setText] = useState(() => localStorage.getItem(DRAFT_KEY) ?? '')
  const [kind, setKind] = useState<CaptureKind>('thought')
  const [place, setPlace] = useState<Place>('inbox')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // Each time capture opens, start from the place it was opened in (set during render, so it's right from the first frame).
  const [seenSeq, setSeenSeq] = useState(captureSeq)
  if (seenSeq !== captureSeq) {
    setSeenSeq(captureSeq)
    setPlace(captureDefaultPlace)
  }

  useEffect(() => {
    // Focus after the dialog opens.
    // Cursor at the end, so a saved draft is never overwritten by the first key press.
    if (captureOpen) requestAnimationFrame(() => { const el = inputRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length) } })
  }, [captureOpen])

  // Draft is kept even if the sheet is closed by accident.
  useEffect(() => { localStorage.setItem(DRAFT_KEY, text) }, [text])

  const canSave = (text.trim().length > 0 || !!file) && !busy

  async function save() {
    if (!canSave) return
    setBusy(true)
    try {
      await capture({ text, kind: file ? 'photo' : kind, place, file })
      setText(''); setFile(null); setKind('thought')
      localStorage.removeItem(DRAFT_KEY)
      closeCapture()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={captureOpen} onClose={closeCapture} label="Quick capture">
      <div className="sheet-head">
        <h2>What's on your mind?</h2>
        <button className="icon-btn" aria-label="Close" onClick={closeCapture}><Icon name="close" /></button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); save() }}>
        <label className="sr-only" htmlFor="capture-text">Capture</label>
        <textarea
          id="capture-text"
          ref={inputRef}
          data-autofocus="true"
          className="input big"
          rows={3}
          placeholder="Type anything — sort it later"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); save() } }}
        />
        <div className="chips" role="radiogroup" aria-label="Type">
          {KINDS.map((k) => (
            <button type="button" key={k.id} role="radio" aria-checked={kind === k.id && !file}
              className={`chip${kind === k.id && !file ? ' on' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
          <label className={`chip${file ? ' on' : ''}`}>
            <Icon name="camera" size={18} /> {file ? 'Photo added' : 'Photo'}
            <input type="file" accept="image/*" className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <label className="field">
          <span>Save to</span>
          <select className="input" value={place} onChange={(e) => setPlace(e.target.value as Place)}>
            <option value="inbox">{INBOX.icon} Inbox (sort later)</option>
            {MODULES.filter((m) => m.id !== 'ai').map((m) => (
              <option key={m.id} value={m.id}>{m.icon} {m.name}</option>
            ))}
          </select>
        </label>
        <button className="btn primary full" type="submit" disabled={!canSave}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        {text && <p className="hint">Your draft is kept even if you close this.</p>}
      </form>
    </Sheet>
  )
}
