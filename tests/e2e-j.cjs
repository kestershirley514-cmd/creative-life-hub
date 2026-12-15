// Phase J: whole-app audit — every screen, themes, text sizes, keyboard, offline, ADHD rules, backup, install.
const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const D = '/tmp/claude-0/s/180771750532/scratchpad/'
const S = D + 'shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const dbAll = (p, store) => p.evaluate((store) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).getAll(); q.onsuccess = () => { res(q.result); r.result.close() } } }), store)
const axeRun = async (p) => {
  if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: axeSrc })
  return p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0]?.html?.slice(0, 90)}`))
}
const T = new Date().toLocaleDateString('sv-SE')
const now = Date.now()
let n = 0
const it = (o) => ({ id: 'seed-' + (++n), status: 'active', createdAt: now - n * 1000, updatedAt: now - n * 1000, ...o })
const SEED = [
  it({ place: 'inbox', kind: 'thought', title: 'Call the florist about Saturday' }),
  it({ place: 'inbox', kind: 'task', title: 'Renew passport', steps: [{ id: 's1', text: 'Find old passport', done: true }, { id: 's2', text: 'Book photo', done: false }] }),
  it({ place: 'brain', kind: 'note', title: 'Ideas for winter menu', notes: 'Ribollita, polenta with mushrooms, panettone bread pudding', tags: ['food', 'work'] }),
  it({ place: 'brain', kind: 'link', title: 'Article on focus', url: 'https://example.com/focus' }),
  it({ place: 'memory', kind: 'album', title: 'Sicily 2025' }),
  it({ place: 'memory', kind: 'memory', title: 'Granita in Catania', date: '2025-07-21', location: 'Catania', notes: 'Almond granita with brioche at 8 am.' }),
  it({ place: 'travel', kind: 'trip', title: 'Tuscany autumn', date: '2027-03-10', endDate: '2027-03-15', location: 'Siena', packing: [{ id: 'p1', text: 'Walking shoes', done: false }], budget: { total: 1200, currency: 'EUR' }, expenses: [], itinerary: [] }),
  it({ place: 'interior', kind: 'room', title: 'Living room', palette: ['#C9A27E', '#6B7F6A'], steps: [] }),
  it({ place: 'recipe', kind: 'recipe', title: 'Risotto ai funghi', servings: 4, duration: 40, ingredients: ['320 g arborio rice', '300 g mushrooms', '1 l stock'], method: ['Toast rice', 'Add stock slowly', 'Finish with butter'] }),
  it({ place: 'learning', kind: 'goal', title: 'Italian', steps: [{ id: 'l1', text: '10 min app', done: false }], words: [{ id: 'w1', term: 'la forchetta', meaning: 'the fork', known: false, seen: 0 }], practiceDays: [] }),
  it({ place: 'entertainment', kind: 'media', title: 'La grande bellezza', entType: 'film', entState: 'want' }),
  it({ place: 'life', kind: 'bucket', title: 'See the northern lights' }),
  it({ place: 'life', kind: 'quote', title: 'Piano piano si va lontano', notes: 'Italian proverb' }),
  it({ place: 'inbox', kind: 'idea', title: 'Someday: pottery class', status: 'later' }),
]
const ids = Object.fromEntries(SEED.map((i) => [i.kind, i.id]))
const seed = (p) => p.evaluate(({ items, T }) => new Promise((res, rej) => {
  const r = indexedDB.open('creative-life-hub')
  r.onsuccess = () => {
    const tx = r.result.transaction(['items', 'days'], 'readwrite')
    for (const i of items) tx.objectStore('items').put(i)
    tx.objectStore('days').put({ date: T, slots: [items[1].id, null, null] })
    tx.oncomplete = () => { r.result.close(); res() }; tx.onerror = () => rej(tx.error)
  }
}), { items: SEED, T })

const ROUTES = [
  ['home', ''], ['studios', '#/modules'], ['inbox', '#/inbox'], ['later', '#/later'], ['settings', '#/settings'], ['data', '#/data'],
  ['ai', '#/modules/ai'], ['memory', '#/modules/memory'], ['brain', '#/modules/brain'], ['travel', '#/modules/travel'],
  ['interior', '#/modules/interior'], ['recipe', '#/modules/recipe'], ['learning', '#/modules/learning'], ['entertainment', '#/modules/entertainment'], ['life', '#/modules/life'], ['rhythm', '#/modules/rhythm'], ['mindful', '#/modules/mindful'], ['session', '#/modules/mindful/s/box-breathing'],
  ['album', `#/modules/memory/albums/${ids.album}`], ['trip', `#/modules/travel/trips/${ids.trip}`], ['room', `#/modules/interior/rooms/${ids.room}`],
  ['recipe page', `#/modules/recipe/r/${ids.recipe}`], ['recipe edit', `#/modules/recipe/r/${ids.recipe}/edit`], ['goal', `#/modules/learning/goals/${ids.goal}`],
]

