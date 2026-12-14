# Creative Life Hub
Private, mobile-first PWA with 9 modules: Personal AI, Memory Studio, My Second Brain, Travel Studio, Interior Studio, Recipe Studio, Learning Studio, Entertainment Studio, Life & Inspiration.

## ADHD-friendly UX is a core requirement
- Calm, predictable, low-clutter interface. Avoid visual noise and competing elements.
- Show one clear next step; limit the home screen to today's top 3 priorities.
- Use progressive disclosure: reveal detail only when requested.
- Consistent navigation, labels, colors and interaction patterns across modules.
- Quick capture from anywhere; save first, organize later.
- Provide a gentle "Later / Parking lot" for tasks and ideas without guilt or overdue pressure.
- Break projects into tiny actionable steps; show progress without streak pressure.
- Notifications, sounds, badges, animations and reminders are off or minimal by default and user-configurable.
- No infinite scroll, flashing elements, countdowns or aggressive gamification.
- Offer focus mode, quiet mode, adjustable density, font size and reduced motion.
- Use soft, muted colors with a few clear accents; preserve strong text contrast.
- Clear empty states, undo where possible, forgiving forms and autosave.
- Never shame the user for missed tasks or unfinished goals.

## Technical and privacy rules
- Local-first: IndexedDB for personal data/media; Cache API for app shell only.
- No paid cloud storage, hosted database, mandatory account or subscription.
- AI is optional, user-triggered only. Show provider and selected data before sending; require confirmation.
- No external action without explicit approval.
- Build export/import and backup/restore; handle quota errors without deleting data.
- Ask before destructive changes, paid services or deployment.
- Be concise; inspect only relevant files; reuse current stack.
- Test mobile, offline, accessibility and ADHD-friendly flows; report actual results.
- End with changed files, tests, known limits and next step.
