import { getLang, t } from '../i18n'
import type { AiModel, Item } from '../data/types'
import { placeInfo } from '../data/modules'
import { reflectionQuestions } from '../data/rhythm'

/**
 * Personal AI: everything here runs only when the person presses Send after reviewing
 * exactly what will go out. Nothing runs in the background; photos, files and links are never included.
 */

/** Set by "Ask Personal AI about this" so the AI page opens with that item already picked. */
export const AI_PRESELECT = 'clh.ai-preselect'

export type AiTask = 'steps' | 'summary' | 'ideas' | 'ask' | 'coach'

/** Set by My Rhythm: a summary of what the person entered, shown and removable before anything is sent. */
export const AI_CONTEXT = 'clh.ai-context'
export interface AiContext { label: string; text: string }

export const AI_TASKS: { id: AiTask; label: string; hint: string; needsQuestion?: boolean; maxItems?: number }[] = [
  { id: 'steps', get label() { return t("Break into small steps") }, get hint() { return t("Turns one thing into tiny, doable steps.") }, maxItems: 1 },
  { id: 'summary', get label() { return t("Summarise") }, get hint() { return t("A short, calm summary of what you pick.") } },
  { id: 'ideas', get label() { return t("Give me ideas") }, get hint() { return t("A few gentle ideas or next moves.") } },
  { id: 'ask', get label() { return t("Ask a question") }, get hint() { return t("Ask anything about what you pick.") }, needsQuestion: true },
  { id: 'coach', get label() { return t("Gentle coaching") }, get hint() { return t("A kind look at what you noted, with one small, optional next step. No scores, no diagnosis.") } },
]

export const AI_MODELS: { id: AiModel; label: string }[] = [
  { id: 'claude-opus-5-5', get label() { return t("Claude Opus 5.5 (most capable)") } },
  { id: 'claude-sonnet-5-5', get label() { return t("Claude Sonnet 5.5 (faster)") } },
  { id: 'claude-haiku-5-5', get label() { return t("Claude Haiku 5.5 (fastest, lowest cost)") } },
]

/** Hard limit so a request never silently drops text: above it we ask to pick fewer items. */
export const MAX_CHARS = 24000
export const MAX_ITEMS = 8

const systemText = () => [
  t('You are a calm, kind personal assistant inside a private notes app used by someone with ADHD.'),
  t('Keep answers short, concrete and encouraging. Use plain language and short lines.'),
  t('Never shame, never pressure, no deadlines unless asked. Offer at most 5 points.'),
  t('Only use the notes given; if something is missing, say so briefly instead of guessing.'),
  ...(getLang() === 'nl' ? ['Always reply in Dutch (Nederlands), whatever language the notes are in.'] : []),
].join(' ')

const TASK_TEXT: Record<AiTask, string> = {
  get steps() { return t(TASK_EN.steps) },
  get summary() { return t(TASK_EN.summary) },
  get ideas() { return t(TASK_EN.ideas) },
  get ask() { return t(TASK_EN.ask) },
  get coach() { return t(TASK_EN.coach) },
}
const TASK_EN: Record<AiTask, string> = {
  steps: 'Break this into 3 to 7 tiny, concrete steps, each doable in about 10 minutes or less. Reply with only the steps, one per line, no numbering, no extra text.',
  summary: 'Summarise this in a few short lines. Keep it friendly.',
  ideas: 'Suggest up to 5 small, practical ideas or next moves. One per line.',
  ask: 'Answer the question below using these notes.',
  coach: 'Be a gentle, supportive coach. Reflect back what you notice in a kind, non-judgemental way. Never score, diagnose or pressure; rest counts as a good choice. End with exactly one small, optional next step.',
}

const KIND_EN: Partial<Record<Item['kind'], string>> = { thought: 'Thought', task: 'Task', idea: 'Idea', link: 'Link', photo: 'Photo', note: 'Note', document: 'Document', memory: 'Memory', album: 'Album', trip: 'Trip', journal: 'Journal', room: 'Room', recipe: 'Recipe', list: 'List', goal: 'Goal', media: 'Watch & read', bucket: 'Bucket list', project: 'Project', quote: 'Quote', habit: 'Habit', routine: 'Routine', reflection: 'Reflection', meditation: 'Meditation' }

