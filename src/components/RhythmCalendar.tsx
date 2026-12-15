import { useState } from 'react'
import { t } from '../i18n'
import { todayKey } from '../data/db'
import { addDays, fmtDay } from '../data/dates'
import { SCALES, hasCheckin, scaleWord, weekStart } from '../data/rhythm'
import type { DayPlan } from '../data/types'

/**
 * Four calm weeks at a glance. Each day shows three soft bars — energy, mood, focus — shaded lighter → deeper
 * (one hue, five steps). No scores, no streaks, no red. Tap a day to read it in words; a table is one tap away.
 */
export function RhythmCalendar({ days }: { days: Record<string, DayPlan> }) {
  const today = todayKey()
  const first = weekStart(addDays(today, -21))
  const cells = Array.from({ length: 28 }, (_, i) => addDays(first, i))
  const filled = cells.filter((d) => d <= today && (hasCheckin(days[d]?.checkin) || days[d]?.rest))
  const [sel, setSel] = useState<string | undefined>(filled.at(-1))
  const weekdays = cells.slice(0, 7).map((d) => fmtDay(d, { weekday: 'narrow' }))
  const describe = (d: string) => {
    const c = days[d]?.checkin ?? {}
    const parts = SCALES.map((s) => (c[s.id] ? `${s.label}: ${scaleWord(s.id, c[s.id])}` : '')).filter(Boolean)
    if (days[d]?.rest) parts.push(t('rest day 🌿'))
    return parts.length ? parts.join(' · ') : t('Nothing filled in — that’s fine.')
  }

  return (
    <section className="card stack-sm" aria-labelledby="cal-h">
      <h2 id="cal-h" className="label">{t('Four weeks at a glance')}</h2>
      <div className="rc-grid" role="group" aria-label={t('Four weeks at a glance')}>
        {weekdays.map((w, i) => <span key={'w' + i} className="rc-wd" aria-hidden="true">{w}</span>)}
        {cells.map((d) => {
          const future = d > today
          const c = days[d]?.checkin ?? {}
          const label = `${fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}: ${describe(d)}`
          return (
            <button key={d} type="button" className={`rc-day${d === today ? ' today' : ''}${sel === d ? ' sel' : ''}`}
              disabled={future} aria-pressed={sel === d} aria-label={future ? fmtDay(d) : label} onClick={() => setSel(d)}>
              {SCALES.map((s) => <span key={s.id} className={`rc-bar${c[s.id] ? ` l${c[s.id]}` : ''}`} />)}
              {days[d]?.rest && <span className="rc-rest" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <div className="rc-legend muted small" aria-hidden="true">
        <span>{t('Top: energy · middle: mood · bottom: focus')}</span>
        <span className="rc-scale">{t('lower')} {[1, 2, 3, 4, 5].map((l) => <span key={l} className={`rc-sw l${l}`} />)} {t('higher')}</span>
        <span className="rc-scale"><span className="rc-sw" /> {t('not filled in')} <span className="rc-sw rest-sw" /> {t('rest day')}</span>
      </div>
      {sel && (
        <p className="rc-detail" aria-live="polite"><strong>{fmtDay(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</strong><br />{describe(sel)}</p>
      )}
      {filled.length > 0 && (
        <details className="full">
          <summary className="btn-link">{t('Show as a table')}</summary>
          <table className="rc-table">
            <thead><tr><th scope="col">{t('Day')}</th>{SCALES.map((s) => <th key={s.id} scope="col">{s.label}</th>)}</tr></thead>
            <tbody>
              {[...filled].reverse().map((d) => (
                <tr key={d}>
                  <th scope="row">{fmtDay(d)}{days[d]?.rest ? ' 🌿' : ''}</th>
                  {SCALES.map((s) => <td key={s.id}>{scaleWord(s.id, days[d]?.checkin?.[s.id]) ?? '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  )
}

