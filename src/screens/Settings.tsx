import type { ReactNode } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import type { Settings as S } from '../data/types'
import { Icon } from '../components/Icon'
import { lastBackupAt } from '../data/backup'
import { relativeDays } from './Data'
import { AI_MODELS, aiKey } from '../ai/assistant'
import { useEffect, useRef, useState } from 'react'

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="setting">
      <span className="grow">
        <span className="row-title">{label}</span>
        {hint && <span className="row-meta">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <fieldset className="setting choice">
      <legend className="row-title">{label}</legend>
      <div className="segmented">
        {options.map(([v, l]) => (
          <label key={v} className={value === v ? 'on' : ''}>
            <input type="radio" className="sr-only" name={label} checked={value === v} onChange={() => onChange(v)} />
            {l}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="group">
      <h2 className="label">{title}</h2>
      <div className="card flush">{children}</div>
    </section>
  )
}

export function Settings() {
  const { settings: s, updateSettings } = useStore()
  const last = relativeDays(lastBackupAt())
  const set = <K extends keyof S>(k: K) => (v: S[K]) => updateSettings({ [k]: v } as Partial<S>)
  return (
    <div className="stack">
      <PageHeader title="Settings" />

      <Group title="You">
        <label className="setting">
          <span className="grow"><span className="row-title">Your name</span><span className="row-meta">Used only for the greeting</span></span>
          <input className="input narrow" value={s.name} onChange={(e) => set('name')(e.target.value)} placeholder="Optional" />
        </label>
      </Group>

      <Group title="Calm">
        <Toggle label="Focus mode" hint="Home shows only the next step and today's 3. Hides the menu bar." checked={s.focus} onChange={set('focus')} />
        <Toggle label="Quiet mode" hint="Hides counts and optional cards." checked={s.quiet} onChange={set('quiet')} />
        <Toggle label="Show 'Coming up'" hint="Your next trip on Home. Off by default." checked={s.showUpcoming} onChange={set('showUpcoming')} />
      </Group>

      <Group title="Look & feel">
        <Choice label="Text size" value={s.textSize} onChange={set('textSize')} options={[['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']]} />
        <Choice label="Spacing" value={s.density} onChange={set('density')} options={[['comfortable', 'Roomy'], ['compact', 'Compact']]} />
        <Choice label="Motion" value={s.motion} onChange={set('motion')} options={[['system', 'Device'], ['reduced', 'Minimal'], ['full', 'Normal']]} />
        <Choice label="Theme" value={s.theme} onChange={set('theme')} options={[['system', 'Device'], ['light', 'Light'], ['dark', 'Dark']]} />
      </Group>

      <Group title="Sounds & reminders">
        <Toggle label="Sounds" hint="Off by default" checked={s.sounds} onChange={set('sounds')} />
        <Toggle label="Reminders" hint="Off by default. Nothing will nag you." checked={s.notifications} onChange={set('notifications')} />
      </Group>

      <Group title="Your data">
        <a className="setting link-setting" href="#/data">
          <span className="grow">
            <span className="row-title">Backup, restore &amp; storage</span>
            <span className="row-meta">Stored only on this device. {last ? `Last backup ${last}.` : 'No backup yet.'}</span>
          </span>
          <Icon name="chevron" size={18} />
        </a>
        <Toggle label="Backup reminder on Home" hint="One quiet line when a backup would be wise" checked={s.backupNudge} onChange={set('backupNudge')} />
        <Toggle label="Keep full-size photos" hint="Off: photos are stored at high screen quality (2048 px), using far less space. On: originals are kept." checked={s.keepOriginals} onChange={set('keepOriginals')} />
      </Group>

      <AiSettings />
    </div>
  )
}

function AiSettings() {
  const { settings: s, updateSettings, showToast } = useStore()
  const [hasKey, setHasKey] = useState(() => !!aiKey.get())
  const [key, setKey] = useState('')
  const ref = useRef<HTMLElement>(null)
  // Arriving from "Turn on in Settings": bring this group into view.
  useEffect(() => { if (location.hash.endsWith('#ai')) ref.current?.scrollIntoView({ block: 'start' }) }, [])
  return (
    <section className="group" id="ai" aria-labelledby="ai-h" ref={ref}>
      <h2 className="label" id="ai-h">Personal AI</h2>
      <Toggle label="Use Personal AI" hint="Off by default. It only runs when you press a button, and shows you everything before it goes out."
        checked={s.aiEnabled} onChange={(v) => updateSettings({ aiEnabled: v })} />
      {s.aiEnabled && (
        <>
          <Choice label="How it works" value={s.aiProvider} onChange={(v) => updateSettings({ aiProvider: v })}
            options={[['copy', 'Copy & paste'], ['claude', 'Claude (own key)']]} />
          <p className="setting-note muted small">
            {s.aiProvider === 'copy'
              ? 'Nothing is sent anywhere. The app prepares the text; you paste it into an AI chat you already use. Free and fully private.'
              : 'Sends only what you pick, after you confirm, straight from this device to Anthropic. Needs your own Anthropic API key (from console.anthropic.com), which may cost a little per use.'}
          </p>
          {s.aiProvider === 'claude' && (
            <>
              {hasKey ? (
                <div className="setting">
                  <span className="grow"><span className="row-title">API key saved on this device</span>
                    <span className="row-meta">Never included in backups. Only sent to Anthropic.</span></span>
                  <button className="btn" onClick={() => { aiKey.forget(); setHasKey(false); showToast('Key removed from this device') }}>Forget key</button>
                </div>
              ) : (
                <form className="setting stack-sm" onSubmit={(e) => { e.preventDefault(); if (!key.trim()) return; aiKey.set(key); setKey(''); setHasKey(true); showToast('Key saved on this device') }}>
                  <label className="field full-w"><span>Your Anthropic API key</span>
                    <input className="input" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={key} onChange={(e) => setKey(e.target.value)} />
                  </label>
                  <span className="row-meta">Stored only in this browser, not in backups. Anyone using this device and browser could use it.</span>
                  <button className="btn" type="submit" disabled={!key.trim()}>Save key</button>
                </form>
              )}
              <label className="setting">
                <span className="grow"><span className="row-title">Model</span></span>
                <select className="input narrow" value={s.aiModel} onChange={(e) => updateSettings({ aiModel: e.target.value as S['aiModel'] })}>
                  {AI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              </label>
            </>
          )}
          <a className="setting link-setting" href="#/modules/ai">
            <span className="grow"><span className="row-title">Open Personal AI</span></span>
            <Icon name="chevron" size={18} />
          </a>
        </>
      )}
    </section>
  )
}
