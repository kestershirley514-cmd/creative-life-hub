import { t } from '../i18n'
import { useRef } from 'react'
import { useStore } from '../state/store'
import type { Item } from '../data/types'
import { formatBytes } from '../data/backup'
import { isImage, useMedia } from './Thumb'
import { Icon } from './Icon'

function Attachment({ item, mediaId }: { item: Item; mediaId: string }) {
  const { removeMedia } = useStore()
  const m = useMedia(mediaId)
  if (!m) return null
  const name = m.media.name || (isImage(m.media.type) ? t('Photo') : t('File'))
  return (
    <li className="attachment">
      {isImage(m.media.type)
        ? <img className="thumb large" src={m.url} alt={name} />
        : (
          <a className="file-chip" href={m.url} target="_blank" rel="noopener" download={name}>
            <span aria-hidden="true">📄</span>
            <span className="grow"><span className="row-title">{name}</span><span className="row-meta">{formatBytes(m.media.blob.size)} {t("· open")}</span></span>
          </a>
        )}
      <button className="btn-link muted small" onClick={() => removeMedia(item.id, mediaId)} aria-label={t("Remove {name}", { name })}>{t("Remove")}</button>
    </li>
  )
}

export function Attachments({ item, showAdd }: { item: Item; showAdd: boolean }) {
  const { attachFiles } = useStore()
  const input = useRef<HTMLInputElement>(null)
  const ids = item.mediaIds ?? []
  return (
    <>
      {ids.length > 0 && <ul className="attachments">{ids.map((id) => <Attachment key={id} item={item} mediaId={id} />)}</ul>}
      {showAdd && (
        <label className="btn small-btn">
          <Icon name="plus" size={16} /> {t("Attach file or photo")}
          <input ref={input} type="file" multiple className="sr-only"
            onChange={async (e) => {
              const files = [...(e.target.files ?? [])]
              await attachFiles(item.id, files)
              if (input.current) input.current.value = ''
            }} />
        </label>
      )}
    </>
  )
}
