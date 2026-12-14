import { useEffect, useRef } from 'react'

/**
 * Saves shortly after typing pauses — and immediately if the screen closes first,
 * so nothing typed is ever lost.
 */
export function useAutosave(deps: unknown[], save: () => void, delay = 500) {
  const saveRef = useRef(save)
  saveRef.current = save
  const pending = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    pending.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { pending.current = false; saveRef.current() }, delay)
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    window.clearTimeout(timer.current)
    if (pending.current) { pending.current = false; saveRef.current() }
  }, [])
}
