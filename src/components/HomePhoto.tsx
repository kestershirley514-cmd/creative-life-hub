import { useEffect, useRef, useState } from 'react'
import { db } from '../data/db'
import { prepareImage } from '../data/images'
import { t } from '../i18n'
import { useStore } from '../state/store'

/** One personal photo for Home. Stored only on this device (IndexedDB) and included in backups. */
export const HOME_PHOTO_ID = 'home-photo'
const CHANGED = 'clh-home-photo-changed'

function useHomePhotoUrl() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let current: string | null = null
    let alive = true
    const load = async () => {
      const m = await (await db()).get('media', HOME_PHOTO_ID)
      if (!alive) return
      if (current) URL.revokeObjectURL(current)
      current = m ? URL.createObjectURL(m.blob) : null
      setUrl(current)
    }
    load()
    window.addEventListener(CHANGED, load)
    return () => { alive = false; window.removeEventListener(CHANGED, load); if (current) URL.revokeObjectURL(current) }
  }, [])
  return url
}

export function HomePhoto() {
  const url = useHomePhotoUrl()
  if (!url) return null
  return <img className="home-photo" src={url} alt={t('Your photo')} />
}

export function HomePhotoSetting() {
  const { settings, showToast } = useStore()
  const url = useHomePhotoUrl()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      const p = await prepareImage(file, settings.keepOriginals)
      await (await db()).put('media', { id: HOME_PHOTO_ID, itemId: HOME_PHOTO_ID, blob: p.blob, type: p.type, createdAt: Date.now() })
      window.dispatchEvent(new Event(CHANGED))
      showToast(t('Photo set for Home.'))
    } catch {
      showToast(t('The photo could not be saved. Your other data is untouched.'))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = async () => {
    const d = await db()
    const old = await d.get('media', HOME_PHOTO_ID)
    await d.delete('media', HOME_PHOTO_ID)
    window.dispatchEvent(new Event(CHANGED))
    showToast(t('Photo removed from Home.'), old
      ? async () => { await (await db()).put('media', old); window.dispatchEvent(new Event(CHANGED)) }
      : undefined)
  }

  return (
    <div className="setting choice">
      <span className="grow"><span className="row-title">{t('Photo on Home')}</span><span className="row-meta">{t('Stays on this device only. Hidden in focus mode.')}</span></span>
      {url && <img className="home-photo small" src={url} alt={t('Your photo')} />}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <div className="photo-actions">
        <button className="btn" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? t('Saving…') : url ? t('Choose another photo') : t('Choose a photo')}
        </button>
        {url && <button className="btn" onClick={remove}>{t('Remove')}</button>}
      </div>
    </div>
  )
}
