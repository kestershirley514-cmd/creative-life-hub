export type ModuleId =
  | 'ai' | 'memory' | 'brain' | 'travel' | 'interior'
  | 'recipe' | 'learning' | 'entertainment' | 'life' | 'rhythm' | 'mindful'

/** Where an item lives. 'inbox' = captured but not yet sorted. */
export type Place = ModuleId | 'inbox'

export type CaptureKind = 'thought' | 'task' | 'idea' | 'link' | 'photo' | 'note' | 'document' | 'memory' | 'album' | 'trip' | 'journal' | 'room' | 'recipe' | 'list' | 'goal' | 'media' | 'bucket' | 'project' | 'quote' | 'habit' | 'routine' | 'reflection' | 'meditation'

/** active = normal, later = parking lot (no penalty), done = finished */
export type ItemStatus = 'active' | 'later' | 'done'

export interface Step {
  id: string
  text: string
  done: boolean
  /** Where it came from, e.g. the recipe name on a shopping list. */
  from?: string
}

export interface Word {
  id: string
  term: string
  meaning: string
  /** Marked "I knew it" last time it was practised. */
  known: boolean
  /** Times practised. */
  seen: number
}

export type MedType = 'meditation' | 'breathing' | 'bodyscan' | 'sleep' | 'focus' | 'grounding' | 'kindness'

export type EntType = 'film' | 'series' | 'book' | 'podcast' | 'game'
export type EntState = 'want' | 'now' | 'done'

export interface Meal {
  recipeId?: string
  text?: string
}

export interface Item {
  id: string
  place: Place
  kind: CaptureKind
  title: string
  notes?: string
  url?: string
  mediaIds?: string[]
  steps?: Step[]
  /** Lower-case, without '#'. */
  tags?: string[]
  /** When it happened (YYYY-MM-DD). Used by Memory Studio's timeline. */
  date?: string
  /** Free text, e.g. "Nonna's garden, Lecce". */
  location?: string
  /** For memories: the album item this belongs to. */
  albumId?: string
  /** Last day (YYYY-MM-DD), for trips. `date` is the first day. */
  endDate?: string
  /** For journal entries: the trip they belong to. */
  parentId?: string
  /** Trip plan: activities on a day, or ideas/places without a day yet. */
  itinerary?: PlanEntry[]
  /** Trip photo list: little photo assignments to look forward to. A photo ticks it off; no score. */
  photoList?: PhotoTask[]
  /** Trip packing checklist. */
  packing?: Step[]
  /** Trip budget (optional). */
  budget?: { total?: number; currency: string }
  expenses?: Expense[]
  /** Interior: colours for the moodboard (#rrggbb). */
  palette?: string[]
  /** Recipe: one ingredient per line, e.g. "200 g spaghetti". */
  ingredients?: string[]
  /** Recipe: one step per line. */
  method?: string[]
  servings?: number
  /** Recipe: free text, e.g. "45 min". */
  duration?: string
  favorite?: boolean
  /** Learning: vocabulary / flashcards. */
  words?: Word[]
  /** Learning: days (YYYY-MM-DD) with practice. Shown calmly — never as a streak. */
  practiceDays?: string[]
  /** Entertainment */
  entType?: EntType
  entState?: EntState
  /** 1–5, optional. */
  rating?: number
  /** e.g. "S2 E4" or "page 120". */
  progress?: string
  /** e.g. Netflix, library, Kindle. */
  platform?: string
  /** YYYY-MM-DD: when finished / done. */
  doneOn?: string
  /** My Rhythm: routines belong to the morning or the evening. Habits use practiceDays for the days they happened. */
  routineTime?: 'morning' | 'evening'
  /** My Rhythm: reflection for a week or a month; `date` is the first day of that period. */
  period?: 'week' | 'month'
  /** My Rhythm: answers to the reflection questions, in question order. All optional. */
  answers?: string[]
  /** Mindful Moments: the person's own (or licensed) audio session. */
  medType?: MedType
  /** Rough length in minutes — a guide, never a target. */
  minutes?: number
  narrator?: string
  /** Where the audio comes from, e.g. "My own recording" or a website. */
  audioSource?: string
  /** License or permission, e.g. "Own recording", "CC BY 4.0", "Bought, personal use". */
  audioLicense?: string
  status: ItemStatus
  createdAt: number
  updatedAt: number
}

