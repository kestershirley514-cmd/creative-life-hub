import { t } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMedia, isImage } from './Thumb'
import { Icon } from './Icon'

function Tile({ mediaId, onOpen, label }: { mediaId: string; onOpen: () => void; label: string }) {
  const m = useMedia(mediaId, true)
  if (m && !isImage(m.media.type)) return null
  return (
    <button className="tile" onClick={onOpen} aria-label={label}>
      {m ? <img src={m.url} alt="" loading="lazy" /> : <span />}
    </button>
  )
}

/** Calm photo grid. `limit` shows a "+N" tile instead of a long wall of images. */
export function PhotoGrid({ ids, limit, title, onRemove, board }: { ids: string[]; limit?: number; title: string; onRemove?: (id: string) => void; board?: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!ids.length) return null
  const shown = limit ? ids.slice(0, limit) : ids
  const extra = ids.length - shown.length
  return (
    <>
      <div className={board ? 'photo-grid board-grid' : `photo-grid n${Math.min(shown.length, 3)}`}>
        {shown.map((id, i) => (
          <div key={id} className="tile-wrap">
            <Tile mediaId={id} onOpen={() => setOpen(i)} label={t("Open photo {v1} of {length} — {title}", { v1: i + 1, length: ids.length, title })} />
            {extra > 0 && i === shown.length - 1 && <span className="more-badge" aria-hidden="true">+{extra}</span>}
          </div>
        ))}
      </div>
      {open !== null && <Lightbox ids={ids} start={open} onClose={() => setOpen(null)} title={title} onRemove={onRemove} />}
    </>
  )
}

function Full({ mediaId }: { mediaId: string }) {
  const m = useMedia(mediaId)
  return m ? <img className="lightbox-img" src={m.url} alt="" /> : <div className="lightbox-img" />
}

/** Full-screen viewer. Arrow keys / buttons to move, Esc to close. No autoplay, no animation. */
export function Lightbox({ ids, start, onClose, title, onRemove }: { ids: string[]; start: number; onClose: () => void; title: string; onRemove?: (id: string) => void }) {
  const [i, setI] = useState(start)
  const ref = useRef<HTMLDialogElement>(null)
  const touch = useRef<number | null>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const go = (d: number) => setI((x) => Math.min(ids.length - 1, Math.max(0, x + d)))
  // Render at body level so it can open from inside another sheet.
  return createPortal(
    <dialog ref={ref} className="lightbox" aria-label={t("{title} — photo {v2} of {length}", { title, v2: i + 1, length: ids.length })}
      onClose={onClose}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touch.current == null) return
        const dx = e.changedTouches[0].clientX - touch.current
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        touch.current = null
      }}>
      <div className="lightbox-top">
        <span>{i + 1} / {ids.length}</span>
        <button className="icon-btn" aria-label={t("Close")} onClick={() => ref.current?.close()} autoFocus><Icon name="close" /></button>
      </div>
      <Full key={ids[i]} mediaId={ids[i]} />
      <div className="lightbox-nav">
        {ids.length > 1 && <button className="btn" onClick={() => go(-1)} disabled={i === 0}>{t("‹ Previous")}</button>}
        {onRemove && <button className="btn" onClick={() => { const id = ids[i]; ref.current?.close(); onRemove(id) }}>{t("Remove photo")}</button>}
        {ids.length > 1 && <button className="btn" onClick={() => go(1)} disabled={i === ids.length - 1}>{t("Next ›")}</button>}
      </div>
    </dialog>,
    document.body,
  )
}
