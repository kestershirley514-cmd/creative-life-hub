import { t } from '../i18n'
import { addDays, parseDay } from './dates'
import { todayKey } from './db'
import type { CheckIn, DayPlan, Item } from './types'

/**
 * My Rhythm: gentle self-reflection. Nothing here scores the person.
 * Check-in answers are words on a scale, and insights only describe what was entered, when asked.
 */

export type Scale = 'energy' | 'mood' | 'focus'

export const SCALES: { id: Scale; label: string; words: string[] }[] = [
  { id: 'energy', get label() { return t('Energy') }, get words() { return [t('Very low'), t('Low'), t('Okay'), t('Good'), t('Plenty')] } },
  { id: 'mood', get label() { return t('Mood') }, get words() { return [t('Heavy'), t('A bit low'), t('Okay'), t('Good'), t('Light')] } },
  { id: 'focus', get label() { return t('Focus') }, get words() { return [t('Scattered'), t('Hard'), t('Okay'), t('Good'), t('Clear-headed')] } },
]

export const scaleWord = (s: Scale, v?: number) => (v ? SCALES.find((x) => x.id === s)!.words[v - 1] : undefined)

export const hasCheckin = (c?: CheckIn) => !!c && (c.energy != null || c.mood != null || c.focus != null || !!c.note?.trim())

/** Monday of the week that holds `d`. */
export function weekStart(d = todayKey()) {
  const day = parseDay(d).getDay() // 0 = Sunday
  return addDays(d, -((day + 6) % 7))
}
export const monthStart = (d = todayKey()) => d.slice(0, 8) + '01'
export const periodStart = (period: 'week' | 'month', d = todayKey()) => (period === 'week' ? weekStart(d) : monthStart(d))

export function reflectionQuestions(period?: 'week' | 'month') {
  return period === 'month'
    ? [t('What are you glad about this month?'), t('What did you learn about yourself?'), t('What would you like more room for?'), t('What can you let go of?')]
    : [t('What went well this week, however small?'), t('What gave you energy?'), t('What could feel lighter next week?'), t('One small thing for next week (optional)')]
}

/** Days in a period, oldest first, never past today. */
export function periodDays(period: 'week' | 'month', start: string) {
  const out: string[] = []
  const today = todayKey()
  for (let d = start; d <= today && (period === 'week' ? out.length < 7 : d.slice(0, 7) === start.slice(0, 7)); d = addDays(d, 1)) out.push(d)
  return out
}

/** Plain facts from what was entered in these days. No judgement, no totals to live up to. */
export function periodFacts(dayKeys: string[], days: Record<string, DayPlan>, habits: Item[]) {
  const set = new Set(dayKeys)
  return {
    checkins: dayKeys.filter((d) => hasCheckin(days[d]?.checkin)).length,
    rest: dayKeys.filter((d) => days[d]?.rest).length,
    habits: habits.map((h) => ({ title: h.title, n: (h.practiceDays ?? []).filter((d) => set.has(d)).length })).filter((h) => h.n > 0),
  }
}

export interface Insights {
  checkins: number
  recent: { date: string; energy?: number; mood?: number; focus?: number; rest?: boolean }[]
  /** Weekday names that tended to have more energy, if there's enough data. */
  brighterDay?: string
  /** For each habit with enough data: average energy on days with vs without it. */
  habitLinks: { title: string; withIt: number; without: number }[]
  restDays: number
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** Patterns over the last `span` days — computed on this device, only when the person asks. */
export function computeInsights(days: Record<string, DayPlan>, habits: Item[], span = 28, localeName?: string): Insights {
  const today = todayKey()
  const keys = Array.from({ length: span }, (_, i) => addDays(today, -i)).reverse()
  const entered = keys.filter((d) => hasCheckin(days[d]?.checkin))
  const withEnergy = entered.filter((d) => days[d]!.checkin!.energy != null)
  let brighterDay: string | undefined
  if (withEnergy.length >= 6) {
    const byDay = new Map<number, number[]>()
    for (const d of withEnergy) { const w = parseDay(d).getDay(); byDay.set(w, [...(byDay.get(w) ?? []), days[d]!.checkin!.energy!]) }
    const overall = avg(withEnergy.map((d) => days[d]!.checkin!.energy!))
    const best = [...byDay.entries()].filter(([, v]) => v.length >= 2).map(([w, v]) => [w, avg(v)] as const).sort((a, b) => b[1] - a[1])[0]
    if (best && best[1] - overall >= 0.5) brighterDay = parseDay(keys.find((d) => parseDay(d).getDay() === best[0])!).toLocaleDateString(localeName, { weekday: 'long' })
  }
  const habitLinks = habits.map((h) => {
    const done = new Set(h.practiceDays ?? [])
    const w = withEnergy.filter((d) => done.has(d)).map((d) => days[d]!.checkin!.energy!)
    const wo = withEnergy.filter((d) => !done.has(d)).map((d) => days[d]!.checkin!.energy!)
    return w.length >= 3 && wo.length >= 3 ? { title: h.title, withIt: avg(w), without: avg(wo) } : null
  }).filter((x): x is Insights['habitLinks'][number] => !!x && Math.abs(x.withIt - x.without) >= 0.5)
  return {
    checkins: entered.length,
    recent: entered.slice(-7).reverse().map((d) => ({ date: d, ...days[d]!.checkin, rest: days[d]!.rest })),
    brighterDay,
    habitLinks,
    restDays: keys.filter((d) => days[d]?.rest).length,
  }
}

/** The text handed to Personal AI for coaching — shown in full before anything is sent or copied. */
export function coachingText(days: Record<string, DayPlan>, reflections: Item[], span = 14) {
  const today = todayKey()
  const lines: string[] = []
  for (let i = span - 1; i >= 0; i--) {
    const d = addDays(today, -i)
    const day = days[d]
    if (!day || (!hasCheckin(day.checkin) && !day.rest)) continue
    const c = day.checkin ?? {}
    const parts = SCALES.map((s) => (c[s.id] ? `${s.label.toLowerCase()}: ${scaleWord(s.id, c[s.id])}` : '')).filter(Boolean)
    if (day.rest) parts.push(t('rest day'))
    if (c.note?.trim()) parts.push(`${t('what would help')}: ${c.note.trim()}`)
    lines.push(`- ${d}: ${parts.join(', ')}`)
  }
  const latest = reflections.filter((r) => r.answers?.some((a) => a?.trim())).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0]
  if (latest) {
    lines.push('', `${t('Latest reflection')} (${latest.date}):`)
    reflectionQuestions(latest.period).forEach((q, n) => { const a = latest.answers?.[n]?.trim(); if (a) lines.push(`${q} ${a}`) })
  }
  return lines.join('\n')
}
