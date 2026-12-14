const UNICODE: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 }

function num(s: string): number | null {
  s = s.trim()
  if (UNICODE[s] != null) return UNICODE[s]
  let m = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛])$/)
  if (m) return Number(m[1]) + UNICODE[m[2]]
  m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (m) return Number(m[1]) + Number(m[2]) / Number(m[3])
  m = s.match(/^(\d+)\/(\d+)$/)
  if (m) return Number(m[1]) / Number(m[2])
  m = s.match(/^\d+(?:[.,]\d+)?$/)
  if (m) return Number(s.replace(',', '.'))
  return null
}

function fmt(n: number, comma: boolean) {
  const nice: [number, string][] = [[0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1 / 3, '⅓'], [2 / 3, '⅔']]
  const whole = Math.floor(n), frac = n - whole
  if (n < 10) {
    for (const [v, ch] of nice) if (Math.abs(frac - v) < 0.02) return whole ? `${whole}${ch}` : ch
  }
  const r = n >= 20 ? Math.round(n) : Math.round(n * 10) / 10
  const s = String(r)
  return comma ? s.replace('.', ',') : s
}

const QTY = String.raw`(\d+\s+\d+\/\d+|\d+\/\d+|\d+\s*[½¼¾⅓⅔⅛]|[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?)`
const LEAD = new RegExp(`^\\s*${QTY}(?:\\s*[-–]\\s*${QTY})?(.*)$`)

/** Scales the amount at the start of an ingredient line: "200 g pasta" × 1.5 → "300 g pasta". */
export function scaleLine(line: string, factor: number): string {
  if (factor === 1) return line
  const m = line.match(LEAD)
  if (!m) return line
  const comma = /\d,\d/.test(line)
  const a = num(m[1]), b = m[2] ? num(m[2]) : null
  if (a == null) return line
  return `${fmt(a * factor, comma)}${b != null ? `–${fmt(b * factor, comma)}` : ''}${m[3]}`
}

/** Splits pasted text into clean lines (drops bullets and numbering). */
export const toLines = (text: string) =>
  text.split('\n').map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim()).filter(Boolean)
