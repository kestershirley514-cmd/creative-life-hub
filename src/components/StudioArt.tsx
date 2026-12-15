import type { ReactNode } from 'react'
import { MODULES, INBOX } from '../data/modules'

/**
 * Original, hand-made illustrations for each studio. Pure SVG in the app's own palette:
 * no downloads, no stock art, follows light/dark mode and never moves.
 * Classes: a-soft (backdrop), a-mid (main shape), a-deep (shade), a-paper (surface), a-line (outline).
 */
const SCENES: Record<string, ReactNode> = {
  brain: <>
    <rect className="a-paper a-line" x="17" y="13" width="26" height="35" rx="3" />
    <path className="a-line" d="M22 22h16M22 28h16M22 34h10" />
    <circle className="a-mid m-glow" cx="46" cy="42" r="7" />
    <rect className="a-deep" x="43.5" y="49" width="5" height="3.5" rx="1" />
  </>,
  memory: <g className="m-sway"><g transform="rotate(-8 32 32)">
    <rect className="a-paper a-line" x="16" y="13" width="32" height="38" rx="3" />
    <rect className="a-mid" x="20" y="17" width="24" height="23" rx="1.5" />
    <path className="a-deep" d="M20 40l8-10 6 6 4-4 6 8z" />
    <circle className="a-paper" cx="38" cy="23" r="3" />
  </g></g>,
  travel: <>
    <path className="a-line" d="M26 24v-5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5" />
    <rect className="a-mid a-line" x="15" y="24" width="34" height="24" rx="4" />
    <path className="a-deep-line" d="M24 25v22M40 25v22" />
    <path className="a-line dotted m-dash" d="M10 18c4-6 10-8 14-6" />
  </>,
  interior: <>
    <rect className="a-deep" x="18" y="22" width="28" height="18" rx="6" />
    <rect className="a-mid" x="15" y="35" width="34" height="12" rx="4" />
    <rect className="a-deep" x="11" y="31" width="8" height="17" rx="4" />
    <rect className="a-deep" x="45" y="31" width="8" height="17" rx="4" />
    <path className="a-line" d="M16 48v5M48 48v5" />
  </>,
  recipe: <>
    <path className="a-line m-steam" d="M25 26c-2-3 2-5 0-8M32 26c-2-3 2-5 0-8M39 26c-2-3 2-5 0-8" />
    <path className="a-mid a-line" d="M13 32h38a19 15 0 0 1-38 0z" />
    <path className="a-line" d="M25 50h14" />
    <path className="a-deep" d="M44 20c4-1 7 1 8 4-4 1-7-1-8-4z" />
  </>,
  learning: <>
    <rect className="a-deep" x="13" y="41" width="38" height="8" rx="2" />
    <rect className="a-mid" x="17" y="33" width="31" height="8" rx="2" />
    <rect className="a-paper a-line" x="15" y="25" width="33" height="8" rx="2" />
    <g className="m-bob"><circle className="a-mid" cx="40" cy="19" r="4.5" />
    <path className="a-line" d="M40 14.5c0-2 1-3 2.5-3.5" /></g>
  </>,
  entertainment: <>
    <rect className="a-mid" x="11" y="15" width="42" height="29" rx="4" />
    <path className="a-paper m-glow" d="M28 23l11 6.5-11 6.5z" />
    <path className="a-line" d="M32 44v6M25 51h14" />
  </>,
  rhythm: <>
    <circle className="a-mid m-bob" cx="39" cy="24" r="10" />
    <g className="a-paper m-drift">
      <circle cx="24" cy="39" r="7" /><circle cx="33" cy="35" r="9" /><circle cx="43" cy="40" r="6" />
      <rect x="17" y="39" width="32" height="8" rx="4" />
    </g>
  </>,
  life: <>
    <path className="a-line" d="M32 39V25" />
    <g className="m-leaf"><path className="a-mid" d="M32 31c-8 0-11-5-11-10 6 0 11 4 11 10z" />
    <path className="a-mid" d="M32 27c0-6 4-11 11-11 0 7-4 11-11 11z" /></g>
    <path className="a-deep" d="M21 39h22l-3 12H24z" />
  </>,
  mindful: <>
    <g className="m-breathe"><path className="a-deep" d="M32 45c-10 0-16-6-17-14 8 0 14 4 17 14z" />
    <path className="a-deep" d="M32 45c10 0 16-6 17-14-8 0-14 4-17 14z" />
    <path className="a-mid" d="M32 20c7 7 7 18 0 25-7-7-7-18 0-25z" /></g>
    <path className="a-line" d="M16 51h32M23 55h18" />
  </>,
  ai: <>
    <path className="a-mid m-twinkle" d="M27 16c1 9 3 12 12 14-9 2-11 5-12 14-1-9-3-12-12-14 9-2 11-5 12-14z" />
    <path className="a-deep m-twinkle late" d="M45 12c.6 4 1.5 5 5 6-3.5 1-4.4 2-5 6-.6-4-1.5-5-5-6 3.5-1 4.4-2 5-6z" />
    <circle className="a-deep" cx="46" cy="44" r="2.5" />
  </>,
  later: <>
    <path className="a-line" d="M27 22c-2-3 2-5 0-8M34 22c-2-3 2-5 0-8" />
    <path className="a-mid a-line" d="M17 27h26v8a13 13 0 0 1-26 0z" />
    <path className="a-line" d="M43 30a5 5 0 0 1 0 10" />
    <path className="a-line" d="M20 51h20" />
  </>,
  backup: <>
    <rect className="a-deep" x="15" y="20" width="34" height="9" rx="2" />
    <rect className="a-mid a-line" x="17" y="29" width="30" height="19" rx="2" />
    <path className="a-line" d="M28 36h8" />
  </>,
  inbox: <>
    <path className="a-mid a-line" d="M14 36l6-14h24l6 14v10a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2z" />
    <path className="a-line" d="M14 36h10l2 4h12l2-4h10" />
  </>,
}

