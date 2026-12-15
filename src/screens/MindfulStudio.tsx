import { t } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { Sheet } from '../components/Sheet'
import { Icon } from '../components/Icon'
import { formatBytes } from '../data/backup'
import { PAUSE_BY_TYPE, ReadAloud } from '../components/ReadAloud'
import { LENGTHS, LICENSE_CHOICES, MED_TYPES, SESSIONS, fmtTime, medType, sessionById, type BreathPhase, type Length, type Session } from '../data/mindful'
import type { Item, MedType } from '../data/types'

const NOTE_KEY = 'clh.mindful-note-hidden'

function useFavorites() {
  const { settings, updateSettings, showToast } = useStore()
  const favs = settings.mindfulFavorites ?? []
  const toggle = (id: string) => {
    const on = favs.includes(id)
    updateSettings({ mindfulFavorites: on ? favs.filter((x) => x !== id) : [...favs, id] })
    showToast(on ? t('Removed from favourites') : t('Saved as favourite'))
  }
  return { favs, toggle }
}

/** Own audio sessions (recordings or licensed files) stored on this device. */
const ownSessions = (items: Item[]) => items.filter((i) => i.place === 'mindful' && i.kind === 'meditation' && i.status !== 'done')

export function MindfulStudio() {
  const { items } = useStore()
  const { favs, toggle } = useFavorites()
  const [type, setType] = useState<MedType | 'all'>('all')
  const [len, setLen] = useState<Length | 'all'>('all')
  const [adding, setAdding] = useState(false)
  const [noteHidden, setNoteHidden] = useState(() => localStorage.getItem(NOTE_KEY) === '1')
  const own = ownSessions(items)
  type Row = { id: string; title: string; type: MedType; minutes: number; audio: boolean }
  const rows: Row[] = [
    ...own.map((i) => ({ id: i.id, title: i.title, type: i.medType ?? 'meditation', minutes: i.minutes ?? 0, audio: !!i.mediaIds?.length })),
    ...SESSIONS.map((s) => ({ id: s.id, title: s.title, type: s.type, minutes: s.minutes, audio: false })),
  ]
  const lenTest = LENGTHS.find((l) => l.id === len)?.test
  const shown = rows.filter((r) => (type === 'all' || r.type === type) && (!lenTest || (r.minutes > 0 && lenTest(r.minutes))))
  const favRows = rows.filter((r) => favs.includes(r.id))

  const row = (r: Row) => (
    <li key={r.id} className="row">
      <a className="row-main" href={`#/modules/mindful/s/${r.id}`}>
        <span className="med-icon" aria-hidden="true">{medType(r.type).icon}</span>
        <span className="row-text">
          <span className="row-title">{r.title}</span>
          <span className="row-meta">{medType(r.type).label}{r.minutes ? ` · ${t('about {n} min', { n: r.minutes })}` : ''}{r.audio ? ` · ${t('🎧 your audio')}` : ` · ${t('written')}`}</span>
        </span>
      </a>
      <button className="icon-btn small fav" aria-pressed={favs.includes(r.id)} aria-label={t('Favourite: {title}', { title: r.title })} onClick={() => toggle(r.id)}>{favs.includes(r.id) ? '♥' : '♡'}</button>
    </li>
  )

  return (
    <div className="stack mindful">
      <PageHeader title={t('🪷 Mindful Moments')} back="#/modules" art="mindful" />
      {!noteHidden && (
        <p className="soft-note-box small">
          {t('Everything here is optional. Stop or switch whenever you like, especially if something feels uncomfortable. This is a moment for yourself, not a treatment.')}
          {' '}<button className="btn-link" onClick={() => { localStorage.setItem(NOTE_KEY, '1'); setNoteHidden(true) }}>{t('Got it')}</button>
        </p>
      )}

      {favRows.length > 0 && type === 'all' && len === 'all' && (
        <section aria-labelledby="fav-h">
          <h2 id="fav-h" className="label">{t('♥ Favourites')}</h2>
          <ul className="list">{favRows.map(row)}</ul>
        </section>
      )}

      <section aria-labelledby="lib-h" className="stack-sm full">
        <h2 id="lib-h" className="label">{t('Choose a moment')}</h2>
        <div className="chips" role="group" aria-label={t('Kind')}>
          <button className={`chip${type === 'all' ? ' on' : ''}`} aria-pressed={type === 'all'} onClick={() => setType('all')}>{t('All')}</button>
          {MED_TYPES.map((m) => <button key={m.id} className={`chip${type === m.id ? ' on' : ''}`} aria-pressed={type === m.id} onClick={() => setType(type === m.id ? 'all' : m.id)}>{m.icon} {m.label}</button>)}
        </div>
        <div className="chips" role="group" aria-label={t('Length')}>
          {LENGTHS.map((l) => <button key={l.id} className={`chip small-chip${len === l.id ? ' on' : ''}`} aria-pressed={len === l.id} onClick={() => setLen(len === l.id ? 'all' : l.id)}>{l.label}</button>)}
        </div>
        {shown.length ? <ul className="list full">{shown.map(row)}</ul>
          : <div className="empty full"><p>{t('Nothing with this choice yet.')}</p><button className="btn" onClick={() => { setType('all'); setLen('all') }}>{t('Show all')}</button></div>}
      </section>

      <section aria-labelledby="own-h" className="card stack-sm">
        <h2 id="own-h" className="label">{t('🎧 Your own audio')}</h2>
        <p className="muted small">{t('Add a recording with a voice you like — your own, someone close to you, or audio you have a license for. It is stored only on this device and works offline.')}</p>
        <button className="btn" onClick={() => setAdding(true)}>{t('Add audio')}</button>
        <AudioStorage own={own} />
      </section>

      <Sheet open={adding} onClose={() => setAdding(false)} label={t('Add audio')}>
        <AddAudio onDone={() => setAdding(false)} />
      </Sheet>
    </div>
  )
}

