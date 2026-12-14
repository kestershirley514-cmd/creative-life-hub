import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { useStore } from '../state/store'
import type { Route } from '../state/router'
import type { Place } from '../data/types'

const TABS = [
  { href: '#/', label: 'Home', icon: 'home', match: ['home'] },
  { href: '#/modules', label: 'Studios', icon: 'grid', match: ['modules', 'module', 'album', 'trip', 'room', 'recipe', 'goal'] },
  { href: '#/inbox', label: 'Inbox', icon: 'inbox', match: ['inbox', 'later'] },
  { href: '#/settings', label: 'Settings', icon: 'settings', match: ['settings', 'data'] },
]

export function AppShell({ route, children }: { route: Route; children: ReactNode }) {
  const { openCapture, saveState, settings } = useStore()
  const capturePlace: Place = route.name === 'module' ? (route.id as Place) : route.name === 'album' ? 'memory' : route.name === 'trip' ? 'travel' : route.name === 'room' ? 'interior' : route.name === 'recipe' ? 'recipe' : route.name === 'goal' ? 'learning' : 'inbox'
  return (
    <div className="shell">
      {/* Hash routing uses #/…: move focus instead of changing the address. */}
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView() }}>Skip to content</a>
      <main id="main" className="main" tabIndex={-1}>{children}</main>

      <div className={`save-state${saveState === 'idle' ? ' hidden' : ''}`} aria-live="polite">
        {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? '✓ Saved on this device' : saveState === 'error' ? 'Not saved — try again' : ''}
      </div>

      <button className="fab" aria-label="Quick capture" title="Quick capture" onClick={() => openCapture(capturePlace)}>
        <Icon name="plus" size={26} />
      </button>

      {!settings.focus && (
        <nav className="tabbar" aria-label="Main">
          {TABS.map((t) => {
            const active = t.match.includes(route.name)
            return (
              <a key={t.href} href={t.href} className={`tab${active ? ' on' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon name={t.icon} />
                <span>{t.label}</span>
              </a>
            )
          })}
        </nav>
      )}
    </div>
  )
}

export function PageHeader({ title, back, children }: { title: string; back?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      {back && <a className="icon-btn" href={back} aria-label="Back"><Icon name="back" /></a>}
      <h1>{title}</h1>
      {children}
    </header>
  )
}
