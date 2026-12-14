import { useEffect, useState } from 'react'
import { useStore } from '../state/store'
import type { Media } from '../data/types'

/** Loads a stored file and gives back an object URL (revoked on unmount). */
export function useMedia(mediaId: string, preferThumb = false) {
  const { getMedia } = useStore()
  const [state, setState] = useState<{ media: Media; url: string } | null>(null)
  useEffect(() => {
    let url: string | null = null
    let alive = true
    getMedia(mediaId).then((m) => {
      if (m && alive) { url = URL.createObjectURL(preferThumb && m.thumb ? m.thumb : m.blob); setState({ media: m, url }) }
    })
    return () => { alive = false; if (url) URL.revokeObjectURL(url) }
  }, [mediaId, getMedia, preferThumb])
  return state
}

export const isImage = (type?: string) => !!type && type.startsWith('image/')

export function Thumb({ mediaId, large = false }: { mediaId: string; large?: boolean }) {
  const m = useMedia(mediaId, !large)
  const cls = large ? 'thumb large' : 'thumb'
  if (!m) return <div className={cls} />
  if (!isImage(m.media.type)) return <div className={`${cls} file-thumb`} aria-hidden="true">📄</div>
  return <img className={cls} src={m.url} alt="" />
}
