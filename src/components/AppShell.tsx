import { StudioArt, StudioBanner } from './StudioArt'
import { t } from '../i18n'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { useStore } from '../state/store'
import type { Route } from '../state/router'
import type { Place } from '../data/types'

const TABS = [
  { href: '#/', get label() { return t("Home") }, icon: 'home', match: ['home'] },
  { href: '#/modules', get label() { return t("Studios") }, icon: 'grid', match: ['modules', 'module', 'album', 'trip', 'room', 'recipe', 'goal'] },
  { href: '#/inbox', get label() { return t("Inbox") }, icon: 'inbox', match: ['inbox', 'later'] },
  { href: '#/settings', get label() { return t("Settings") }, icon: 'settings', match: ['settings', 'data'] },
]

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const { openCapture, saveState, settings } = useStore()
  const capturePlace: Place = route.name === 'module' ? (route.id as Place) : route.name === 'album' ? 'memory' : route.name === 'trip' ? 'travel' : route.name === 'room' ? 'interior' : route.name === 'recipe' ? 'recipe' : route.name === 'goal' ? 'learning' : 'inbox'
  return (
    <div className="shell">
      {/* Hash routing uses #/…: move focus instead of changing the address. */}
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView() }}>{t("Skip to content")}</a>
      <main id="main" className="main" tabIndex={-1}>{children}</main>

      <div className={`save-state${saveState === 'idle' ? ' hidden' : ''}`} aria-live="polite">
        {saveState === 'saving' ? t("Saving…") : saveState === 'saved' ? t("✓ Saved on this device") : saveState === 'error' ? t("Not saved — try again") : ''}
      </div>

      <button className="fab" aria-label={t("Quick capture")} title={t("Quick capture")} onClick={() => openCapture(capturePlace)}>
        <Icon name="plus" size={26} />
      </button>

      {!settings.focus && (
        <nav className="tabbar" aria-label={t("Main")}>
          {TABS.map((tk) => {
            const active = tk.match.includes(route.name)
            return (
              <a key={tk.href} href={tk.href} className={`tab${active ? ' on' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon name={tk.icon} />
                <span>{tk.label}</span>
              </a>
            )
          })}
        </nav>
      )}
    </div>
  )
}

export function PageHeader({ title, back, art, children }: { title: string; back?: string; art?: string; children?: ReactNode }) {
  const { settings } = useStore()
  const banner = !!art && settings.illustrations && !settings.focus
  // Studio pages: the palette drawing replaces the colourful emoji in the title.
  const shown = art ? title.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '') : title
  return (
    <>
      <header className="page-head">
        {back && <a className="icon-btn" href={back} aria-label={t("Back")}><Icon name="back" /></a>}
        {art && !banner && <StudioArt id={art} size={36} />}
        <h1>{shown}</h1>
        {children}
      </header>
      {banner && <StudioBanner id={art!} moving={settings.artMotion} />}
    </>
  )
}
