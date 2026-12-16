import { locale, t } from '../i18n'
import { HomePhotoSetting } from '../components/HomePhoto'
import { buildTime, checkForUpdate } from '../pwa'
import type { ReactNode } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import type { Settings as S } from '../data/types'
import { Icon } from '../components/Icon'
import { lastBackupAt } from '../data/backup'
import { relativeDays } from './Data'
import { AI_MODELS, aiKey } from '../ai/assistant'
import { useEffect, useRef, useState } from 'react'
import { disableLock, enableLock, lockNow, lockSupported, setLockDelay, useLockCfg } from '../components/AppLock'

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
      <PageHeader title={t("Settings")} />

      <Group title={t("You")}>
        <Choice label="Taal / Language" value={s.language} onChange={set('language')} options={[['auto', t('Device')], ['nl', 'Nederlands'], ['en', 'English']]} />
        <label className="setting">
          <span className="grow"><span className="row-title">{t("Your name")}</span><span className="row-meta">{t("Used only for the greeting")}</span></span>
          <input className="input narrow" value={s.name} onChange={(e) => set('name')(e.target.value)} placeholder={t("Optional")} />
        </label>
        <HomePhotoSetting />
      </Group>

      <Group title={t("Calm")}>
        <Toggle label={t("Focus mode")} hint={t("Home shows only the next step and today's 3. Hides the menu bar.")} checked={s.focus} onChange={set('focus')} />
        <Toggle label={t("Quiet mode")} hint={t("Hides counts and optional cards.")} checked={s.quiet} onChange={set('quiet')} />
        <Toggle label={t("Check-in on Home")} hint={t("A quiet link to the optional daily check-in in My Rhythm.")} checked={s.checkinOnHome} onChange={set('checkinOnHome')} />
        <Toggle label={t("Show 'Coming up'")} hint={t("Your next trip on Home. Off by default.")} checked={s.showUpcoming} onChange={set('showUpcoming')} />
      </Group>

      <Group title={t("Look & feel")}>
        <Toggle label={t("Illustrations")} hint={t("A wide drawing at the top of each studio.")} checked={s.illustrations} onChange={set('illustrations')} />
        {s.illustrations && <Toggle label={t("Gently moving illustrations")} hint={t("Slow movement at the top of each studio, for about a minute, then it rests. Off when reduced motion is on.")} checked={s.artMotion} onChange={set('artMotion')} />}
        <Choice label={t("Text size")} value={s.textSize} onChange={set('textSize')} options={[['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']]} />
        <Choice label={t("Spacing")} value={s.density} onChange={set('density')} options={[['comfortable', t('Roomy')], ['compact', t('Compact')]]} />
        <Choice label={t("Motion")} value={s.motion} onChange={set('motion')} options={[['system', t('Device')], ['reduced', t('Minimal')], ['full', t('Normal')]]} />
        <Choice label={t("Theme")} value={s.theme} onChange={set('theme')} options={[['system', t('Device')], ['light', t('Light')], ['dark', t('Dark')]]}
        />
      </Group>

      <Group title={t("Sounds & reminders")}>
        <Toggle label={t("Sounds")} hint={t("Off by default")} checked={s.sounds} onChange={set('sounds')} />
        <Toggle label={t("Reminders")} hint={t("Off by default. Nothing will nag you.")} checked={s.notifications} onChange={set('notifications')} />
      </Group>

      <Group title={t("Your data")}>
        <a className="setting link-setting" href="#/data">
          <span className="grow">
            <span className="row-title">{t("Backup, restore & storage")}</span>
            <span className="row-meta">{t("Stored only on this device.")} {last ? t("Last backup {last}.", { last }) : t("No backup yet.")}</span>
          </span>
          <Icon name="chevron" size={18} />
        </a>
        <Toggle label={t("Backup reminder on Home")} hint={t("One quiet line when a backup would be wise")} checked={s.backupNudge} onChange={set('backupNudge')} />
        <Toggle label={t("Keep full-size photos")} hint={t("Off: photos are stored at high screen quality (2048 px), using far less space. On: originals are kept.")} checked={s.keepOriginals} onChange={set('keepOriginals')} />
      </Group>

      <LockSettings />

      <AiSettings />

      <AppVersion />
    </div>
  )
}

