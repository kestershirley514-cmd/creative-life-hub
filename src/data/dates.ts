import { todayKey } from './db'

export const parseDay = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day) }
export const addDays = (d: string, n: number) => { const x = parseDay(d); x.setDate(x.getDate() + n); return todayKey(x) }
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86_400_000)
export const dayList = (start: string, end: string) => {
  const n = Math.min(Math.max(daysBetween(start, end), 0), 90)
  return Array.from({ length: n + 1 }, (_, i) => addDays(start, i))
}
export const fmtDay = (d: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  parseDay(d).toLocaleDateString(undefined, opts)

/** "Fri 3 Jul – Thu 9 Jul 2026 · 6 nights" */
export function fmtRange(start?: string, end?: string) {
  if (!start) return 'No dates yet'
  if (!end || end === start) return fmtDay(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const nights = daysBetween(start, end)
  return `${fmtDay(start)} – ${fmtDay(end, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${nights} ${nights === 1 ? 'night' : 'nights'}`
}

/** Calm, factual timing — no ticking countdown. */
export function tripTiming(start?: string, end?: string) {
  if (!start) return null
  const today = todayKey()
  const last = end ?? start
  if (today >= start && today <= last) return `Day ${daysBetween(start, today) + 1} of ${daysBetween(start, last) + 1}`
  if (today > last) return null
  const n = daysBetween(today, start)
  if (n === 1) return 'Starts tomorrow'
  if (n < 14) return `Starts in ${n} days`
  if (n < 60) return `In about ${Math.round(n / 7)} weeks`
  return `Starts ${fmtDay(start, { month: 'long', year: 'numeric' })}`
}
