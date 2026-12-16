import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { resolveLang, setLang, t } from '../i18n'
import { StudioArt } from './StudioArt'
import { useStore } from '../state/store'

/*
 * App lock with Face ID / Touch ID / device code, via the platform passkey (WebAuthn).
 * Everything stays on this device: there is no server. The passkey only proves "the owner
 * of this phone is here"; it is a door lock, not encryption of the stored data.
 * The settings live in localStorage (device-specific, never in a backup).
 */
const KEY = 'clh.lock'
export type LockCfg = { credId: string; recoveryHash: string; delay: number } // delay in minutes, 0 = immediately

export function lockCfg(): LockCfg | null {
  try { const v = localStorage.getItem(KEY); return v ? JSON.parse(v) as LockCfg : null } catch { return null }
}
function saveCfg(c: LockCfg | null) {
  if (c) localStorage.setItem(KEY, JSON.stringify(c)); else localStorage.removeItem(KEY)
  emit()
}

/* ---- tiny store for the locked state ---- */
let locked = !!lockCfg()
const subs = new Set<() => void>()
function emit() { subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
export function useLocked() { return useSyncExternalStore(subscribe, () => locked) }
export function useLockCfg(): LockCfg | null {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY))
  try { return raw ? JSON.parse(raw) as LockCfg : null } catch { return null }
}
export function lockNow() { if (lockCfg()) { locked = true; emit() } }
function unlock() { locked = false; emit() }

let hiddenAt = 0
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    const c = lockCfg()
    if (!c) return
    if (document.hidden) {
      hiddenAt = Date.now()
      if (c.delay === 0) lockNow() // also keeps content out of the app-switcher picture
    } else if (hiddenAt && Date.now() - hiddenAt >= c.delay * 60_000) lockNow()
  })
}

/* ---- WebAuthn helpers ---- */
const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n))
const toB64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
async function sha(s: string) { return toB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))) }
const normCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')

export async function lockSupported(): Promise<boolean> {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable() } catch { return false }
}

/** Creates the passkey (asks for Face ID). Call straight from a tap: iOS needs the gesture. */
export async function enableLock(delay = 1): Promise<string> {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: rand(32),
    rp: { name: 'Creative Life Hub' },
    user: { id: rand(16), name: 'Creative Life Hub', displayName: 'Creative Life Hub' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
    attestation: 'none', timeout: 60_000,
  } }) as PublicKeyCredential | null
  if (!cred) throw new Error('no credential')
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const raw = Array.from(rand(12), (b) => A[b % A.length]).join('')
  const code = raw.match(/.{4}/g)!.join('-')
  saveCfg({ credId: toB64(cred.rawId), recoveryHash: await sha(raw), delay })
  hiddenAt = 0
  return code
}
export function disableLock() { saveCfg(null); unlock() }
export function setLockDelay(delay: number) { const c = lockCfg(); if (c) saveCfg({ ...c, delay }) }

async function verify(): Promise<boolean> {
  const c = lockCfg()
  if (!c) return true
  const a = await navigator.credentials.get({ publicKey: {
    challenge: rand(32),
    allowCredentials: [{ type: 'public-key', id: fromB64(c.credId), transports: ['internal', 'hybrid'] }],
    userVerification: 'required', timeout: 60_000,
  } }) as PublicKeyCredential | null
  return !!a && toB64(a.rawId) === c.credId
}

/* ---- the lock screen ---- */
export function LockGate({ children }: { children: ReactNode }) {
  const isLocked = useLocked()
  // While locked, the app is not rendered at all (also not inside open sheets or dialogs).
  return isLocked ? <LockScreen /> : <>{children}</>
}

function LockScreen() {
  const { showToast, settings } = useStore()
  setLang(resolveLang(settings.language))
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [rec, setRec] = useState(false)
  const [code, setCode] = useState('')
  const tryUnlock = async (quiet = false) => {
    setBusy(true); setMsg('')
    try { if (await verify()) unlock(); else if (!quiet) setMsg(t('That did not work. Try again.')) }
    catch { if (!quiet) setMsg(t('That did not work. Try again, or use your recovery code.')) }
    finally { setBusy(false) }
  }
  // Ask once by itself on opening; if the phone wants a tap first, the button is right there.
  useEffect(() => {
    // Only while the app is actually on screen: locking happens as it goes to the background.
    if (!document.hidden) { void tryUnlock(true); return }
    const onShow = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', onShow); void tryUnlock(true) } }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
  const submitCode = async () => {
    const c = lockCfg()
    if (c && await sha(normCode(code)) === c.recoveryHash) {
      disableLock()
      showToast(t('Unlocked. The lock is now off — turn it on again in Settings when you like.'))
    } else setMsg(t('That code does not match. Check the letters and try again.'))
  }
  return (
    <main className="lock-screen" aria-labelledby="lock-h">
      <StudioArt id="backup" size={72} />
      <h1 id="lock-h">{t('Creative Life Hub is locked')}</h1>
      <p className="muted">{t('Your things are safe on this phone.')}</p>
      <button className="btn primary full" disabled={busy} onClick={() => tryUnlock()}>{busy ? t('One moment…') : t('Unlock with Face ID')}</button>
      <p role="status" className="small lock-msg">{msg}</p>
      {!rec ? (
        <button className="btn-link" onClick={() => setRec(true)}>{t('Face ID not working?')}</button>
      ) : (
        <form className="stack-sm lock-rec" onSubmit={(e) => { e.preventDefault(); void submitCode() }}>
          <label className="row-title" htmlFor="lock-code">{t('Recovery code')}</label>
          <p className="muted small">{t('The code you saved when you turned the lock on. It unlocks the app and turns the lock off.')}</p>
          <input id="lock-code" className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX" />
          <button className="btn" type="submit">{t('Unlock with code')}</button>
        </form>
      )}
    </main>
  )
}
