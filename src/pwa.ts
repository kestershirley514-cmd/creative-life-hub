import { registerSW } from 'virtual:pwa-register'

/**
 * Keeps the installed app up to date.
 * Phones often resume a home-screen app without reloading it, so we also look for a new version
 * each time the app comes back into view. When one is found, it is installed and the app reloads once
 * (everything is saved as you go, so nothing is lost).
 */
let reg: ServiceWorkerRegistration | undefined

export function startUpdates() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onRegisteredSW(_url, r) {
      reg = r
      // A version that was left waiting by an older app: let it take over now.
      r?.waiting?.postMessage({ type: 'SKIP_WAITING' })
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r?.update().catch(() => {}) })
    },
  })
  // When a new version takes control, reload once so the screen shows it (everything is saved as you go).
  let reloading = false
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return
    reloading = true
    window.location.reload()
  })
}

/** Look for a new version now. Resolves true when one is being installed (the app then reloads by itself). */
export async function checkForUpdate(): Promise<boolean> {
  if (!reg) return false
  await reg.update()
  if (reg.waiting) { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); return true }
  if (reg.installing) return true
  return new Promise((res) => {
    const done = (v: boolean) => { window.clearTimeout(to); res(v) }
    const to = window.setTimeout(() => done(false), 4000)
    reg!.addEventListener('updatefound', () => done(true), { once: true })
  })
}

export const buildTime = () => __BUILD_TIME__