function LockSettings() {
  const { showToast } = useStore()
  const cfg = useLockCfg()
  const [ok, setOk] = useState<boolean | null>(null)
  const [code, setCode] = useState('')
  useEffect(() => { void lockSupported().then(setOk) }, [])
  const turnOn = async () => {
    try { setCode(await enableLock(1)) }
    catch { showToast(t('Face ID was not set up. Nothing changed — you can try again.')) }
  }
  return (
    <section className="group" aria-labelledby="lock-set-h">
      <h2 className="label" id="lock-set-h">{t('Lock')}</h2>
      <div className="card flush">
        {ok === false && !cfg ? (
          <p className="setting row-meta">{t('Face ID or a device code is not available for this app on this device.')}</p>
        ) : (
          <Toggle label={t('Lock with Face ID')} hint={t('When you open the app, it asks for Face ID (or your phone code). Off by default.')} checked={!!cfg} onChange={(v) => { if (v) void turnOn(); else { disableLock(); setCode(''); showToast(t('Lock is off.')) } }} />
        )}
        {cfg && (
          <Choice label={t('Lock again after')} value={String(cfg.delay)} onChange={(v) => setLockDelay(Number(v))}
            options={[['0', t('Right away')], ['1', t('1 min')], ['5', t('5 min')], ['15', t('15 min')]]} />
        )}
        {cfg && !code && <div className="setting"><button className="btn" onClick={lockNow}>{t('Lock now')}</button></div>}
      </div>
      {code && (
        <div className="card stack-sm lock-code-card" role="status">
          <p className="row-title">{t('Your recovery code')}</p>
          <p className="lock-code">{code}</p>
          <p className="muted small">{t('If Face ID ever stops working, this code opens the app. Write it down or put it in your Notes or password app — not in this app. You will only see it now.')}</p>
          <div className="photo-actions">
            <button className="btn" onClick={() => navigator.clipboard?.writeText(code).then(() => showToast(t('Copied')), () => undefined)}>{t('Copy')}</button>
            <button className="btn primary" onClick={() => setCode('')}>{t('I saved it')}</button>
          </div>
        </div>
      )}
    </section>
  )
}

function AppVersion() {
  const { showToast } = useStore()
  const [busy, setBusy] = useState(false)
  const built = new Date(buildTime())
  return (
    <section className="card stack-sm" aria-labelledby="ver-h">
      <h2 id="ver-h" className="label">{t('App')}</h2>
      <p className="small">{t('Version of {date}', { date: built.toLocaleString(locale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) })}</p>
      <p className="muted small">{t('The app looks for a new version each time you open it. Your data stays where it is.')}</p>
      <button className="btn" disabled={busy || !navigator.onLine} onClick={async () => {
        setBusy(true)
        try {
          const found = await checkForUpdate()
          showToast(found ? t('New version found — the app restarts in a moment.') : t('No newer version found. Just published something? It can take up to 10 minutes to arrive — try again then.'))
        } catch { showToast(t('Could not check right now. Try again when you’re online.')) } finally { setBusy(false) }
      }}>{busy ? t('Checking…') : t('Check for updates')}</button>
    </section>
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
      <h2 className="label" id="ai-h">{t("Personal AI")}</h2>
      <Toggle label={t("Use Personal AI")} hint={t("Off by default. It only runs when you press a button, and shows you everything before it goes out.")}
        checked={s.aiEnabled} onChange={(v) => updateSettings({ aiEnabled: v })} />
      {s.aiEnabled && (
        <>
          <Choice label={t("How it works")} value={s.aiProvider} onChange={(v) => updateSettings({ aiProvider: v })}
            options={[['copy', t('Copy & paste')], ['claude', t('Claude (own key)')]]} />
          <p className="setting-note muted small">
            {s.aiProvider === 'copy'
              ? t("Nothing is sent anywhere. The app prepares the text; you paste it into an AI chat you already use. Free and fully private.")
              : t("Sends only what you pick, after you confirm, straight from this device to Anthropic. Needs your own Anthropic API key (from console.anthropic.com), which may cost a little per use.")}
          </p>
          {s.aiProvider === 'claude' && (
            <>
              {hasKey ? (
                <div className="setting">
                  <span className="grow"><span className="row-title">{t("API key saved on this device")}</span>
                    <span className="row-meta">{t("Never included in backups. Only sent to Anthropic.")}</span></span>
                  <button className="btn" onClick={() => { aiKey.forget(); setHasKey(false); showToast(t("Key removed from this device")) }}>{t("Forget key")}</button>
                </div>
              ) : (
                <form className="setting stack-sm" onSubmit={(e) => { e.preventDefault(); if (!key.trim()) return; aiKey.set(key); setKey(''); setHasKey(true); showToast(t("Key saved on this device")) }}>
                  <label className="field full-w"><span>{t("Your Anthropic API key")}</span>
                    <input className="input" type="password" autoComplete="off" spellCheck={false} placeholder={t("sk-ant-…")} value={key} onChange={(e) => setKey(e.target.value)} />
                  </label>
                  <span className="row-meta">{t("Stored only in this browser, not in backups. Anyone using this device and browser could use it.")}</span>
                  <button className="btn" type="submit" disabled={!key.trim()}>{t("Save key")}</button>
                </form>
              )}
              <label className="setting">
                <span className="grow"><span className="row-title">{t("Model")}</span></span>
                <select className="input narrow" value={s.aiModel} onChange={(e) => updateSettings({ aiModel: e.target.value as S['aiModel'] })}>
                  {AI_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
              </label>
            </>
          )}
          <a className="setting link-setting" href="#/modules/ai">
            <span className="grow"><span className="row-title">{t("Open Personal AI")}</span></span>
            <Icon name="chevron" size={18} />
          </a>
        </>
      )}
    </section>
  )
}
