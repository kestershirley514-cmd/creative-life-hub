const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const D = '/tmp/claude-0/s/180771750532/scratchpad/'
const S = D + 'shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const dbItems = (p) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').getAll(); q.onsuccess = () => { res(q.result); r.result.close() } } }))
const closeSheet = async (p) => { await p.keyboard.press('Escape'); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {}) }
const axe = async (p, label) => {
  await p.addScriptTag({ content: axeSrc })
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
  ok(`axe WCAG A/AA ${label}`, v.length === 0, v.join(', '))
}
const tab = (p, name) => p.getByRole('tab', { name, exact: true }).click()

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true })
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-14T11:00:00'))
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(U + '#/modules/travel')
  await p.getByText('No trips yet').waitFor()
  await axe(p, 'Travel empty')

  // Create trip
  await p.getByRole('button', { name: 'New trip' }).click()
  await p.getByPlaceholder('e.g. Puglia').fill('Puglia with the family')
  await p.getByLabel('From (optional)').fill('2026-12-20')
  await p.getByLabel('To', { exact: true }).fill('2026-12-24')
  await p.getByRole('button', { name: 'Create trip' }).click()
  await p.getByRole('heading', { name: 'Puglia with the family' }).waitFor()
  const sub = await p.locator('.trip-sub').innerText()
  ok('Trip page: dates, nights and calm timing', /4 nights/.test(sub) && /Starts in 6 days/.test(sub), sub.replace(/\n/g, ' | '))

  // Plan
  await p.getByPlaceholder('e.g. Trulli walk').fill('Trulli walk in Alberobello')
  await p.getByRole('combobox', { name: 'Day' }).selectOption({ index: 2 })
  await p.getByLabel('Time (optional)').fill('10:00')
  await p.getByRole('button', { name: 'Add', exact: true }).click()
  await p.getByPlaceholder('e.g. Trulli walk').fill('Swim at Polignano a Mare')
  await p.getByRole('combobox', { name: 'Day' }).selectOption('')
  await p.getByRole('button', { name: 'Add', exact: true }).click()
  ok('Plan shows 5 days', (await p.locator('.day-h', { hasText: /^Day/ }).count()) === 5)
  ok('Activity on day 2 with time', /Day 2[\s\S]*10:00Trulli walk/.test(await p.locator('.day').nth(1).innerText()))
  ok('Undated idea under "Ideas & places"', /Swim at Polignano/.test(await p.locator('.day').last().innerText()))
  ok('Free days say so calmly', (await p.getByText('Free day — nothing planned.').count()) === 4)
  await p.screenshot({ path: S + 'f2-plan.png', fullPage: true })
  await axe(p, 'Trip plan')

  // Packing
  await tab(p, 'Packing')
  await p.getByRole('button', { name: /Start with the essentials/ }).click()
  await p.getByRole('checkbox', { name: 'Passport / ID' }).check()
  await p.getByRole('checkbox', { name: 'Phone charger' }).check()
  ok('Packing progress, packed items move down', /2 of 12 packed/.test(await p.locator('#trip-panel').innerText()) && (await p.locator('.steps li').last().innerText()).includes('Phone charger'))
  await p.getByRole('button', { name: /Untick all/ }).click()
  ok('Untick all', /0 of 12 packed/.test(await p.locator('#trip-panel').innerText()))
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(300)
  ok('Undo untick', /2 of 12 packed/.test(await p.locator('#trip-panel').innerText()))
  await axe(p, 'Packing')

  // Budget
  await tab(p, 'Budget')
  await p.getByLabel('Budget (optional)').fill('1500'); await p.getByLabel('Budget (optional)').blur()
  const addCost = async (what, amount, cat) => {
    await p.getByLabel('What').fill(what); await p.getByLabel('Amount').fill(amount)
    await p.getByRole('radio', { name: cat }).click(); await p.getByRole('button', { name: 'Add cost' }).click()
  }
  await addCost('Train to Bari', '89,50', /Getting there/)
  await addCost('Masseria', '1.234,50', /Stay/)
  let line = await p.locator('.budget-line').innerText()
  ok('Amounts in Dutch/Italian style parsed (89,50 + 1.234,50)', /1,324\.00/.test(line) && /176\.00 left/.test(line), line)
  await addCost('Dinners', '300', /Food/)
  line = await p.locator('.budget-line').innerText()
  ok('Over budget is gentle, not red', /124\.00 over — that's okay/.test(line), line)
  await p.getByLabel('Amount').fill('abc')
  ok('Odd amount: friendly hint, cannot add', await p.getByText('That amount looks unusual').isVisible() && await p.getByRole('button', { name: 'Add cost' }).isDisabled())
  await p.getByLabel('Amount').fill('')
  await p.screenshot({ path: S + 'f3-budget.png', fullPage: true })
  await axe(p, 'Budget')

  // Journal
  await tab(p, 'Journal')
  await p.getByRole('button', { name: "Write today's entry" }).click()
  await p.locator('#item-title').waitFor(); await p.waitForTimeout(200)
  ok('Journal entry opens with title selected', await p.evaluate(() => document.activeElement?.id === 'item-title'))
  await p.keyboard.type('Arrived in Bari')
  await p.getByPlaceholder('What did you see, eat, enjoy?').fill('Orecchiette from the ladies in Bari Vecchia.')
  await p.locator('dialog label:has-text("Add photos") input').setInputFiles(D + 'p2.jpg')
  await p.waitForTimeout(800)
  ok('Journal editor: no Done/Today buttons, no album picker', (await p.locator('dialog .actions').count()) === 0 && (await p.getByText('No album').count()) === 0)
  await closeSheet(p)
  ok('Journal entry listed with photo and text', (await p.locator('#trip-panel .memory').count()) === 1 && /Orecchiette/.test(await p.locator('#trip-panel').innerText()) && (await p.locator('#trip-panel .tile').count()) === 1)
  await axe(p, 'Journal')

  // Files
  await tab(p, 'Files')
  await p.locator('#trip-panel input[type=file]').setInputFiles(D + 'packing-list.pdf')
  await p.locator('.file-chip').waitFor()
  ok('Booking file attached to trip', /packing-list\.pdf/.test(await p.locator('.file-chip').innerText()))
  await p.reload(); await p.getByRole('heading', { name: 'Puglia with the family' }).waitFor()
  ok('Tab choice remembered after reload', await p.getByRole('tab', { name: 'Files' }).getAttribute('aria-selected') === 'true')

  // Edit trip dates
  await p.getByRole('button', { name: 'Edit' }).click()
  await p.getByLabel('To', { exact: true }).fill('2026-12-26')
  await p.getByPlaceholder('Optional').fill('Puglia, Italy')
  await p.waitForTimeout(800); await closeSheet(p)
  ok('Edit trip: dates & destination update', /Puglia, Italy · .*6 nights/.test(await p.locator('.trip-sub').innerText()))
  await tab(p, 'Plan')
  ok('Plan grows to 7 days, activities kept', (await p.locator('.day-h', { hasText: /^Day/ }).count()) === 7 && /Trulli/.test(await p.locator('#trip-panel').innerText()))

  // Other trips
  await p.goto(U + '#/modules/travel')
  for (const [n, a, z] of [['Japan one day', '', ''], ['Lisbon weekend', '2025-04-10', '2025-04-13']]) {
    await p.getByRole('button', { name: 'New trip' }).click()
    await p.getByPlaceholder('e.g. Puglia').fill(n)
    if (a) { await p.getByLabel('From (optional)').fill(a); await p.getByLabel('To', { exact: true }).fill(z) }
    await p.getByRole('button', { name: 'Create trip' }).click()
    await p.getByRole('heading', { name: n }).waitFor()
    await p.goto(U + '#/modules/travel')
  }
  const listText = await p.locator('main').innerText()
  ok('Sections: Coming up / Someday / Past (collapsed)', /COMING UP[\s\S]*Puglia[\s\S]*Starts in 6 days · 2 of 12 packed[\s\S]*SOMEDAY[\s\S]*Japan one day[\s\S]*Past trips \(1\)/i.test(listText) && !/Lisbon/.test(listText))
  await p.screenshot({ path: S + 'f1-trips.png' })
  await axe(p, 'Trip list')

  // Home coming up
  await p.goto(U + '#/settings'); await p.getByRole('switch', { name: /Show 'Coming up'/ }).check()
  await p.waitForTimeout(500)
  await p.goto(U); await p.getByText('Next step').waitFor()
  ok('Home "Coming up" shows next trip (when switched on)', /Puglia with the family[\s\S]*Starts in 6 days/.test(await p.locator('main').innerText()))
  await p.locator('.link-card').first().click()
  await p.waitForTimeout(300)
  ok('"Continue" opens a trip on its own page', /#\/modules\/travel\/trips\//.test(p.url()) && (await p.locator('dialog.sheet[open]').count()) === 0)

  // Backup round trip of a trip
  await p.goto(U + '#/data')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
  await dl.saveAs(D + 'bk-f.json')
  const before = await dbItems(p)
  const p2 = await (await b.newContext({ ...devices['iPhone 13'] })).newPage(); await p2.clock.setFixedTime(new Date('2026-12-14T11:00:00'))
  await p2.goto(U + '#/data'); await p2.locator('input[type=file]').setInputFiles(D + 'bk-f.json')
  await p2.getByRole('button', { name: 'Add to this device' }).click(); await p2.getByText('Backup added').waitFor()
  const after = await dbItems(p2)
  const norm = (a) => JSON.stringify([...a].sort((x, y) => x.id.localeCompare(y.id)))
  ok('Backup round trip keeps plan, packing, budget and journal exactly', norm(before) === norm(after))

  // Delete trip with journal + undo
  const trip = before.find((i) => i.title === 'Puglia with the family')
  await p.goto(U + '#/modules/travel/trips/' + trip.id)
  await p.getByRole('button', { name: 'Edit' }).click()
  await p.getByRole('button', { name: /More options/ }).click()
  await p.getByRole('button', { name: /Delete trip and its journal/ }).click()
  await p.getByText('Deleted with 1 journal entry').waitFor()
  ok('Delete trip removes its journal too', !(await dbItems(p)).some((i) => i.parentId === trip.id || i.id === trip.id))
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(400)
  const back = await dbItems(p)
  ok('Undo restores trip and journal', back.some((i) => i.id === trip.id) && back.some((i) => i.parentId === trip.id) && await p.getByRole('heading', { name: 'Puglia with the family' }).isVisible())

  ok('No console errors', errors.length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1) })
