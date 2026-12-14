import { useEffect, useRef, type ReactNode } from 'react'

/** Bottom sheet on mobile, centred panel on wide screens. Native <dialog> gives Esc + focus handling. */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      // Let a field ask for the cursor (e.g. a new note's title) instead of the close button.
      const target = d.querySelector<HTMLInputElement>('[data-autofocus="true"]')
      // Focus only; a field that wants its text selected does that itself (e.g. a placeholder title).
      if (target) target.focus()
    }
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      // Only react to this sheet closing, not to a photo viewer opened from inside it.
      onClose={(e) => { if (e.target === ref.current) onClose() }}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
    >
      {open && <div className="sheet-body">{children}</div>}
    </dialog>
  )
}
