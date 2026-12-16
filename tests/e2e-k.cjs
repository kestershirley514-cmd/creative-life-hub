// Mijn Ritme (Life OS): check-in, routines, habits, reflection, insights on request, AI coaching with consent, backup.
const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const S = '/tmp/claude-0/s/180771750532/scratchpad/shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const axeRun = async (p) => { if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: axeSrc }); return p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0]?.html?.slice(0, 90)}`)) }
const idb = (p, fn, arg) => p.evaluate(([src, arg]) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const f = new Function('db', 'arg', 'res', src); f(r.result, arg, res) } }), [fn, arg])
const getAll = (p, store) => idb(p, `const q = db.transaction(arg).objectStore(arg).getAll(); q.onsuccess = () => { res(q.result); db.close() }`, store)
const setSettings = (p, s) => idb(p, `const tx = db.transaction('settings','readwrite'); const st = tx.objectStore('settings'); const g = st.get('main'); g.onsuccess = () => st.put({ ...(g.result||{}), ...arg }, 'main'); tx.oncomplete = () => { db.close(); res() }`, s)
const key = (d) => d.toLocaleDateString('sv-SE')
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return key(d) }

;(async () => {
  const b = await chromium.launch()
  const errors = []
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'nl-NL', acceptDownloads: true })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(U); await p.getByText('Volgende stap').waitFor()

  // Studio list + Home link
  await p.goto(U + '#/modules'); await p.getByText('Mijn Ritme').waitFor()
  ok('Mijn Ritme appears among the studios', await p.getByText('Check-in, routines, gewoontes en terugblik').isVisible())
  await p.goto(U); await p.getByText('Volgende stap').waitFor(); const nm = await p.getByRole('link', { name: /Check-in/ }).innerText(); ok('Home has a quiet, optional check-in link', /optioneel/.test(nm), nm)
  await p.getByRole('link', { name: /Check-in/ }).click()
  await p.getByRole('heading', { name: /Mijn Ritme/ }).waitFor()
  await p.screenshot({ path: S + 'k-today-empty.png' })
  ok('Opens on Vandaag with one next step', await p.getByText('Hier hoeft niets. Rust is ook een goede keuze.').isVisible())

  // Check-in: max 4 questions, all optional
  await p.getByRole('button', { name: 'Inchecken' }).click()
  const qCount = await p.locator('fieldset.scale').count() + await p.locator('label.field input').count()
  ok('Check-in has at most 4 questions', qCount === 4, String(qCount))
  ok('No numbers or scores in the check-in', !/\b[1-5]\/5\b|score/i.test(await p.locator('main').innerText()))
  await p.locator('fieldset.scale').nth(0).getByRole('button', { name: 'Goed' }).click()
  await p.locator('fieldset.scale').nth(1).getByRole('button', { name: 'Licht' }).click()
  await p.getByLabel('Wat zou vandaag helpen?').fill('Even naar buiten')
  await p.waitForTimeout(700)
  await p.screenshot({ path: S + 'k-checkin.png' })
  await p.locator('main').getByRole('button', { name: 'Klaar' }).last().click()
  ok('Check-in summary in words', await p.getByText('Energie: Goed · Stemming: Licht').isVisible())
  let days = await getAll(p, 'days'); const td = days.find((d) => d.date === key(new Date()))
  ok('Check-in saved in IndexedDB (today)', td?.checkin?.energy === 4 && td?.checkin?.mood === 5 && td?.checkin?.note === 'Even naar buiten', JSON.stringify(td?.checkin))
  await p.goto(U); ok('Home shows check-in done', await p.getByText('vandaag gedaan 🌿').waitFor({ timeout: 5000 }).then(() => true, () => false))
  await p.goto(U + '#/modules/rhythm')

  // Routine: create from example, tick, short version, skip
  await p.getByRole('button', { name: '＋ Ochtendroutine' }).click()
  await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(300)
  ok('Morning routine created with 3 small example steps', await p.getByText('Glas water', { exact: true }).isVisible() && await p.getByText('Kies één ding voor vandaag', { exact: true }).isVisible())
  const hour = new Date().getHours()
  if (hour < 15) ok('Next step suggests the first routine step', await p.locator('.next-text').innerText().then((x) => x.startsWith('Glas water')))
  await p.getByRole('button', { name: 'Glas water' }).click()
  days = await getAll(p, 'days')
  ok('Routine tick saved for today only', Object.values(days.find((d) => d.date === key(new Date())).routines || {}).flat().length === 1)
  await p.getByRole('button', { name: 'Vandaag de korte versie' }).click()
  ok('Short version shows 2 steps', !(await p.getByText('Kies één ding voor vandaag', { exact: true }).isVisible()) && await p.getByText('Gordijnen open', { exact: true }).isVisible())
  await p.getByRole('button', { name: 'Vandaag overslaan' }).click()
  ok('Skip routine: calm line + undo toast, no guilt', await p.getByText('Ochtendroutine — voor vandaag opzij gezet.').isVisible() && await p.getByText(/komt niet terug als achterstand/).isVisible())
  await p.getByRole('button', { name: 'Terugzetten' }).first().click()
  ok('Bring routine back', await p.getByText('Gordijnen open', { exact: true }).isVisible())

  // Habits: chip, tick, count this week, skip
  await p.getByRole('button', { name: 'Korte wandeling' }).click()
  await p.getByRole('button', { name: 'Korte wandeling' }).first().waitFor()
  await p.locator('li.row', { hasText: 'Korte wandeling' }).locator('button.check').click()
  ok('Habit ticked, gentle weekly note', await p.getByText('deze week één keer').isVisible())
  await p.getByPlaceholder('Een kleine gewoonte, bijv. water drinken').fill('Lezen'); await p.keyboard.press('Enter')
  await p.getByRole('button', { name: 'Niet vandaag: Lezen' }).click()
  ok('Habit set aside for today', await p.getByText('1 gewoonte voor vandaag opzij gezet.').isVisible())
  // Missed habit from the past: no backlog, no failure label
  await idb(p, `const tx = db.transaction('items','readwrite'); const st = tx.objectStore('items'); const g = st.getAll(); g.onsuccess = () => { const h = g.result.find((i) => i.title === 'Korte wandeling'); h.practiceDays = [arg]; st.put(h) }; tx.oncomplete = () => { db.close(); res() }`, daysAgo(9))
  await p.reload(); await p.getByRole('heading', { name: /Mijn Ritme/ }).waitFor()
  const txt = await p.locator('main').innerText()
  ok('No backlog, no streak or failure wording after missed days', !/gemist|mislukt|achter|overdue|missed|streak|\breeks? van\b/i.test(txt.replace('geen reeksen', '')), txt.match(/gemist|mislukt|achter|reeks/i)?.[0])
  ok('Rest day choice', await (async () => { await p.getByRole('button', { name: 'Aanpassen' }).click(); await p.getByRole('button', { name: '🌿 Vandaag is een rustdag' }).click(); await p.getByRole('button', { name: 'Klaar' }).last().click(); return p.getByText(/rustdag 🌿/).first().isVisible() })())
  ok('axe — Vandaag', (await axeRun(p)).length === 0, (await axeRun(p)).join(' | '))
  await p.screenshot({ path: S + 'k-today.png', fullPage: true })

  // Reflection
  await p.getByRole('tab', { name: 'Terugblik' }).click()
  ok('Week reflection: 4 optional questions, nothing created before typing', await p.locator('textarea').count() === 4 && !(await getAll(p, 'items')).some((i) => i.kind === 'reflection'))
  await p.getByLabel('Wat gaf je energie?').fill('Koffie met een vriendin')
  await p.waitForTimeout(800)
  let refl = (await getAll(p, 'items')).filter((i) => i.kind === 'reflection')
  ok('Reflection autosaved on first words', refl.length === 1 && refl[0].answers[1] === 'Koffie met een vriendin' && refl[0].period === 'week')
  ok('Week facts from entered data only', /1 check-in/.test(await p.locator('main').innerText()))
  await p.getByRole('radio', { name: 'Deze maand' }).click()
  ok('Month review has its own questions', await p.getByText('Wat mag je loslaten?').isVisible())
  await p.getByRole('radio', { name: 'Deze week' }).click()
  ok('Week answer still there', await p.getByLabel('Wat gaf je energie?').inputValue() === 'Koffie met een vriendin')
  ok('axe — Terugblik', (await axeRun(p)).length === 0, (await axeRun(p)).join(' | '))

  // Insights: only on request
  await idb(p, `const tx = db.transaction('days','readwrite'); const st = tx.objectStore('days'); for (const d of arg) st.put(d); tx.oncomplete = () => { db.close(); res() }`,
    Array.from({ length: 10 }, (_, i) => ({ date: daysAgo(i + 1), slots: [null, null, null], checkin: { energy: (i % 3) + 2, mood: 3, focus: (i % 2) + 2 } })))
  await p.reload(); await p.getByRole('tab', { name: 'Inzichten' }).click()
  ok('Insights hidden until asked', await p.getByRole('button', { name: 'Toon mijn patronen (laatste 4 weken)' }).isVisible() && !(await p.getByText('Wat opvalt').isVisible()))
  await p.getByRole('button', { name: 'Toon mijn patronen (laatste 4 weken)' }).click()
  ok('Insights show entered data + calm disclaimer', await p.getByText('Wat opvalt').isVisible() && await p.getByText(/geen oordeel, geen diagnose/).isVisible())
  ok('No AI coaching button while AI is off', !(await p.getByRole('button', { name: /coaching/ }).isVisible()))
  ok('axe — Inzichten', (await axeRun(p)).length === 0, (await axeRun(p)).join(' | '))
  await p.screenshot({ path: S + 'k-insights.png', fullPage: true })

  // AI coaching: explicit opt-in, review before anything leaves
  await setSettings(p, { aiEnabled: true, aiProvider: 'claude' })
  let requests = 0; p.on('request', (r) => { if (/anthropic\.com/.test(r.url())) requests++ })
  await p.reload(); await p.getByRole('tab', { name: 'Inzichten' }).click(); await p.getByRole('button', { name: 'Toon mijn patronen (laatste 4 weken)' }).click()
  await p.getByRole('button', { name: '✨ Rustige coaching met Personal AI' }).click()
  await p.getByText('Mijn check-ins en laatste terugblik (laatste 2 weken)').waitFor()
  ok('Coaching opens Personal AI with the context visible and removable', await p.getByRole('button', { name: /Weglaten|weglaten/ }).first().isVisible())
  ok('Coaching task preselected', await p.getByRole('radio', { name: 'Rustige coaching' }).getAttribute('aria-checked') === 'true')
  await p.getByRole('button', { name: /Bekijk wat er verstuurd wordt/ }).click()
  await p.getByText('Controleer voor het versturen').waitFor()
  const body = await p.evaluate(() => document.querySelector('pre.ai-preview')?.textContent || '')
  ok('Review shows the exact check-in data and reflection', /energie: Goed/.test(body) && /Koffie met een vriendin/.test(body) && /Even naar buiten/.test(body), body.slice(0, 200))
  ok('Provider shown before sending', /Anthropic/.test(await p.locator('main, body').first().innerText()))
  await p.screenshot({ path: S + 'k-coach-review.png' })
  await p.getByRole('button', { name: 'Annuleren' }).click()
  ok('Nothing sent without pressing Send', requests === 0)
  await p.getByRole('button', { name: 'Mijn check-ins en laatste terugblik (laatste 2 weken) weglaten' }).click()
  ok('Removing the context leaves nothing to send', await p.getByText('Kies iets waar de AI naar mag kijken.').isVisible())

  // Backup contains everything
  await p.goto(U + '#/data'); await p.reload()
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Back-up downloaden' }).click()])
  const bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  ok('Backup includes check-ins, routines, habits and reflections', bk.days.some((d) => d.checkin?.note === 'Even naar buiten') && ['routine', 'habit', 'reflection'].every((k) => bk.items.some((i) => i.kind === k)))

  // Small phone, XL text: fits
  const c2 = await b.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, locale: 'nl-NL' }); const p2 = await c2.newPage()
  await p2.goto(U); await p2.getByText('Volgende stap').waitFor()
  await setSettings(p2, { textSize: 'xl' })
  const over = []
  for (const tab of ['Vandaag', 'Terugblik', 'Inzichten']) {
    await p2.goto(U + '#/modules/rhythm'); await p2.reload(); await p2.getByRole('tab', { name: tab }).click(); await p2.waitForTimeout(200)
    if (tab === 'Vandaag') await p2.getByRole('button', { name: 'Inchecken' }).click()
    const sw = await p2.evaluate(() => document.documentElement.scrollWidth); if (sw > 320) over.push(`${tab} ${sw}`)
  }
  ok('No sideways scrolling at 320px + XL', over.length === 0, over.join(', '))
  await c2.close()
  // English device
  const c3 = await b.newContext({ ...devices['iPhone 13'], locale: 'en-US' }); const p3 = await c3.newPage(); await p3.goto(U + '#/modules/rhythm')
  ok('English: My Rhythm', await p3.getByRole('heading', { name: /My Rhythm/ }).isVisible({ timeout: 5000 }).catch(() => false) || await p3.getByRole('heading', { name: /My Rhythm/ }).waitFor({ timeout: 5000 }).then(() => true).catch(() => false))
  await c3.close()
  ok('No console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  console.log(results.join('\n')); await b.close()
})()
