# Creative Life Hub — ADHD-friendly definitive architecture

## Product
One private, colorful-but-calm, mobile-first PWA with nine modules. The app should reduce cognitive load, not become another source of tasks or stimulation.

## UX principles — non-negotiable
1. Calm first: generous whitespace, restrained palette, clear typography, limited simultaneous choices.
2. One thing at a time: home screen shows today's top 3 priorities and one suggested next action.
3. Progressive disclosure: show essentials first; details and advanced controls on demand.
4. Predictability: stable navigation, consistent labels, same placement and behavior across modules.
5. Quick capture: one-tap capture for thought, task, photo, link or idea; categorize later.
6. Externalize memory: visible reminders, saved drafts, checklists and clear next steps.
7. Gentle planning: break tasks into small actions; allow "Later" and "Not now" without penalty.
8. No guilt mechanics: no streak loss, red overdue walls, shaming copy or productivity scores.
9. Sensory control: quiet mode, focus mode, reduced motion, adjustable text/density; sounds and notifications off by default.
10. Clear completion: autosave, undo where possible, visible saved state and forgiving forms.

## Visual direction
Soft, warm, muted base colors with a few cheerful accents. Colorful and playful through illustrations and small details, not through many competing bright panels. Strong contrast for text. Avoid busy backgrounds, excessive badges, animated decoration and infinite feeds.

## Ten modules
1. Personal AI — optional, user-triggered assistant; selected sources only.
2. Memory Studio — private albums, photos, stories and timeline.
3. My Second Brain — notes, ideas, links, tags, documents and search.
4. Travel Studio — trips, itinerary, places, documents, packing, budget and journal.
5. Interior Studio — room projects, photos, moodboards and inspiration.
6. Recipe Studio — recipes, favorites, meal plans and shopping lists.
7. Learning Studio — goals, short lessons, vocabulary and progress.
8. Entertainment Studio — films, series, books, watch/read lists and ratings.
9. Life & Inspiration — bucketlist, hobbies, goals and creative projects.
10. Mindful Moments — a standalone, calm guided-meditation and breathing space with a warm human voice and a mix of meditation types.

## Mindful Moments module
- Visual identity: warm, quiet and uncluttered; a distinct space without task lists, productivity metrics or reminders.
- Voice preference: warm, gentle human narration. Use recorded or properly licensed audio; do not assume an AI voice is available or generate speech automatically.
- Content mix: guided meditations, breathing exercises, body scans, sleep and wind-down sessions, focus resets, grounding, and self-compassion.
- Offer short and longer sessions (for example 1–5, 5–10 and 10–20 minutes) without presenting duration as a target.
- Simple player: play/pause, seek, volume, remaining time, optional background ambience, and clear exit. No streaks, scores, forced completion or push notifications.
- Let the user save favorites and optionally download audio for offline use. Store downloaded audio locally in IndexedDB; show storage use and allow explicit deletion.
- Provide a text transcript or written guidance when available, plus an option to use the module without audio.
- Audio must be original, user-provided or appropriately licensed. Track source and license metadata. Do not scrape or embed third-party audio. External streaming links, if added later, must be clearly marked as external and require internet.
- Include a brief note that meditation is optional and users can stop or switch exercises if uncomfortable. Do not make medical or therapeutic claims.

## Shared home
- Greeting and calm overview.
- Today's top 3 priorities (user-selected or suggested, never auto-overwrite).
- Quick capture button.
- One "continue where you left off" card.
- Optional upcoming events, hidden by default.
- Parking lot for ideas/tasks to revisit.
- No dense KPI dashboard.

## Storage and privacy
- IndexedDB for structured records and media blobs; Cache API for app shell only.
- Request persistent storage where supported; show estimated usage and quota.
- Handle quota errors clearly; never silently delete.
- Local to each device; no automatic sync.
- Versioned export/import with preview and media; test round-trip.
- Explain that clearing browser/site data or losing device may remove data.
- AI disabled by default; before sending selected content, show provider and data and require confirmation. No background AI.

## Technology
Prefer existing stack. For a new project, use TypeScript + React + Vite, PWA manifest/service worker and IndexedDB wrapper. No hosted database or personal-data server. Static hosting may be needed for HTTPS/install/updates; verify free plan limits.

## Phases
A. Repository analysis, architecture and mobile wireframes.
B. Design system and ADHD-friendly app shell, quick capture and home.
C. Local database, backup/restore and storage status.
D. My Second Brain.
E. Memory Studio.
F. Travel Studio.
G. Interior and Recipe Studio.
H. Learning, Entertainment and Life & Inspiration.
I. Optional Personal AI.
J. Mindful Moments and audio playback, offline downloads and licensing metadata.
K. Mobile, offline, accessibility, ADHD UX and backup testing.

## Acceptance criteria
- Home screen is calm and understandable at a glance.
- Main actions require minimal steps; quick capture available from every module.
- No more than 3 prominent daily priorities.
- User can defer items without penalty.
- Notifications, motion and sound are configurable and off/minimal by default.
- All modules work with local storage; offline core flows.
- Export/import preserves records and media.
- AI is opt-in and requires per-action confirmation.
- Mindful Moments supports warm human narration, a varied meditation library and offline playback for locally stored audio.