const EXTRA_HUES: Record<string, string> = { later: 'var(--hue-sand)', backup: 'var(--hue-sky)' }
const hueOf = (id: string) => EXTRA_HUES[id] ?? (MODULES.find((m) => m.id === id) ?? INBOX).hue

/** Small square illustration, e.g. in the studio list. Decorative: the name is always written next to it. */
export function StudioArt({ id, size = 56 }: { id: string; size?: number }) {
  return (
    <svg className="studio-art" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false"
      style={{ ['--art-hue' as string]: hueOf(id) }}>
      <circle className="a-soft" cx="32" cy="33" r="29" />
      {SCENES[id] ?? SCENES.inbox}
    </svg>
  )
}

/** A calm, wide banner at the top of a studio. Decorative only. With `moving`, a few shapes drift very slowly for about a minute, then rest. */
export function StudioBanner({ id, moving = false }: { id: string; moving?: boolean }) {
  return (
    <svg className={`studio-banner${moving ? ' moving' : ''}`} viewBox="0 0 320 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"
      style={{ ['--art-hue' as string]: hueOf(id) }}>
      <rect className="a-wash" width="320" height="96" />
      <circle className="a-soft m-drift slow" cx="34" cy="104" r="62" />
      <circle className="a-soft m-drift slow late" cx="300" cy="-6" r="40" />
      <circle className="a-mid faint m-bob" cx="150" cy="22" r="4" />
      <circle className="a-mid faint m-bob late" cx="172" cy="70" r="6" />
      <circle className="a-mid faint" cx="118" cy="62" r="2.5" />
      <g transform="translate(206 2) scale(1.45)">
        <circle className="a-soft" cx="32" cy="33" r="29" />
        {SCENES[id] ?? SCENES.inbox}
      </g>
    </svg>
  )
}
