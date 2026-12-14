import { locale, t, tn } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { placeInfo } from '../data/modules'
import type { Place } from '../data/types'
import {
  BackupError, downloadBackup, formatBytes, lastBackupAt, previewBackup, requestPersistence,
  restoreBackup, storageStatus, type BackupPreview, type StorageStatus,
} from '../data/backup'


export function relativeDays(d: Date | null) {
  if (!d) return null
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  return days <= 0 ? t('today') : days === 1 ? t('yesterday') : t('{n} days ago', { n: days })
}

export function Data() {
  const { items, reload, showToast } = useStore()
  const [status, setStatus] = useState<StorageStatus | null>(null)
  const [last, setLast] = useState(lastBackupAt())
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [readError, setReadError] = useState('')
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [risksOpen, setRisksOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const refresh = () => storageStatus().then(setStatus)
  useEffect(() => { refresh() }, [items.length])

  async function backup() {
    setBusy(true)
    try {
      const r = await downloadBackup()
      setLast(lastBackupAt())
      showToast(t("Backup downloaded: {items} items, {media} photos ({v3})", { items: r.items, media: r.media, v3: formatBytes(r.bytes) }))
    } catch {
      showToast(t("The backup could not be made. Nothing was changed — please try again."))
    } finally { setBusy(false) }
  }

  async function pick(file?: File) {
    setPreview(null); setReadError(''); setConfirmReplace(false); setMode('merge')
    if (!file) return
    try {
      setPreview(await previewBackup(file))
    } catch (e) {
      setReadError(e instanceof BackupError ? e.message : t('This file could not be read. Nothing was changed.'))
    }
  }

  async function restore() {
    if (!preview) return
    setBusy(true)
    try {
      if (mode === 'replace') {
        // Safety net: keep a copy of what is on this device right now.
        await downloadBackup('life-hub-before-restore')
      }
      await restoreBackup(preview.file, mode)
      await reload()
      setPreview(null)
      if (fileRef.current) fileRef.current.value = ''
      showToast(mode === 'replace' ? t("Restored. A copy of your previous data was downloaded first.") : t("Backup added to this device."))
      refresh()
    } catch (e) {
      const quota = e instanceof DOMException && e.name === 'QuotaExceededError'
      showToast(quota
        ? t("Not enough space on this device to restore. Nothing was changed.")
        : t("Restore did not complete. Nothing was changed."))
    } finally { setBusy(false) }
  }

  const pct = status?.usage != null && status.quota ? Math.min(100, (status.usage / status.quota) * 100) : null
  const lastText = relativeDays(last)

  return (
    <div className="stack">
      <PageHeader title={t("Your data")} back="#/settings" />

      <section className="card stack-sm" aria-labelledby="storage-h">
        <h2 id="storage-h">{t("Stored on this device")}</h2>
        {!status ? <p className="muted">{t("Checking…")}</p> : !status.supported ? (
          <p className="muted">{t("This browser doesn't report storage space.")}</p>
        ) : (
          <>
            <div className="meter" role="meter" aria-label={t("Storage used")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ? Math.round(pct) : 0}>
              <span style={{ width: `${Math.max(pct ?? 0, 1)}%` }} />
            </div>
            <p className="muted small">{formatBytes(status.usage)} {t("used of about")} {formatBytes(status.quota)} {t("available to this app.")}</p>
            {pct != null && pct > 80 && (
              <p className="soft-warn">{t("Space is getting tight. Making a backup and removing a few large photos will help. Nothing will be deleted automatically.")}</p>
            )}
            {status.persisted ? (
              <p className="small">{t("✓ The browser has agreed to keep this data and not clear it on its own.")}</p>
            ) : (
              <div className="row-flex">
                <p className="small grow">{t("The browser may clear this data if the device runs low on space.")}</p>
                <button className="btn" onClick={async () => {
                  const ok = await requestPersistence()
                  showToast(ok ? t("Done — the browser will keep your data.") : t("The browser said not yet. Installing the app to your home screen usually helps."))
                  refresh()
                }}>{t("Ask to keep it")}</button>
              </div>
            )}
          </>
        )}
        <button className="disclosure" aria-expanded={risksOpen} onClick={() => setRisksOpen(!risksOpen)}>
          {t("What could remove my data?")} <span aria-hidden="true">{risksOpen ? '▴' : '▾'}</span>
        </button>
        {risksOpen && (
          <ul className="plain small">
            <li>{t("Clearing this browser's history, cookies or “site data”.")}</li>
            <li>{t("Uninstalling the browser, or removing the app from your home screen on some phones.")}</li>
            <li>{t("Losing, resetting or replacing this device.")}</li>
            <li>{t("On iPhone: not opening the app for several weeks, if it isn't installed to the home screen.")}</li>
            <li>{t("Your data is")} <strong>{t("not")}</strong> {t("synced to other devices. A backup file is your safety copy — keep it somewhere safe, like your own cloud drive or a USB stick.")}</li>
          </ul>
        )}
      </section>

      <section className="card stack-sm" aria-labelledby="backup-h">
        <h2 id="backup-h">{t("Backup")}</h2>
        <p className="muted small">
          {lastText ? t("Last backup on this device: {lastText}.", { lastText }) : t("No backup made on this device yet.")}{' '}
          {t("One file with all your items, photos, plans and settings.")}
        </p>
        <button className="btn primary" onClick={backup} disabled={busy}>{busy ? t("Working…") : t("Download backup")}</button>
      </section>

      <section className="card stack-sm" aria-labelledby="restore-h">
        <h2 id="restore-h">{t("Restore from a backup")}</h2>
        <p className="muted small">{t("Choose a backup file. You'll see what's in it before anything changes.")}</p>
        <label className="btn file-btn">
          {t("Choose backup file…")}
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {readError && <p className="soft-warn" role="alert">{readError}</p>}

        {preview && (
          <div className="preview" aria-live="polite">
            <h3 className="label">{t("In this backup")}</h3>
            <p>{t("Made on")} <strong>{preview.exportedAt.toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })}</strong></p>
            <ul className="plain small">
              <li>{tn(preview.counts.items, '{n} item', '{n} items')}, {tn(preview.counts.media, '{n} photo', '{n} photos')} ({formatBytes(preview.mediaBytes)}), {tn(preview.counts.days, '{n} day plan', '{n} day plans')}</li>
              {Object.entries(preview.counts.byPlace).map(([place, n]) => (
                <li key={place}>{placeInfo(place as Place).icon} {placeInfo(place as Place).name}: {n}</li>
              ))}
              <li>{preview.newItems} {t("new to this device ·")} {preview.sameItems} {t("already here")}{preview.newerHere > 0 && t(" ({newerHere} changed more recently here)", { newerHere: preview.newerHere })}</li>
            </ul>

            <fieldset className="choices">
              <legend className="label">{t("How to restore")}</legend>
              <label className={`choice-card${mode === 'merge' ? ' on' : ''}`}>
                <input type="radio" name="mode" checked={mode === 'merge'} onChange={() => { setMode('merge'); setConfirmReplace(false) }} />
                <span><strong>{t("Add to what's here")}</strong> {t("(recommended)")}<br />
                  <span className="muted small">{t("Nothing on this device is deleted. Where an item exists in both, the most recently changed version is kept.")}</span></span>
              </label>
              <label className={`choice-card${mode === 'replace' ? ' on' : ''}`}>
                <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span><strong>{t("Replace everything")}</strong><br />
                  <span className="muted small">{t("This device will match the backup exactly. A copy of your current data is downloaded first, just in case.")}</span></span>
              </label>
            </fieldset>

            {mode === 'replace' && (
              <label className="confirm">
                <input type="checkbox" checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />
                <span>{t("I understand that the")} {items.length} {t("items currently on this device will be replaced.")}</span>
              </label>
            )}

            <div className="actions">
              <button className="btn primary" disabled={busy || (mode === 'replace' && !confirmReplace)} onClick={restore}>
                {busy ? t("Restoring…") : mode === 'merge' ? t("Add to this device") : t("Replace and restore")}
              </button>
              <button className="btn" onClick={() => { setPreview(null); if (fileRef.current) fileRef.current.value = '' }}>{t("Cancel")}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