export interface PhotoTask {
  id: string
  text: string
  /** Optional where/when or a small photo tip. */
  hint?: string
  /** The photo that ticks it off (stored in media, listed in the trip's mediaIds). */
  mediaId?: string
  done: boolean
}

export interface PlanEntry {
  id: string
  /** YYYY-MM-DD; missing = "some day" idea or place to see. */
  day?: string
  /** HH:MM, optional. */
  time?: string
  text: string
  done: boolean
}

export type ExpenseCategory = 'travel' | 'stay' | 'food' | 'fun' | 'other'

export interface Expense {
  id: string
  label: string
  amount: number
  category: ExpenseCategory
}

export interface Media {
  id: string
  itemId: string
  blob: Blob
  type: string
  /** Original file name, for documents. */
  name?: string
  /** Small preview for fast lists. Not included in backups; rebuilt from the photo when needed. */
  thumb?: Blob
  createdAt: number
}

/** Today's top 3. Exactly 3 slots, each an item id or null. */
export interface DayPlan {
  date: string // YYYY-MM-DD (local)
  slots: (string | null)[]
  /** What's for dinner (Recipe Studio week plan). */
  meal?: Meal
  /** Optional daily check-in. Each answer is optional; nothing is scored. */
  checkin?: CheckIn
  /** A rest day — rest counts. */
  rest?: boolean
  /** Routine steps ticked on this day: routine id → step ids. A new day starts fresh. */
  routines?: Record<string, string[]>
  /** Routines shown in their short version today. */
  short?: string[]
  /** Habits, routines or the check-in set aside for today ('checkin' for the check-in). Nothing carries over. */
  skipped?: string[]
}

/** 1–5 on a gentle word scale (low … plenty). Never shown as a score. */
export interface CheckIn {
  energy?: number
  mood?: number
  focus?: number
  /** "What would help today?" */
  note?: string
}

export type TextSize = 's' | 'm' | 'l' | 'xl'
export type Density = 'comfortable' | 'compact'
export type MotionPref = 'system' | 'reduced' | 'full'
export type ThemePref = 'system' | 'light' | 'dark'

export interface Settings {
  name: string
  textSize: TextSize
  density: Density
  motion: MotionPref
  theme: ThemePref
  /** Quiet mode: hides optional home sections and counts. */
  quiet: boolean
  /** Focus mode: home shows only the next step and top 3. */
  focus: boolean
  showUpcoming: boolean
  /** One quiet line on Home when a backup would be wise. */
  backupNudge: boolean
  sounds: boolean
  /** Store photos at full original size (uses much more space). */
  keepOriginals: boolean
  notifications: boolean
  /** Personal AI is off until the person turns it on. */
  aiEnabled: boolean
  /** 'copy' = build the text and copy it (nothing is sent); 'claude' = send to Anthropic with the person's own key. */
  aiProvider: AiProvider
  aiModel: AiModel
  /** Interface language: 'auto' follows the device. */
  language: 'auto' | 'en' | 'nl'
  /** A quiet link on Home to the optional daily check-in. */
  checkinOnHome: boolean
  /** Mindful Moments favourites: built-in session ids and own audio item ids. */
  mindfulFavorites: string[]
  /** Calm illustrations for the studios. */
  illustrations: boolean
  /** Slow, gentle movement in the studio banners. Off by default; device/app reduced motion always wins. */
  artMotion: boolean
}

export type AiProvider = 'copy' | 'claude'
export type AiModel = 'claude-opus-5-5' | 'claude-sonnet-5-5' | 'claude-haiku-5-5'

export const DEFAULT_SETTINGS: Settings = {
  name: '',
  textSize: 'm',
  density: 'comfortable',
  motion: 'system',
  theme: 'system',
  quiet: false,
  focus: false,
  showUpcoming: false,
  backupNudge: true,
  sounds: false,
  keepOriginals: false,
  notifications: false,
  aiEnabled: false,
  aiProvider: 'copy',
  aiModel: 'claude-opus-5-5',
  language: 'auto',
  checkinOnHome: true,
  mindfulFavorites: [],
  illustrations: true,
  artMotion: false,
}