;(async () => {
  const b = await chromium.launch()
  const errors = []
  const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())) }

  // ---------- 1. Every screen: accessibility in 4 looks, and fits small phones
  const looks = [
    { label: 'light', ctx: { ...devices['iPhone 13'] }, settings: {} },
    { label: 'dark', ctx: { ...devices['iPhone 13'], colorScheme: 'dark' }, settings: {} },
    { label: 'XL text + compact', ctx: { ...devices['iPhone SE'] }, settings: { textSize: 'xl', density: 'compact' } },
    { label: '320px phone', ctx: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, settings: {} },
  ]
  for (const look of looks) {
    const ctx = await b.newContext(look.ctx); const p = await ctx.newPage(); watch(p)
    await p.goto(U); await p.getByText('Next step').waitFor()
    await seed(p)
    if (Object.keys(look.settings).length) await p.evaluate((s) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const tx = r.result.transaction('settings', 'readwrite'); tx.objectStore('settings').put({ ...s }, 'main'); tx.oncomplete = () => { r.result.close(); res() } } }), look.settings)
    const axeFails = [], overflow = []
    for (const [name, hash] of ROUTES) {
      await p.goto(U + hash); await p.reload(); await p.locator('main h1, main .greeting, main h2').first().waitFor({ timeout: 5000 }).catch(() => {})
      await p.waitForTimeout(150)
      const v = await axeRun(p); if (v.length) axeFails.push(`${name}: ${v.join('; ')}`)
      const sw = await p.evaluate(() => document.documentElement.scrollWidth)
      const vw = look.ctx.viewport?.width ?? look.ctx.viewport?.width
      const w = (look.ctx.viewport || {}).width
      if (sw > w) overflow.push(`${name} (${sw}px)`)
      if (look.label === 'light' && ['home', 'studios', 'life'].includes(name)) await p.screenshot({ path: S + `j-${name}.png` })
    }
    ok(`axe WCAG A/AA on all ${ROUTES.length} screens — ${look.label}`, axeFails.length === 0, axeFails.join(' | '))
    ok(`No sideways scrolling on any screen — ${look.label}`, overflow.length === 0, overflow.join(', '))
    await ctx.close()
  }

  // ---------- 2. Keyboard and focus (desktop)
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const p = await ctx.newPage(); watch(p)
    await p.goto(U); await p.getByText('Next step').waitFor(); await seed(p); await p.reload(); await p.getByText('Next step').waitFor()
    await p.keyboard.press('Tab')
    ok('First Tab reaches "Skip to content"', (await p.evaluate(() => document.activeElement?.textContent)) === 'Skip to content')
    await p.keyboard.press('Enter')
    ok('Skip link moves focus to main and stays on the same page', (await p.evaluate(() => document.activeElement?.id)) === 'main' && (await p.evaluate(() => location.hash)) === '')
    await p.keyboard.press('Tab')
    const outline = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2 || s.boxShadow !== 'none' })
    ok('Focused element shows a clear focus ring', outline)
    // Open quick capture by keyboard, Esc closes, focus returns to the button
    await p.getByRole('button', { name: 'Quick capture' }).focus(); await p.keyboard.press('Enter')
    await p.getByPlaceholder('Type anything').waitFor()
    ok('Quick capture: cursor is in the text box at once', (await p.evaluate(() => document.activeElement?.id)) === 'capture-text')
    await p.keyboard.type('Keyboard only capture'); await p.keyboard.press('Control+Enter')
    await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
    ok('Ctrl+Enter saves the capture', (await dbAll(p, 'items')).some((i) => i.title === 'Keyboard only capture'))
    await p.getByRole('button', { name: 'Quick capture' }).focus(); await p.keyboard.press('Enter'); await p.getByPlaceholder('Type anything').waitFor()
    await p.keyboard.press('Escape'); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
    const escOk = (await p.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Quick capture'
    await p.getByRole('button', { name: 'Quick capture' }).click(); await p.getByPlaceholder('Type anything').waitFor(); await p.keyboard.type('Draft words'); await p.keyboard.press('Escape')
    await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
    await p.getByRole('button', { name: 'Quick capture' }).click(); await p.getByPlaceholder('Type anything').waitFor(); await p.waitForTimeout(100)
    await p.keyboard.type(' more')
    ok('Draft kept after closing; typing adds to it (never wipes it)', (await p.getByPlaceholder('Type anything').inputValue()) === 'Draft words more')
    await p.getByPlaceholder('Type anything').fill(''); await p.keyboard.press('Escape'); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
    ok('Esc closes the sheet and focus returns to the button', escOk)
    // Tab through Studios page: every interactive element has a name
    await p.goto(U + '#/modules')
    const unnamed = await p.evaluate(() => [...document.querySelectorAll('button, a[href], input, select, textarea')].filter((e) => !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.getAttribute('title'))).length)
    ok('Every control on Studios has an accessible name', unnamed === 0)
    await ctx.close()
  }

  // ---------- 3. Quick capture from every module lands in that module
  {
    const ctx = await b.newContext({ ...devices['iPhone 13'] })
    await ctx.addInitScript(() => { window.__notifAsked = 0; if (window.Notification) Notification.requestPermission = () => { window.__notifAsked++; return Promise.resolve('default') } })
    const p = await ctx.newPage(); watch(p)
    await p.goto(U); await p.getByText('Next step').waitFor(); await seed(p)
    const wrong = []
    for (const [name, hash, place] of [['memory', '#/modules/memory', 'memory'], ['brain', '#/modules/brain', 'brain'], ['travel', '#/modules/travel', 'travel'], ['interior', '#/modules/interior', 'interior'], ['recipe', '#/modules/recipe', 'recipe'], ['learning', '#/modules/learning', 'learning'], ['entertainment', '#/modules/entertainment', 'entertainment'], ['life', '#/modules/life', 'life'], ['trip page', `#/modules/travel/trips/${ids.trip}`, 'travel'], ['home', '', 'inbox']]) {
      await p.goto(U + hash)
      await p.getByRole('button', { name: 'Quick capture' }).click()
      await p.getByPlaceholder('Type anything').fill(`QC from ${name}`)
      await p.getByRole('button', { name: 'Save', exact: true }).click()
      await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
      const got = (await dbAll(p, 'items')).find((i) => i.title === `QC from ${name}`)
      if (got?.place !== place) wrong.push(`${name}→${got?.place}`)
    }
    ok('Quick capture available everywhere and saves to the current studio (10 places)', wrong.length === 0, wrong.join(', '))

    // ---------- 4. ADHD rules
    await p.goto(U)
    const home = await p.locator('main').innerText()
    ok('Home: exactly one "Next step"', (await p.getByText('Next step', { exact: true }).count()) === 1)
    ok('Home: at most 3 priority slots', (await p.locator('.slot.filled').count()) <= 3 && (await p.locator('.slot').count()) <= 3)
    // fill to 3, then try a 4th from an item
    for (const t of ['Second thing', 'Third thing']) { await p.locator('.slot-add').click(); await p.getByPlaceholder('One thing for today').fill(t); await p.getByRole('button', { name: 'Add', exact: true }).click(); await p.waitForTimeout(150) }
    ok('Home: with 3 priorities there is no 4th add slot', (await p.locator('.slot-add').count()) === 0 && (await p.locator('.slot.filled').count()) === 3)
    await p.goto(U + '#/inbox'); await p.getByRole('button', { name: /Call the florist/ }).click()
    await p.getByRole('button', { name: 'Add to today' }).click()
    ok('A 4th priority is refused gently', /plenty/.test(await p.locator('.toast').innerText()))
    await p.keyboard.press('Escape')
    // Later: defer without penalty
    await p.goto(U + '#/later')
    const later = await p.locator('main').innerText()
    ok('Parking lot shows deferred items with no guilt wording', later.includes('pottery') && !/overdue|late|missed|failed|behind/i.test(later))
    // Scan every screen for pressure words
    const bad = []
    for (const [name, hash] of ROUTES) {
      await p.goto(U + hash); await p.waitForTimeout(100)
      const txt = await p.locator('body').innerText()
      const m = txt.match(/\b(overdue|you missed|streak!|don't break|hurry|last chance|failed to|lazy|behind schedule)\b/i)
      if (m && !/no streaks/i.test(txt.slice(Math.max(0, m.index - 20), m.index + 30))) bad.push(`${name}: "${m[0]}"`)
    }
    ok('No shaming / pressure wording on any screen', bad.length === 0, bad.join(', '))
    const settings = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const q = r.result.transaction('settings').objectStore('settings').get('main'); q.onsuccess = () => { res(q.result ?? null); r.result.close() } } }))
    ok('Defaults: sounds, reminders, AI off; motion follows device', !settings?.sounds && !settings?.notifications && !settings?.aiEnabled && (settings?.motion ?? 'system') === 'system')
    ok('No notification permission ever requested', (await p.evaluate(() => window.__notifAsked)) === 0)
    ok('No badges/counters on the tab bar', (await p.locator('nav .badge, nav [class*=count]').count()) === 0)
    // No infinite scroll: long lists are paged with an explicit "Show more"
    await p.evaluate(({ now }) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const tx = r.result.transaction('items', 'readwrite'); for (let k = 0; k < 40; k++) tx.objectStore('items').put({ id: 'bulk' + k, place: 'brain', kind: 'note', title: 'Bulk note ' + k, status: 'active', createdAt: now - k, updatedAt: now - k }); tx.oncomplete = () => { r.result.close(); res() } } }), { now })
    await p.goto(U + '#/modules/brain'); await p.reload(); await p.waitForTimeout(300)
    const shown = await p.getByText(/^Bulk note/).count()
    ok('Long lists are paged ("Show more"), not infinite', shown < 40 && await p.getByRole('button', { name: /Show \d+ more|Show more/ }).isVisible(), `${shown} shown`)
    // Reduced motion
    const rm = await b.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' }); const pr = await rm.newPage()
    await pr.goto(U); await pr.getByText('Next step').waitFor()
    const anim = await pr.evaluate(() => [...document.querySelectorAll('*')].filter((e) => { const s = getComputedStyle(e); return (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0) || parseFloat(s.transitionDuration) > 0 }).length)
    ok('Reduced motion: no animations or transitions', anim === 0, `${anim} animated`)
    await rm.close()

    // ---------- 5. Offline: every screen and core actions
    await p.goto(U); await p.waitForTimeout(800)
    await p.evaluate(() => navigator.serviceWorker.ready)
    await ctx.setOffline(true)
    const offFail = []
    for (const [name, hash] of ROUTES) {
      try { await p.goto(U + hash); await p.reload(); await p.locator('main').waitFor({ timeout: 4000 }); if (!(await p.locator('main').innerText()).trim()) offFail.push(name) } catch { offFail.push(name) }
    }
    ok(`Offline: all ${ROUTES.length} screens open after reload`, offFail.length === 0, offFail.join(', '))
    await p.goto(U)
    await p.getByRole('button', { name: 'Quick capture' }).click()
    await p.getByPlaceholder('Type anything').fill('Captured on the train, offline')
    await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
    await p.reload()
    ok('Offline: capture saved and still there after reload', (await dbAll(p, 'items')).some((i) => i.title === 'Captured on the train, offline'))
    await p.goto(U + '#/data')
    const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
    const bkPath = D + 'bk-j.json'; await dl.saveAs(bkPath)
    ok('Offline: backup download works', JSON.parse(fs.readFileSync(bkPath, 'utf8')).items.length > 50)
    await ctx.setOffline(false)

    // ---------- 6. Full backup round trip (replace) into a fresh device: identical data
    const before = { items: await dbAll(p, 'items'), days: await dbAll(p, 'days') }
    const c2 = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true }); const q = await c2.newPage(); watch(q)
    await q.goto(U + '#/data'); await q.getByText('Restore from a backup').waitFor()
    await q.locator('input[type=file]').setInputFiles(bkPath)
    await q.getByText('In this backup').waitFor()
    await q.getByRole('button', { name: 'Add to this device' }).click(); await q.getByText('Backup added').waitFor()
    const after = { items: await dbAll(q, 'items'), days: await dbAll(q, 'days') }
    const norm = (a) => JSON.stringify([...a].sort((x, y) => (x.id ?? x.date).localeCompare(y.id ?? y.date)))
    ok('Round trip: every item in every studio identical', norm(before.items) === norm(after.items), `${before.items.length} vs ${after.items.length}`)
    ok('Round trip: day plans identical', norm(before.days) === norm(after.days))
    const kinds = new Set(after.items.map((i) => i.kind))
    ok('Round trip covers all studios\' kinds', ['album', 'memory', 'trip', 'room', 'recipe', 'goal', 'media', 'bucket', 'quote', 'note', 'task'].every((k) => kinds.has(k)))
    await c2.close()
    await ctx.close()
  }

  // ---------- 7. Installable PWA
  {
    const ctx = await b.newContext(); const p = await ctx.newPage()
    await p.goto(U)
    const href = await p.locator('link[rel=manifest]').getAttribute('href')
    const man = await (await p.request.get(U + href.replace(/^\//, ''))).json()
    ok('Manifest: name, start_url, standalone display', !!man.name && !!man.start_url && man.display === 'standalone')
    ok('Manifest: 192 + 512 icons and a maskable icon', man.icons.some((i) => i.sizes === '192x192') && man.icons.some((i) => i.sizes === '512x512') && man.icons.some((i) => /maskable/.test(i.purpose || '')))
    const reg = await p.evaluate(async () => !!(await navigator.serviceWorker.ready))
    ok('Service worker active', reg)
    const t0 = Date.now(); await p.reload(); await p.getByText('Next step').waitFor(); const ms = Date.now() - t0
    ok('Warm start shows Home quickly (< 1.5 s here)', ms < 1500, `${ms} ms`)
    await ctx.close()
  }

  ok('No console errors', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '))
  console.log(results.join('\n'))
  console.log(`\n${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`)
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error(e); process.exit(1) })