/** The exact plain text sent for one item: only these fields, nothing else. */
export function itemText(i: Item): string {
  const lines = [`## ${i.title}`, `${t('Type')}: ${t(KIND_EN[i.kind] ?? i.kind)} — ${placeInfo(i.place).name}`]
  if (i.date) lines.push(`${t('Date')}: ${i.date}${i.endDate ? ` – ${i.endDate}` : ''}`)
  if (i.location) lines.push(`${t('Place')}: ${i.location}`)
  if (i.tags?.length) lines.push(`${t('Tags')}: ${i.tags.join(', ')}`)
  if (i.notes?.trim()) lines.push(`${t('Notes')}:\n${i.notes.trim()}`)
  if (i.steps?.length) lines.push(`${t('Steps')}:\n${i.steps.map((s) => `- [${s.done ? 'x' : ' '}] ${s.text}`).join('\n')}`)
  if (i.ingredients?.length) lines.push(`${t('Ingredients')}:\n${i.ingredients.join('\n')}`)
  if (i.method?.length) lines.push(`${t('Method')}:\n${i.method.join('\n')}`)
  if (i.answers?.some((a) => a?.trim())) lines.push(reflectionQuestions(i.period).map((q, n) => i.answers?.[n]?.trim() ? `${q}\n${i.answers[n].trim()}` : '').filter(Boolean).join('\n'))
  return lines.join('\n')
}

export function buildPrompt(task: AiTask, question: string, items: Item[], context?: AiContext | null): { system: string; user: string } {
  const parts = [TASK_TEXT[task]]
  if (question.trim()) parts.push(`${task === 'ask' ? t('Question') : t('Extra wish')}: ${question.trim()}`)
  if (context) parts.push(`${context.label}:\n${context.text}`)
  if (items.length) parts.push(t('My notes:') + '\n\n' + items.map(itemText).join('\n\n'))
  return { system: systemText(), user: parts.join('\n\n') }
}

/** Text for the copy & paste route: the same content, as one block. */
export function copyText(p: { system: string; user: string }) { return `${p.system}\n\n${p.user}` }

/** Parse a "steps" answer into clean lines. */
export function toStepLines(text: string): string[] {
  return text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)]|\[[ x]\])\s*/i, '').trim()).filter(Boolean).slice(0, 12)
}

export type AiErrorKind = 'key' | 'limit' | 'network' | 'refusal' | 'other'
export class AiError extends Error {
  kind: AiErrorKind
  constructor(kind: AiErrorKind, message: string) { super(message); this.kind = kind }
}

/** Sends one request to Anthropic with the person's own key. The SDK is loaded only when needed. */
export async function askClaude(apiKey: string, model: AiModel, prompt: { system: string; user: string }): Promise<string> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  // A personal, local-only app: the key belongs to the person using this device and goes only to Anthropic.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })
  try {
    const params = {
      model,
      max_tokens: 16000,
      output_config: { effort: 'medium' as const },
      system: prompt.system,
      messages: [{ role: 'user' as const, content: prompt.user }],
    }
    // Opus and Sonnet: if a safety check declines, the API retries on a fallback model in the same call.
    const res = model === 'claude-haiku-5-5'
      ? await client.messages.create(params)
      : await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
    if (res.stop_reason === 'refusal') throw new AiError('refusal', t('Claude chose not to answer this one. Try different wording or fewer notes.'))
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim()
    if (!text) throw new AiError('other', t('No answer came back. You can try again.'))
    if (res.stop_reason === 'max_tokens') return text + '\n\n' + t('(The answer was cut off because it got very long.)')
    return text
  } catch (err) {
    if (err instanceof AiError) throw err
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AiError('key', t('Your API key was not accepted. Check it in Settings → Personal AI.'))
    if (err instanceof Anthropic.RateLimitError) throw new AiError('limit', t('Claude is busy or your usage limit was reached. Try again in a little while.'))
    if (err instanceof Anthropic.APIConnectionError) throw new AiError('network', t('Could not reach Anthropic. Check your connection and try again.'))
    if (err instanceof Anthropic.APIError) throw new AiError('other', t('Anthropic returned an error ({status}). Nothing was changed in your notes.', { status: err.status ?? '?' }))
    throw new AiError('other', t('Something went wrong. Nothing was changed in your notes.'))
  }
}

/** The key lives only in this browser's storage — never in backups or settings. */
const KEY = 'clh.ai-key'
export const aiKey = {
  get: () => { try { return localStorage.getItem(KEY) ?? '' } catch { return '' } },
  set: (v: string) => localStorage.setItem(KEY, v.trim()),
  forget: () => localStorage.removeItem(KEY),
}
