import { useEffect, useRef, useState } from 'react'
import { useStore } from '../state/store'
import { PageHeader } from '../components/AppShell'
import { placeInfo } from '../data/modules'
import type { Place } from '../data/types'
import {
  BackupError, downloadBackup, formatBytes, lastBackupAt, previewBackup, requestPersistence,
  restoreBackup, storageStatus, type BackupPreview, type StorageStatus,
} from '../data/backup'

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export function relativeDays(d: Date | null) {
  if (!d) return null
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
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
      showToast(`Backup downloaded: ${r.items} items, ${r.media} photos (${formatBytes(r.bytes)})`)
    } catch {
      showToast('The backup could not be made. Nothing was changed — please try again.')
    } finally { setBusy(false) }
  }

  async function pick(file?: File) {
    setPreview(null); setReadError(''); setConfirmReplace(false); setMode('merge')
    if (!file) return
    try {
      setPreview(await previewBackup(file))
    } catch (e) {
      setReadError(e instanceof BackupError ? e.message : 'This file could not be read. Nothing was changed.')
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
      showToast(mode === 'replace' ? 'Restored. A copy of your previous data was downloaded first.' : 'Backup added to this device.')
      refresh()
    } catch (e) {
      const quota = e instanceof DOMException && e.name === 'QuotaExceededError'
      showToast(quota
        ? 'Not enough space on this device to restore. Nothing was changed.'
        : 'Restore did not complete. Nothing was changed.')
    } finally { setBusy(false) }
  }

  const pct = status?.usage != null && status.quota ? Math.min(100, (status.usage / status.quota) * 100) : null
  const lastText = relativeDays(last)

  return (
    <div className="stack">
      <PageHeader title="Your data" back="#/settings" />

      <section className="card stack-sm" aria-labelledby="storage-h">
        <h2 id="storage-h">Stored on this device</h2>
        {!status ? <p className="muted">Checking…</p> : !status.supported ? (
          <p className="muted">This browser doesn't report storage space.</p>
        ) : (
          <>
            <div className="meter" role="meter" aria-label="Storage used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ? Math.round(pct) : 0}>
              <span style={{ width: `${Math.max(pct ?? 0, 1)}%` }} />
            </div>
            <p className="muted small">{formatBytes(status.usage)} used of about {formatBytes(status.quota)} available to this app.</p>
            {pct != null && pct > 80 && (
              <p className="soft-warn">Space is getting tight. Making a backup and removing a few large photos will help. Nothing will be deleted automatically.</p>
            )}
            {status.persisted ? (
              <p className="small">✓ The browser has agreed to keep this data and not clear it on its own.</p>
            ) : (
              <div className="row-flex">
                <p className="small grow">The browser may clear this data if the device runs low on space.</p>
                <button className="btn" onClick={async () => {
                  const ok = await requestPersistence()
                  showToast(ok ? 'Done — the browser will keep your data.' : 'The browser said not yet. Installing the app to your home screen usually helps.')
                  refresh()
                }}>Ask to keep it</button>
              </div>
            )}
          </>
        )}
        <button className="disclosure" aria-expanded={risksOpen} onClick={() => setRisksOpen(!risksOpen)}>
          What could remove my data? <span aria-hidden="true">{risksOpen ? '▴' : '▾'}</span>
        </button>
        {risksOpen && (
          <ul className="plain small">
            <li>Clearing this browser's history, cookies or “site data”.</li>
            <li>Uninstalling the browser, or removing the app from your home screen on some phones.</li>
            <li>Losing, resetting or replacing this device.</li>
            <li>On iPhone: not opening the app for several weeks, if it isn't installed to the home screen.</li>
            <li>Your data is <strong>not</strong> synced to other devices. A backup file is your safety copy — keep it somewhere safe, like your own cloud drive or a USB stick.</li>
          </ul>
        )}
      </section>

      <section className="card stack-sm" aria-labelledby="backup-h">
        <h2 id="backup-h">Backup</h2>
        <p className="muted small">
          {lastText ? `Last backup on this device: ${lastText}.` : 'No backup made on this device yet.'}{' '}
          One file with all your items, photos, plans and settings.
        </p>
        <button className="btn primary" onClick={backup} disabled={busy}>{busy ? 'Working…' : 'Download backup'}</button>
      </section>

      <section className="card stack-sm" aria-labelledby="restore-h">
        <h2 id="restore-h">Restore from a backup</h2>
        <p className="muted small">Choose a backup file. You'll see what's in it before anything changes.</p>
        <label className="btn file-btn">
          Choose backup file…
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {readError && <p className="soft-warn" role="alert">{readError}</p>}

        {preview && (
          <div className="preview" aria-live="polite">
            <h3 className="label">In this backup</h3>
            <p>Made on <strong>{preview.exportedAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</strong></p>
            <ul className="plain small">
              <li>{n(preview.counts.items, 'item')}, {n(preview.counts.media, 'photo')} ({formatBytes(preview.mediaBytes)}), {n(preview.counts.days, 'day plan')}</li>
              {Object.entries(preview.counts.byPlace).map(([place, n]) => (
                <li key={place}>{placeInfo(place as Place).icon} {placeInfo(place as Place).name}: {n}</li>
              ))}
              <li>{preview.newItems} new to this device · {preview.sameItems} already here{preview.newerHere > 0 && ` (${preview.newerHere} changed more recently here)`}</li>
            </ul>

            <fieldset className="choices">
              <legend className="label">How to restore</legend>
              <label className={`choice-card${mode === 'merge' ? ' on' : ''}`}>
                <input type="radio" name="mode" checked={mode === 'merge'} onChange={() => { setMode('merge'); setConfirmReplace(false) }} />
                <span><strong>Add to what's here</strong> (recommended)<br />
                  <span className="muted small">Nothing on this device is deleted. Where an item exists in both, the most recently changed version is kept.</span></span>
              </label>
              <label className={`choice-card${mode === 'replace' ? ' on' : ''}`}>
                <input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
                <span><strong>Replace everything</strong><br />
                  <span className="muted small">This device will match the backup exactly. A copy of your current data is downloaded first, just in case.</span></span>
              </label>
            </fieldset>

            {mode === 'replace' && (
              <label className="confirm">
                <input type="checkbox" checked={confirmReplace} onChange={(e) => setConfirmReplace(e.target.checked)} />
                <span>I understand that the {items.length} items currently on this device will be replaced.</span>
              </label>
            )}

            <div className="actions">
              <button className="btn primary" disabled={busy || (mode === 'replace' && !confirmReplace)} onClick={restore}>
                {busy ? 'Restoring…' : mode === 'merge' ? 'Add to this device' : 'Replace and restore'}
              </button>
              <button className="btn" onClick={() => { setPreview(null); if (fileRef.current) fileRef.current.value = '' }}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
