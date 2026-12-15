import { t } from '../i18n'
import type { MedType } from './types'

/**
 * Mindful Moments: a small library of original written sessions (text written for this app).
 * There is no built-in voice recording: people can add their own recording or licensed audio,
 * with its source and license kept alongside it.
 */

export const MED_TYPES: { id: MedType; label: string; icon: string }[] = [
  { id: 'breathing', get label() { return t('Breathing') }, icon: '🌬️' },
  { id: 'meditation', get label() { return t('Meditation') }, icon: '🪷' },
  { id: 'bodyscan', get label() { return t('Body scan') }, icon: '🫶' },
  { id: 'grounding', get label() { return t('Grounding') }, icon: '🌳' },
  { id: 'focus', get label() { return t('Focus reset') }, icon: '🎯' },
  { id: 'kindness', get label() { return t('Self-compassion') }, icon: '💗' },
  { id: 'sleep', get label() { return t('Sleep & wind-down') }, icon: '🌙' },
]
export const medType = (id?: MedType) => MED_TYPES.find((m) => m.id === id) ?? MED_TYPES[1]

export type Length = 'short' | 'medium' | 'long'
export const LENGTHS: { id: Length; label: string; test: (m: number) => boolean }[] = [
  { id: 'short', get label() { return t('1–5 min') }, test: (m) => m <= 5 },
  { id: 'medium', get label() { return t('5–10 min') }, test: (m) => m > 5 && m <= 10 },
  { id: 'long', get label() { return t('10–20 min') }, test: (m) => m > 10 },
]

/** A breathing rhythm: phase text and seconds. */
export type BreathPhase = { label: string; seconds: number; kind: 'in' | 'out' | 'hold' }

export interface Session {
  id: string
  type: MedType
  minutes: number
  title: string
  intro: string
  /** Written guidance, one calm step at a time. */
  steps: string[]
  breath?: BreathPhase[]
}

const IN = () => t('Breathe in')
const OUT = () => t('Breathe out')
const HOLD = () => t('Hold gently')

