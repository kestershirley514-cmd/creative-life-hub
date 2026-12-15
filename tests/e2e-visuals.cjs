// Visuals: studio illustrations (decorative, toggleable, hidden in focus) and the four-week rhythm overview (tap for words, table view, a11y).
const { chromium } = require('playwright'); const fs = require('fs')
const U = process.env.URL || 'http://localhost:4173/'
const SHOT = process.env.SHOTS || '/tmp/claude-0/s/180771750532/scratchpad'
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
let pass = 0, fail = 0; const ok = (n, v, x = '') => { console.log(`${v ? 'PASS' : 'FAIL'}  ${n}${v ? '' : ' — ' + x}`); v ? pass++ : fail++ }
const key = (d) => d.toLocaleDateString('sv-SE'); const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return key(d) }
const axe = async (p) => { if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: axeSrc }); return p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0]?.html?.slice(0, 80)}`)) }
;(async () => {
  const b = await chromium.launch(); const errors = []
  for (const scheme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 812 }, locale: 'nl-NL', colorScheme: scheme, deviceScaleFactor: 2 })
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await p.goto(U + '#/modules'); await p.locator('.module-card').first().waitFor()
    ok(`[${scheme}] Every studio card has an illustration`, (await p.locator('.module-card svg.studio-art').count()) === 11)
    ok(`[${scheme}] Illustrations are decorative`, await p.locator('svg.studio-art').evaluateAll((s) => s.every((x) => x.getAttribute('aria-hidden') === 'true')))
    if (scheme === 'light') await p.screenshot({ path: `${SHOT}/vis-studios.png` })
    let v = await axe(p); ok(`[${scheme}] axe studios`, v.length === 0, v.join(' | '))
    await p.goto(U + '#/modules/recipe'); await p.locator('svg.studio-banner').waitFor()
    ok(`[${scheme}] Studio banner on studio page`, true)
    ok(`[${scheme}] No sideways scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (scheme === 'dark') await p.screenshot({ path: `${SHOT}/vis-recipe-dark.png` })
    // Seed check-ins
    await p.evaluate((arg) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const tx = r.result.transaction('days', 'readwrite'); for (const d of arg) tx.objectStore('days').put(d); tx.oncomplete = () => { r.result.close(); res() } } }),
      Array.from({ length: 18 }, (_, i) => ({ date: daysAgo(i), slots: [null, null, null], rest: i === 4, checkin: i === 2 ? undefined : { energy: (i % 5) + 1, mood: ((i + 2) % 5) + 1, focus: ((i + 1) % 4) + 2 } })))
    await p.goto(U + '#/modules/rhythm'); await p.reload()
    await p.getByRole('tab', { name: 'Inzichten' }).or(p.getByRole('button', { name: 'Inzichten' })).first().click()
    await p.getByRole('button', { name: /Toon mijn patronen/ }).click()
    const grid = p.locator('.rc-grid'); await grid.waitFor()
    ok(`[${scheme}] 28 days in the overview`, (await p.locator('.rc-day').count()) === 28)
    ok(`[${scheme}] Latest day shown in words`, /Energie: \w+/.test(await p.locator('.rc-detail').innerText()))
    await p.locator('.rc-day:not([disabled])').nth(3).click()
    ok(`[${scheme}] Tapping a day shows it in words`, (await p.locator('.rc-day[aria-pressed=true]').count()) === 1)
    ok(`[${scheme}] Days have a full spoken label`, /: (Energie|Niets|rustdag)/.test(await p.locator('.rc-day:not([disabled])').first().getAttribute('aria-label')))
    await p.getByText('Als tabel tonen').click()
    ok(`[${scheme}] Table view lists the days`, (await p.locator('.rc-table tbody tr').count()) >= 17)
    const txt = await p.locator('main').innerText()
    ok(`[${scheme}] No scores or streak wording`, !/score|punten|reeks|streak|\d+ ?%/i.test(txt), txt.match(/score|punten|reeks|streak|\d+ ?%/i)?.[0])
    await p.locator('.rc-grid').scrollIntoViewIfNeeded()
    await p.screenshot({ path: `${SHOT}/vis-rhythm-${scheme}.png` })
    v = await axe(p); ok(`[${scheme}] axe rhythm overview`, v.length === 0, v.join(' | '))
    if (scheme === 'light') {
      await p.setViewportSize({ width: 320, height: 700 })
      ok('320px: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      const bw = await p.locator('.rc-day').first().boundingBox(); ok('320px: day targets ≥ 24×44 (WCAG 2.5.8)', bw.width >= 24 && bw.height >= 44, JSON.stringify(bw))
      const anim = () => p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.studio-banner')).length)
      await p.goto(U + '#/modules/mindful'); await p.locator('svg.studio-banner').waitFor()
      ok('Movement off by default', (await anim()) === 0)
      await p.goto(U + '#/settings'); await p.getByRole('switch', { name: /Zacht bewegende/ }).check()
      await p.goto(U + '#/modules/mindful'); await p.locator('svg.studio-banner.moving').waitFor()
      const a = await p.evaluate(() => document.getAnimations().filter((x) => x.effect?.target?.closest?.('.studio-banner')).map((x) => ({ d: x.effect.getComputedTiming().duration, it: x.effect.getComputedTiming().iterations })))
      ok('Moving when turned on: slow (≥8 s) and it comes to rest (finite)', a.length >= 3 && a.every((x) => x.d >= 8000 && Number.isFinite(x.it)), JSON.stringify(a.slice(0, 3)))
      ok('Total movement about a minute', a.every((x) => x.d * x.it <= 70000))
      await p.emulateMedia({ reducedMotion: 'reduce' }); await p.reload(); await p.locator('svg.studio-banner').waitFor()
      ok('Device "reduce motion" stops it', (await anim()) === 0)
      await p.emulateMedia({ reducedMotion: 'no-preference' })
      await p.goto(U + '#/settings'); await p.getByRole('switch', { name: /Zacht bewegende/ }).uncheck()
      await p.getByRole('switch', { name: /Banners met illustratie/ }).uncheck()
      await p.goto(U + '#/modules'); await p.locator('.module-card').first().waitFor()
      ok('Banners off: studio list keeps its palette drawings', (await p.locator('.module-card svg.studio-art').count()) === 11)
      await p.goto(U + '#/modules/recipe'); await p.locator('.page-head svg.studio-art').waitFor()
      ok('Banners off: small drawing in the title, no banner, no emoji', (await p.locator('svg.studio-banner').count()) === 0 && (await p.locator('h1').innerText()) === 'Recepten Studio')
      await p.goto(U + '#/settings'); await p.getByRole('switch', { name: /Banners met illustratie/ }).check(); await p.getByRole('switch', { name: /Focusmodus/ }).check()
      await p.goto(U + '#/modules/recipe'); await p.waitForTimeout(300)
      ok('Focus mode hides banners', (await p.locator('svg.studio-banner').count()) === 0)
    }
    await ctx.close()
  }
  ok('No console errors', errors.length === 0, errors.join(' | '))
  console.log(`\n${pass}/${pass + fail} passed`); await b.close(); process.exit(fail ? 1 : 0)
})()