function AudioStorage({ own }: { own: Item[] }) {
  const { getMedia, deleteItem } = useStore()
  const [sizes, setSizes] = useState<Record<string, number>>({})
  const key = own.map((i) => i.id + (i.mediaIds ?? []).join()).join('|')
  useEffect(() => {
    let live = true
    ;(async () => {
      const out: Record<string, number> = {}
      for (const i of own) for (const m of i.mediaIds ?? []) { const x = await getMedia(m); out[i.id] = (out[i.id] ?? 0) + (x?.blob.size ?? 0) }
      if (live) setSizes(out)
    })()
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const withAudio = own.filter((i) => i.mediaIds?.length)
  if (!withAudio.length) return null
  const total = Object.values(sizes).reduce((a, b) => a + b, 0)
  return (
    <div className="full stack-sm">
      <p className="small">{t('Audio on this device: {size}', { size: formatBytes(total) })}</p>
      <ul className="list full">
        {withAudio.map((i) => (
          <li key={i.id} className="row">
            <span className="row-main static"><span className="row-text"><span className="row-title">{i.title}</span><span className="row-meta">{formatBytes(sizes[i.id] ?? 0)}{i.audioLicense ? ` · ${i.audioLicense}` : ''}</span></span></span>
            <button className="icon-btn small" aria-label={t('Delete {title} from this device (you can undo)', { title: i.title })} onClick={() => deleteItem(i.id)}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AddAudio({ onDone }: { onDone: () => void }) {
  const { createItem, attachFiles, showToast } = useStore()
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [type, setType] = useState<MedType>('meditation')
  const [narrator, setNarrator] = useState('')
  const [license, setLicense] = useState(LICENSE_CHOICES[0])
  const [source, setSource] = useState('')
  const [notes, setNotes] = useState('')
  const [minutes, setMinutes] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pickFile = (f: File | null) => {
    setFile(f); setError('')
    if (!f) return
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
    const a = new Audio(); const url = URL.createObjectURL(f)
    a.preload = 'metadata'; a.src = url
    a.onloadedmetadata = () => { if (isFinite(a.duration)) setMinutes(Math.max(1, Math.round(a.duration / 60))); URL.revokeObjectURL(url) }
    a.onerror = () => { setError(t('This file can’t be played on this device. Try an MP3 or M4A file.')); URL.revokeObjectURL(url) }
  }

  async function save() {
    if (!file || error) return
    setBusy(true)
    try {
      const it = await createItem({ place: 'mindful', kind: 'meditation', title: title.trim() || t('My meditation'), medType: type, minutes: minutes || undefined, narrator: narrator.trim() || undefined,
        audioLicense: t(license), audioSource: source.trim() || undefined, notes: notes.trim() || undefined })
      await attachFiles(it.id, [file])
      showToast(t('Saved on this device — works offline'))
      onDone()
    } catch { setError(t('That could not be saved. Your earlier data is untouched — please try again.')) } finally { setBusy(false) }
  }

  return (
    <div className="stack-sm">
      <h2>{t('Add audio')}</h2>
      <label className="btn file-btn">
        {file ? t('Choose another file') : t('Choose an audio file')}
        <input type="file" accept="audio/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
      </label>
      {file && <p className="small">{file.name} · {formatBytes(file.size)}{minutes ? ` · ${t('about {n} min', { n: minutes })}` : ''}</p>}
      {error && <p className="soft-note-box" role="alert">{error}</p>}
      <label className="field full"><span>{t('Name')}</span><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field full"><span>{t('Kind')}</span>
        <select className="input" value={type} onChange={(e) => setType(e.target.value as MedType)}>{MED_TYPES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select>
      </label>
      <label className="field full"><span>{t('Voice (optional)')}</span><input className="input" value={narrator} onChange={(e) => setNarrator(e.target.value)} placeholder={t('e.g. me, my sister')} /></label>
      <label className="field full"><span>{t('License or permission')}</span>
        <select className="input" value={license} onChange={(e) => setLicense(e.target.value)}>{LICENSE_CHOICES.map((l) => <option key={l} value={l}>{t(l)}</option>)}</select>
      </label>
      <label className="field full"><span>{t('Source (optional)')}</span><input className="input" value={source} onChange={(e) => setSource(e.target.value)} placeholder={t('e.g. recorded at home, or the website you bought it from')} /></label>
      <label className="field full"><span>{t('Written version (optional)')}</span><textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('The text, for reading along or using without sound')} /></label>
      <p className="muted small">{t('Only add audio you made yourself, got permission for, or have a license for.')}</p>
      <div className="row-actions">
        <button className="btn primary" disabled={!file || !!error || busy} onClick={save}>{busy ? t('Saving…') : t('Save on this device')}</button>
        <button className="btn" onClick={onDone}>{t('Cancel')}</button>
      </div>
    </div>
  )
}

/* ---------- One session ---------- */

export function SessionView({ id }: { id: string }) {
  const { items } = useStore()
  const { favs, toggle } = useFavorites()
  const built = sessionById(id)
  const own = items.find((i) => i.id === id && i.kind === 'meditation')
  if (!built && !own) {
    return <div className="stack"><PageHeader title={t('🪷 Mindful Moments')} back="#/modules/mindful" /><div className="empty"><p>{t('This isn\'t here anymore.')}</p></div></div>
  }
  const title = built?.title ?? own!.title
  const type = built?.type ?? own!.medType
  const minutes = built?.minutes ?? own!.minutes
  return (
    <div className="stack mindful">
      <PageHeader title={title} back="#/modules/mindful" />
      <p className="muted small">{medType(type).icon} {medType(type).label}{minutes ? ` · ${t('about {n} min', { n: minutes })}` : ''} · <button className="btn-link" aria-pressed={favs.includes(id)} onClick={() => toggle(id)}>{favs.includes(id) ? t('♥ Favourite') : t('♡ Favourite')}</button></p>
      {built ? <BuiltIn s={built} /> : <OwnAudio item={own!} />}
      <Ambience />
      <a className="btn" href="#/modules/mindful">{t('Stop — back to Mindful Moments')}</a>
    </div>
  )
}

function BuiltIn({ s }: { s: Session }) {
  const [mode, setMode] = useState<'steps' | 'breath' | 'all'>(s.breath ? 'breath' : 'steps')
  return (
    <>
      <p>{s.intro}</p>
      <ReadAloud key={s.id} parts={[`${s.title}. ${s.intro}`, ...s.steps]} pauseSeconds={PAUSE_BY_TYPE[s.type] ?? 7} />
      <div className="segmented wide" role="radiogroup" aria-label={t('How to follow')}>
        {s.breath && <button role="radio" aria-checked={mode === 'breath'} className={mode === 'breath' ? 'on' : ''} onClick={() => setMode('breath')}>{t('Breathing guide')}</button>}
        <button role="radio" aria-checked={mode === 'steps'} className={mode === 'steps' ? 'on' : ''} onClick={() => setMode('steps')}>{t('Step by step')}</button>
        <button role="radio" aria-checked={mode === 'all'} className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>{t('Read all')}</button>
      </div>
      {mode === 'breath' && s.breath && <BreathGuide phases={s.breath} />}
      {mode === 'steps' && <StepGuide steps={s.steps} />}
      {mode === 'all' && <ol className="card guide-all">{s.steps.map((x, n) => <li key={n}>{x}</li>)}</ol>}
      <p className="muted small">{t('Written for this app. There is no recording of a human voice for this one — you can read it, let your device read it aloud, or add your own recording below the list.')}</p>
    </>
  )
}

/** One step at a time, at your own pace. No timer. */
function StepGuide({ steps }: { steps: string[] }) {
  const [i, setI] = useState(0)
  const last = i === steps.length - 1
  return (
    <section className="card guide" aria-live="polite">
      <p className="guide-text">{steps[i]}</p>
      <div className="row-actions">
        {i > 0 && <button className="btn" onClick={() => setI(i - 1)}>{t('‹ Previous')}</button>}
        {!last ? <button className="btn primary" onClick={() => setI(i + 1)}>{t('Next ›')}</button>
          : <p className="muted">{t('That was the last step. Stay as long as you like. 🌿')}</p>}
      </div>
      <p className="muted small">{t('Step {a} of {b}', { a: i + 1, b: steps.length })}</p>
    </section>
  )
}

/** A gentle breathing rhythm. Starts only when you press Start; stop any time. */
function BreathGuide({ phases }: { phases: BreathPhase[] }) {
  const [on, setOn] = useState(false)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!on) return
    const id = window.setTimeout(() => setN((x) => (x + 1) % phases.length), phases[n].seconds * 1000)
    return () => window.clearTimeout(id)
  }, [on, n, phases])
  const ph = phases[n]
  // Grow while breathing in, stay during a hold, shrink while breathing out.
  const lastMove = [...phases.slice(0, n + 1)].reverse().find((p) => p.kind !== 'hold')
  const grow = on && (lastMove?.kind === 'in' || (!lastMove && phases[phases.length - 1].kind === 'in'))
  return (
    <section className="card guide breath" aria-labelledby="breath-h">
      <h2 id="breath-h" className="sr-only">{t('Breathing guide')}</h2>
      <div className={`breath-circle${grow ? ' big' : ''}`} style={{ transitionDuration: `${ph.seconds}s` }} aria-hidden="true" />
      <p className="guide-text" aria-live="polite">{on ? ph.label : t('Press start when you are ready.')}</p>
      <p className="muted small">{phases.map((p) => `${p.label} ${p.seconds}`).join(' · ')}</p>
      <button className={`btn${on ? '' : ' primary'}`} onClick={() => { setOn(!on); setN(0) }}>{on ? t('Pause') : t('Start')}</button>
    </section>
  )
}

/** Simple, accessible player for audio stored on this device. */
function OwnAudio({ item }: { item: Item }) {
  const { getMedia } = useStore()
  const [url, setUrl] = useState<string | null>(null)
  const [missing, setMissing] = useState(false)
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)
  const [dur, setDur] = useState(0)
  const [vol, setVol] = useState(0.9)
  const [showText, setShowText] = useState(false)
  useEffect(() => {
    let u: string | null = null
    ;(async () => {
      const m = item.mediaIds?.[0] ? await getMedia(item.mediaIds[0]) : undefined
      if (!m) { setMissing(true); return }
      u = URL.createObjectURL(m.blob); setUrl(u)
    })()
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [item.mediaIds, getMedia])
  useEffect(() => { if (ref.current) ref.current.volume = vol }, [vol])
  const toggle = () => { const a = ref.current; if (!a) return; if (a.paused) a.play().catch(() => {}); else a.pause() }

  return (
    <>
      {missing ? <p className="soft-note-box">{t('The audio file isn’t on this device. You can still use the written version.')}</p> : (
        <section className="card stack-sm player" aria-label={t('Player')}>
          {url && <audio ref={ref} src={url} preload="metadata"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
            onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDur(e.currentTarget.duration)} />}
          <button className="btn primary play" onClick={toggle} disabled={!url} aria-pressed={playing}>{playing ? t('Pause') : t('Play')}</button>
          <label className="field full"><span>{t('Position')}</span>
            <input type="range" min={0} max={dur || 0} step={1} value={pos} disabled={!dur}
              aria-valuetext={t('{pos} of {dur}', { pos: fmtTime(pos), dur: fmtTime(dur) })}
              onChange={(e) => { const v = Number(e.target.value); if (ref.current) ref.current.currentTime = v; setPos(v) }} />
          </label>
          <p className="small">{fmtTime(pos)} / {fmtTime(dur)} · {t('{left} left', { left: fmtTime(dur - pos) })}</p>
          <label className="field full"><span>{t('Volume')}</span>
            <input type="range" min={0} max={1} step={0.05} value={vol} aria-valuetext={`${Math.round(vol * 100)}%`} onChange={(e) => setVol(Number(e.target.value))} />
          </label>
        </section>
      )}
      {(item.narrator || item.audioLicense || item.audioSource) && (
        <p className="muted small">{[item.narrator && t('Voice: {v}', { v: item.narrator }), item.audioLicense && t('License: {v}', { v: item.audioLicense }), item.audioSource && t('Source: {v}', { v: item.audioSource })].filter(Boolean).join(' · ')}</p>
      )}
      {item.notes && (
        <>
          <button className="disclosure" aria-expanded={showText} onClick={() => setShowText(!showText)}>{t('Written version')} <span aria-hidden="true">{showText ? '▴' : '▾'}</span></button>
          {showText && <div className="card ai-text">{item.notes}</div>}
          {missing && <ReadAloud parts={item.notes.split(/\n+/).map((x) => x.trim()).filter(Boolean)} pauseSeconds={PAUSE_BY_TYPE[item.medType ?? 'meditation'] ?? 7} />}
        </>
      )}
    </>
  )
}

/** Optional soft background sound, made on this device (no recording, nothing downloaded). Off until pressed. */
function Ambience() {
  const [on, setOn] = useState(false)
  const [vol, setVol] = useState(0.4)
  const ctx = useRef<{ ac: AudioContext; gain: GainNode } | null>(null)
  useEffect(() => () => { ctx.current?.ac.close() }, [])
  useEffect(() => { if (ctx.current) ctx.current.gain.gain.value = vol * 0.12 }, [vol])
  const toggle = async () => {
    if (on) { await ctx.current?.ac.close(); ctx.current = null; setOn(false); return }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ac = new AC()
    // Soft "brown" noise, like distant waves or wind.
    const buf = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate)
    const data = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < data.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; data[i] = last * 3.5 }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true
    const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700
    const gain = ac.createGain(); gain.gain.value = vol * 0.12
    src.connect(filter).connect(gain).connect(ac.destination); src.start()
    ctx.current = { ac, gain }; setOn(true)
  }
  return (
    <section className="card stack-sm" aria-labelledby="amb-h">
      <h2 id="amb-h" className="label">{t('Background sound (optional)')}</h2>
      <div className="row-actions">
        <button className="btn" aria-pressed={on} onClick={toggle}>{on ? t('Turn off soft sound') : t('Turn on soft sound')}</button>
      </div>
      {on && <label className="field full"><span>{t('Background volume')}</span><input type="range" min={0} max={1} step={0.05} value={vol} aria-valuetext={`${Math.round(vol * 100)}%`} onChange={(e) => setVol(Number(e.target.value))} /></label>}
    </section>
  )
}
