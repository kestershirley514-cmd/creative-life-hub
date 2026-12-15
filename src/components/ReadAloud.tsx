import { getLang, t } from '../i18n'
import { useEffect, useRef, useState } from 'react'

/**
 * Reads a session aloud with the device's own voice (Web Speech API).
 * Only starts when pressed, stops on leaving the page, and is labelled honestly as a computer voice.
 * Pauses between steps give room to breathe; the person can pause or stop at any time.
 */

/** '' = let the device pick its own default voice for the language (on iPhone: the Spoken Content choice). */
const VOICE_KEY = 'clh.tts-voice-v2'
const RATE_KEY = 'clh.tts-rate'
const PAUSE_KEY = 'clh.tts-pause'

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** Nicer voices first: the downloadable "enhanced/premium/natural" ones sound much warmer. */
const NICE = /(enhanced|premium|verbeterd|natural|neural)/i
const score = (v: SpeechSynthesisVoice) => (NICE.test(v.name) || NICE.test(v.voiceURI) ? 2 : 0) + (v.localService ? 1 : 0)
const region = (v: SpeechSynthesisVoice) => { const r = v.lang.split(/[-_]/)[1]?.toUpperCase(); return r ? ` (${r === 'BE' ? t('Flemish') : r})` : '' }
const voiceLabel = (v: SpeechSynthesisVoice) => `${v.name}${region(v)}${score(v) >= 2 ? ' ★' : ''}`

function useVoices(lang: string) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  useEffect(() => {
    if (!ttsSupported()) return
    const load = () => {
      const seen = new Set<string>()
      setVoices(speechSynthesis.getVoices()
        .filter((v) => v.lang.toLowerCase().startsWith(lang))
        .sort((a, b) => score(b) - score(a))
        // Some phones list the same voice twice; show each name once.
        .filter((v) => { const k = voiceLabel(v); if (seen.has(k)) return false; seen.add(k); return true }))
    }
    load()
    speechSynthesis.addEventListener?.('voiceschanged', load)
    return () => speechSynthesis.removeEventListener?.('voiceschanged', load)
  }, [lang])
  return voices
}

export function ReadAloud({ parts, pauseSeconds }: { parts: string[]; pauseSeconds: number }) {
  const lang = getLang()
  const voices = useVoices(lang)
  const [voiceName, setVoiceName] = useState(() => localStorage.getItem(VOICE_KEY) ?? '')
  const [rate, setRate] = useState(() => Number(localStorage.getItem(RATE_KEY)) || 0.85)
  const [pauseMul, setPauseMul] = useState(() => Number(localStorage.getItem(PAUSE_KEY)) || 1)
  const [state, setState] = useState<'idle' | 'speaking' | 'paused'>('idle')
  const [i, setI] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  const run = useRef(0)

  // Stop speaking when leaving the session.
  useEffect(() => () => { run.current++; window.clearTimeout(timer.current); if (ttsSupported()) speechSynthesis.cancel() }, [])

  if (!ttsSupported()) {
    return <p className="muted small">{t('Reading aloud isn’t available in this browser.')}</p>
  }

  const voice = voiceName ? voices.find((v) => v.voiceURI === voiceName) : undefined

  const speakFrom = (start: number) => {
    const myRun = ++run.current
    window.clearTimeout(timer.current)
    speechSynthesis.cancel()
    const step = (n: number) => {
      if (myRun !== run.current) return
      if (n >= parts.length) { setState('idle'); setI(0); return }
      setI(n)
      const u = new SpeechSynthesisUtterance(parts[n])
      u.lang = voice?.lang ?? (lang === 'nl' ? 'nl-NL' : 'en-GB')
      if (voice) u.voice = voice
      u.rate = rate
      u.pitch = 0.95
      u.onend = () => { if (myRun === run.current) timer.current = window.setTimeout(() => step(n + 1), (n === 0 ? 1.5 : pauseSeconds * pauseMul) * 1000) }
      u.onerror = () => { if (myRun === run.current) setState('idle') }
      speechSynthesis.speak(u)
    }
    setState('speaking')
    step(start)
  }
  // Pausing = stop now and remember where we were (more reliable than speechSynthesis.pause on phones).
  const pause = () => { run.current++; window.clearTimeout(timer.current); speechSynthesis.cancel(); setState('paused') }
  const stop = () => { run.current++; window.clearTimeout(timer.current); speechSynthesis.cancel(); setState('idle'); setI(0) }

  return (
    <section className="card stack-sm read-aloud" aria-labelledby="tts-h">
      <h2 id="tts-h" className="label">{t('🔈 Read aloud')}</h2>
      <p className="muted small">{t('With your device’s own computer voice — not a recording. It only starts when you press the button.')}</p>
      {state !== 'idle' && <p className="guide-text">{parts[i]}</p>}
      <div className="row-actions">
        {state === 'idle' && <button className="btn primary" onClick={() => speakFrom(0)}>{t('Read aloud')}</button>}
        {state === 'speaking' && <button className="btn primary" onClick={pause}>{t('Pause')}</button>}
        {state === 'paused' && <button className="btn primary" onClick={() => speakFrom(i)}>{t('Continue')}</button>}
        {state !== 'idle' && <button className="btn" onClick={stop}>{t('Stop')}</button>}
      </div>
      {state !== 'idle' && <p className="muted small">{t('Part {a} of {b}', { a: i + 1, b: parts.length })}</p>}
      <details className="tts-settings full">
        <summary>{t('Voice and pace')}</summary>
        <div className="stack-sm">
          {voices.length > 0 ? (
            <label className="field full"><span>{t('Voice')}</span>
              <select className="input" value={voice?.voiceURI ?? ''} onChange={(e) => { setVoiceName(e.target.value); localStorage.setItem(VOICE_KEY, e.target.value) }}>
                <option value="">{t('Device default voice')}</option>
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{voiceLabel(v)}</option>)}
              </select>
            </label>
          ) : <p className="muted small">{t('No Dutch voice found yet; the device will use its default voice.')}</p>}
          <label className="field full"><span>{t('Speaking pace')}</span>
            <input type="range" min={0.6} max={1.1} step={0.05} value={rate} aria-valuetext={rate < 0.8 ? t('slow') : rate > 0.95 ? t('normal') : t('calm')}
              onChange={(e) => { const v = Number(e.target.value); setRate(v); localStorage.setItem(RATE_KEY, String(v)) }} />
          </label>
          <label className="field full"><span>{t('Pauses between steps')}</span>
            <select className="input" value={pauseMul} onChange={(e) => { const v = Number(e.target.value); setPauseMul(v); localStorage.setItem(PAUSE_KEY, String(v)) }}>
              <option value={0.5}>{t('Short')}</option><option value={1}>{t('Normal')}</option><option value={1.6}>{t('Long')}</option>
            </select>
          </label>
          <p className="muted small">{t('Tip for iPhone: a warmer Dutch voice can be downloaded for free under Settings → Accessibility → Spoken Content → Voices. Voices marked ★ usually sound the most natural.')} {t('Downloaded voice not in the list? Choose “Device default voice”: the iPhone then uses the voice you set there, when it allows apps to.')}</p>
        </div>
      </details>
    </section>
  )
}

/** Seconds of quiet after each step, by kind of session. */
export const PAUSE_BY_TYPE: Record<string, number> = { breathing: 6, grounding: 7, focus: 5, kindness: 7, bodyscan: 9, meditation: 12, sleep: 12 }
