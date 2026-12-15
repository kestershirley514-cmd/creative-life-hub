import { NL } from './nl'

/**
 * Tiny translation layer. Interface text is written in English in the code and wrapped in t().
 * In Dutch, t() looks the English text up in the Dutch dictionary; anything missing falls back to English.
 * Placeholders like {n} or {title} are filled from vars.
 */
export type Lang = 'en' | 'nl'
export type LangPref = 'auto' | Lang

let lang: Lang = 'en'

export function resolveLang(pref: LangPref | undefined): Lang {
  if (pref === 'en' || pref === 'nl') return pref
  if (typeof navigator === 'undefined') return 'en'
  // Dutch if Dutch is anywhere in the device's language list, or the region is the Netherlands/Belgium (e.g. en-NL).
  const list = [...(navigator.languages ?? []), navigator.language ?? ''].map((l) => l.toLowerCase())
  return list.some((l) => l.startsWith('nl') || l.endsWith('-nl') || l.endsWith('-be')) ? 'nl' : 'en'
}

export function setLang(l: Lang) {
  lang = l
  if (typeof document !== 'undefined') document.documentElement.lang = l
}
export const getLang = () => lang

/** Locale for dates and numbers: the device's own for English, Dutch (Netherlands) for Dutch. */
export const locale = (): string | undefined => (lang === 'nl' ? 'nl-NL' : undefined)

export function t(s: string, vars?: Record<string, string | number>): string {
  let out = lang === 'nl' ? (NL[s] ?? s) : s
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  return out
}

/** Singular/plural: tn(n, '{n} item', '{n} items'). */
export function tn(n: number, one: string, other: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : other, { n, ...vars })
}