/** Built in, original text. Getters so they follow the chosen language. */
export const SESSIONS: Session[] = [
  {
    id: 'three-breaths', type: 'breathing', minutes: 2,
    get title() { return t('Three calm breaths') },
    get intro() { return t('A tiny pause. Good for between two things.') },
    get steps() { return [t('Sit or stand however is comfortable.'), t('Breathe in through your nose, a little slower than usual.'), t('Let the breath out through your mouth, as if you are sighing.'), t('Do that two more times. No need to count perfectly.'), t('Notice one thing that feels a little softer now. That is enough.')] },
    get breath(): BreathPhase[] { return [{ kind: 'in', label: IN(), seconds: 4 }, { kind: 'out', label: OUT(), seconds: 6 }] },
  },
  {
    id: 'box-breathing', type: 'breathing', minutes: 4,
    get title() { return t('Square breathing') },
    get intro() { return t('Four even sides: in, hold, out, hold. Shorten any side if it feels like too much.') },
    get steps() { return [t('Breathe in while you count to four.'), t('Hold gently for four — or skip holding if you prefer.'), t('Breathe out for four.'), t('Rest for four before the next breath.'), t('Repeat for as long as it feels good, then let your breathing find its own pace.')] },
    get breath(): BreathPhase[] { return [{ kind: 'in', label: IN(), seconds: 4 }, { kind: 'hold', label: HOLD(), seconds: 4 }, { kind: 'out', label: OUT(), seconds: 4 }, { kind: 'hold', label: HOLD(), seconds: 4 }] },
  },
  {
    id: 'sit-quietly', type: 'meditation', minutes: 7,
    get title() { return t('Just sitting') },
    get intro() { return t('A simple meditation: noticing, without having to change anything.') },
    get steps() { return [t('Find a position that feels supported. Eyes open or closed, both are fine.'), t('Notice where your body touches the chair, the floor or the bed.'), t('Let your attention rest on your breathing. Just notice it, without steering.'), t('Thoughts will come. That is normal — it is what minds do.'), t('When you notice you have drifted off, kindly come back to one breath.'), t('Coming back is the whole practice. Each time counts the same.'), t('When you are ready, look around the room and name three things you see.')] },
  },
  {
    id: 'short-body-scan', type: 'bodyscan', minutes: 8,
    get title() { return t('Short body scan') },
    get intro() { return t('A slow walk of attention through your body, from feet to head.') },
    get steps() { return [t('Lie down or sit comfortably. Let your hands rest.'), t('Bring your attention to your feet. Warm, cool, tingling or nothing at all — all fine.'), t('Move up to your legs and knees. Notice, then let go.'), t('Your belly and back. Notice how they move a little with your breath.'), t('Your shoulders. See if they would like to drop a centimetre.'), t('Your arms and hands. Perhaps wiggle your fingers.'), t('Your neck, jaw and face. Let your jaw hang a little looser.'), t('Now notice your whole body at once, breathing.'), t('Come back slowly. Move a little before you get up.')] },
  },
  {
    id: 'five-four-three', type: 'grounding', minutes: 3,
    get title() { return t('5-4-3-2-1 grounding') },
    get intro() { return t('Using your senses to arrive back in the here and now.') },
    get steps() { return [t('Name five things you can see.'), t('Four things you can feel — your clothes, the chair, the air.'), t('Three things you can hear.'), t('Two things you can smell, or two smells you like.'), t('One thing you can taste, or one kind word for yourself.'), t('Take one slower breath. You are here.')] },
  },
  {
    id: 'focus-reset', type: 'focus', minutes: 3,
    get title() { return t('Focus reset') },
    get intro() { return t('For when your head has too many tabs open.') },
    get steps() { return [t('Stop for a moment. You don’t have to finish the sentence you were in.'), t('Breathe out a little longer than you breathe in, three times.'), t('Write down — or just think — everything that is buzzing around. Quick capture is fine.'), t('Pick one small thing to do next. Only the next step.'), t('Put everything else on Later for now. It will wait.'), t('Start with that one thing, for just a few minutes.')] },
  },
  {
    id: 'kind-to-yourself', type: 'kindness', minutes: 6,
    get title() { return t('Being kind to yourself') },
    get intro() { return t('For moments when you are hard on yourself.') },
    get steps() { return [t('Put a hand on your chest or your arm, if that feels okay.'), t('Notice what is hard right now, in a few words.'), t('Remind yourself: this is a hard moment, and hard moments are part of being human.'), t('Ask yourself: what would I say to a good friend who felt this way?'), t('Say that to yourself, quietly or in your head.'), t('Breathe in that kindness. Breathe out a little of the pressure.'), t('You don’t have to fix anything right now.')] },
  },
  {
    id: 'wind-down', type: 'sleep', minutes: 12,
    get title() { return t('Winding down for sleep') },
    get intro() { return t('Slowly letting the day go. It is fine to fall asleep halfway.') },
    get steps() { return [t('Lie down in a way that feels comfortable. Dim the light.'), t('Let your breathing become a bit slower and longer on the way out.'), t('Think of one moment today that was okay, however small.'), t('Anything still on your mind can wait until tomorrow. You can picture putting it in a box.'), t('Let your forehead and eyes become heavy.'), t('Let your shoulders sink into the bed.'), t('Let your hands and feet become warm and heavy.'), t('Count your breaths backwards from ten. If you lose count, simply start again.'), t('Nothing more to do. Just resting.')] },
    get breath(): BreathPhase[] { return [{ kind: 'in', label: IN(), seconds: 4 }, { kind: 'out', label: OUT(), seconds: 7 }] },
  },
  {
    id: 'long-sit', type: 'meditation', minutes: 15,
    get title() { return t('A longer quiet sit') },
    get intro() { return t('More room for stillness. Stop whenever you like.') },
    get steps() { return [t('Settle in. Let the room be as it is.'), t('Notice your breathing for a few minutes.'), t('Widen your attention to sounds around you, near and far.'), t('Notice sensations in your body as they come and go.'), t('Notice thoughts as if they are clouds drifting by. No need to follow them.'), t('Rest in simply being here for a while.'), t('Before you finish, think of one small thing you would like for the rest of the day.'), t('Slowly open your eyes, stretch, and carry on at your own pace.')] },
  },
]

export const sessionById = (id: string) => SESSIONS.find((s) => s.id === id)

export const LICENSE_CHOICES = ['Own recording', 'Recorded for me, with permission', 'Licensed (e.g. Creative Commons)', 'Bought for personal use', 'Other']

export const fmtTime = (sec: number) => {
  if (!isFinite(sec) || sec < 0) sec = 0
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
