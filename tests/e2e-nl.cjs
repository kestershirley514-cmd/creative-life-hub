// Dutch interface: every screen in nl-NL — no English left, fits small phones, axe, language switch.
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
const SEED_TEXT = SEED.flatMap((i) => [i.title, i.notes, i.location, ...(i.steps || []).map((s) => s.text), ...(i.ingredients || []), ...(i.method || []), ...(i.packing || []).map((s) => s.text), ...(i.words || []).flatMap((w) => [w.term, w.meaning])]).filter(Boolean)
const EN = /\b(the|your|you|add|nothing|save|delete|settings|next|step|steps|open|with|and|this|what|when|where|today|later|search|pick|new|done|show|remove|edit|cancel|close|recipes?|trips?|rooms?|words?|notes?|ideas?|photos?|memories|week|plan|shopping|packing|budget|journal|lessons|goals|settings|to|are|it)\b/gi
const scan = (txt) => { let s = txt; for (const x of SEED_TEXT) s = s.split(x).join(' '); return [...new Set((s.match(EN) || []).map((w) => w.toLowerCase()))].filter((w) => !['plan', 'budget', 'album', 'open'].includes(w) || false) }
const setSettings = (p, s) => p.evaluate((s) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const tx = r.result.transaction('settings', 'readwrite'); const st = tx.objectStore('settings'); const g = st.get('main'); g.onsuccess = () => st.put({ ...(g.result || {}), ...s }, 'main'); tx.oncomplete = () => { r.result.close(); res() } } }), s)

;(async () => {
  const b = await chromium.launch()
  const errors = []
  const watch = (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text())) }
  const looks = [
    { label: 'iPhone 13', ctx: { ...devices['iPhone 13'], locale: 'nl-NL' }, settings: {} },
    { label: 'dark', ctx: { ...devices['iPhone 13'], locale: 'nl-NL', colorScheme: 'dark' }, settings: {} },
    { label: 'XL text 320px', ctx: { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'nl-NL' }, settings: { textSize: 'xl', density: 'compact' } },
  ]
  for (const look of looks) {
    const ctx = await b.newContext(look.ctx); const p = await ctx.newPage(); watch(p)
    await p.goto(U); await p.getByText('Volgende stap').waitFor({ timeout: 8000 })
    ok(`Device language nl → Dutch home (${look.label})`, true)
    await seed(p); if (Object.keys(look.settings).length) await setSettings(p, look.settings)
    const axeFails = [], overflow = [], english = []
    for (const [name, hash] of ROUTES) {
      await p.goto(U + hash); await p.reload(); await p.locator('main h1, main .greeting, main h2').first().waitFor({ timeout: 5000 }).catch(() => {})
      await p.waitForTimeout(150)
      if (look.label === 'iPhone 13') {
        const txt = await p.evaluate(() => [document.querySelector('main')?.innerText || '', ...[...document.querySelectorAll('[aria-label],[placeholder],[title]')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('placeholder'), e.getAttribute('title')].filter(Boolean).join(' | '))].join('\n'))
        const w = scan(txt); if (w.length) english.push(`${name}: ${w.join(',')}`)
        if (['home', 'studios', 'settings', 'recipe page', 'trip', 'ai'].includes(name)) await p.screenshot({ path: S + `nl-${name.replace(' ', '-')}.png` })
      }
      const v = await axeRun(p); if (v.length) axeFails.push(`${name}: ${v.join('; ')}`)
      const sw = await p.evaluate(() => document.documentElement.scrollWidth)
      if (sw > look.ctx.viewport.width) overflow.push(`${name} (${sw}px)`)
    }
    if (look.label === 'iPhone 13') ok('No English words left on any screen', english.length === 0, english.join(' | '))
    ok(`axe WCAG A/AA on all ${ROUTES.length} screens — ${look.label}`, axeFails.length === 0, axeFails.join(' | '))
    ok(`No sideways scrolling — ${look.label}`, overflow.length === 0, overflow.join(', '))
    if (look.label === 'iPhone 13') {
      ok('html lang is nl', (await p.evaluate(() => document.documentElement.lang)) === 'nl')
      await p.goto(U + '#/modules/travel/trips/' + ids.trip); await p.reload()
      const meta = await p.locator('main').innerText()
      ok('Dates in Dutch (maart, nachten)', /maart/.test(meta) && /5 nachten/.test(meta), meta.slice(0, 160))
      // Switch to English in Settings, then back to Dutch
      await p.goto(U + '#/settings'); await p.reload()
      await p.getByRole('group', { name: 'Taal' }).getByText('English').click()
      await p.getByRole('heading', { name: 'Settings' }).waitFor({ timeout: 3000 }).catch(() => {})
      ok('Switching to English updates at once', await p.getByText('Look & feel').isVisible())
      await p.reload(); ok('English choice is remembered', await p.getByText('Look & feel').isVisible())
      await p.getByRole('group', { name: 'Language' }).getByText('Nederlands').click()
      ok('Back to Dutch', await p.getByText('Uiterlijk').isVisible())
      // AI: Dutch reply instruction is included in what would be sent
      await setSettings(p, { aiEnabled: true, aiProvider: 'copy' }); await p.goto(U + '#/modules/ai'); await p.reload()
      await p.getByText('Stel een vraag').first().click()
      await p.getByRole('textbox').first().fill('Wat moet ik inpakken?')
      await p.getByRole('button', { name: /Bekijk wat er gekopieerd wordt/ }).click()
      await p.locator('details').last().click().catch(() => {})
      await p.getByText('Controleer voor het kopiëren').waitFor({ timeout: 4000 }).catch(() => {})
      const body = await p.evaluate(() => document.body.textContent)
      ok('AI request asks for a Dutch reply', /Always reply in Dutch/.test(body))
      ok('AI text to copy is Dutch', /Beantwoord de vraag hieronder/.test(body) && /Vraag: Wat moet ik inpakken\?/.test(body))
      ok('AI review sheet is Dutch', /Controleer voor het kopiëren/.test(body))
      await p.screenshot({ path: S + 'nl-ai-review.png' })
    }
    await ctx.close()
  }
  // English device stays English
  { const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'en-GB' }); const p = await ctx.newPage(); await p.goto(U); ok('English device stays English', await p.getByText('Next step').isVisible({ timeout: 5000 }).catch(() => false) || (await p.getByText('Next step').waitFor({ timeout: 5000 }).then(() => true).catch(() => false))); await ctx.close() }
  ok('No console errors', errors.filter((e) => !/QuotaExceeded/.test(e)).length === 0, errors.slice(0, 3).join(' | '))
  console.log(results.join('\n')); await b.close()
})()
