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

## Nine modules
1. Personal AI — optional, user-triggered assistant; selected sources only.
2. Memory Studio — private albums, photos, stories and timeline.
3. My Second Brain — notes, ideas, links, tags, documents and search.
4. Travel Studio — trips, itinerary, places, documents, packing, budget and journal.
5. Interior Studio — room projects, photos, moodboards and inspiration.
6. Recipe Studio — recipes, favorites, meal plans and shopping lists.
7. Learning Studio — goals, short lessons, vocabulary and progress.
8. Entertainment Studio — films, series, books, watch/read lists and ratings.
9. Life & Inspiration — bucketlist, hobbies, goals and creative projects.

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
J. Mobile, offline, accessibility, ADHD UX and backup testing.

## Acceptance criteria
- Home screen is calm and understandable at a glance.
- Main actions require minimal steps; quick capture available from every module.
- No more than 3 prominent daily priorities.
- User can defer items without penalty.
- Notifications, motion and sound are configurable and off/minimal by default.
- All modules work with local storage; offline core flows.
- Export/import preserves records and media.
- AI is opt-in and requires per-action confirmation.
