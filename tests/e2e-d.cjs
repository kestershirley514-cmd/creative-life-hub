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

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(U + '#/modules/brain')
  await p.getByText('Your second brain is empty').waitFor()
  ok('Empty state is friendly and explains #tags', await p.getByText('#tags').isVisible())

  // 1. Smart capture into brain
  await p.getByRole('button', { name: 'Quick capture' }).click()
  ok('Capture opened in Brain defaults to Brain', (await p.locator('dialog select').inputValue()) === 'brain')
  await p.getByPlaceholder('Type anything').fill('Lovely ragù recipe #Italy #recipes https://www.example.com/ragu')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
  let it = (await dbItems(p)).find((i) => i.url)
  ok('Capture: link + #tags extracted, title cleaned', it && it.kind === 'link' && it.title === 'Lovely ragù recipe' && it.url === 'https://www.example.com/ragu' && JSON.stringify(it.tags) === '["italy","recipes"]', JSON.stringify(it && { t: it.title, tags: it.tags, k: it.kind }))
  ok('List row shows domain and tags', /example\.com/.test(await p.locator('.row').first().innerText()) && /#italy/.test(await p.locator('.row').first().innerText()))

  // 2. New note
  await p.getByRole('button', { name: 'New note' }).click()
  await p.locator('#item-title').waitFor()
  ok('New note opens with title selected', await p.evaluate(() => { const e = document.activeElement; return e?.id === 'item-title' && e.selectionStart === 0 && e.selectionEnd === 8 }))
  await p.keyboard.type('Trip ideas for Puglia')
  await p.getByPlaceholder('Write freely').fill('Alberobello trulli\nPolignano a Mare — swim at Lama Monachile')
  await p.getByLabel('Add tag').fill('it')
  await p.getByRole('button', { name: '#italy', exact: true }).click()
  await p.getByLabel('Add tag').fill('travel ')
  await p.waitForTimeout(800)
  await p.screenshot({ path: S + 'd2-note.png' })
  await closeSheet(p)
  it = (await dbItems(p)).find((i) => i.kind === 'note')
  ok('Note autosaves title, notes and tags (with suggestion)', it?.title === 'Trip ideas for Puglia' && /Lama Monachile/.test(it.notes) && JSON.stringify(it.tags) === '["italy","travel"]', JSON.stringify(it?.tags))

  // 3. Add file
  await p.locator('label:has-text("Add file") input').setInputFiles(D + 'packing-list.pdf')
  await p.getByRole('button', { name: /packing-list/ }).waitFor()
  await p.getByRole('button', { name: /packing-list/ }).click()
  const chip = p.locator('.file-chip')
  ok('File stored as document with name and size', /packing-list\.pdf/.test(await chip.innerText()) && /B ·/.test(await chip.innerText()))
  ok('File can be opened/downloaded', (await chip.getAttribute('href')).startsWith('blob:'))
  await p.getByRole('button', { name: 'Remove packing-list.pdf' }).click()
  await p.getByText('Attachment removed').waitFor()
  ok('Remove attachment', (await chip.count()) === 0)
  await p.getByRole('button', { name: 'Undo', exact: true }).click()
  await p.locator('.file-chip').waitFor()
  ok('Undo brings attachment back', (await p.locator('.file-chip').count()) === 1)
  await closeSheet(p)

  // Some inbox item for "everywhere"
  await p.goto(U + '#/')
  await p.getByRole('button', { name: 'Quick capture' }).click()
  await p.getByPlaceholder('Type anything').fill('Buy orecchiette for the ragu')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
  await p.goto(U + '#/modules/brain')

  // 4. Search
  const search = p.getByPlaceholder('Search notes')
  await search.fill('ragu')
  ok('Search ignores accents (ragu → ragù)', (await p.locator('.row').count()) === 1 && /Lovely ragù/.test(await p.locator('.row').innerText()))
  await p.getByLabel('Also search the other studios').check()
  ok('Search everywhere finds Inbox item, shows its place', (await p.locator('.row').count()) === 2 && /Inbox/.test(await p.locator('.list').innerText()))
  await p.screenshot({ path: S + 'd3-search.png' })
  await search.fill('#italy')
  ok('Search by #tag', (await p.locator('.row').count()) === 2)
  await search.fill('puglia swim')
  ok('Search matches words across title and notes', (await p.locator('.row').count()) === 1)
  await search.fill('lasagne')
  ok('No results: gentle message', await p.getByText(/Nothing found for “lasagne”/).isVisible())
  await search.fill('')

  // 5. Filters & tags
  await p.getByRole('radio', { name: 'Links' }).click()
  ok('Filter Links', (await p.locator('.row').count()) === 1)
  await p.getByRole('radio', { name: 'Files' }).click()
  ok('Filter Files', (await p.locator('.row').count()) === 1)
  await p.getByRole('radio', { name: 'All' }).click()
  await p.getByRole('button', { name: /^Tags/ }).click()
  await p.locator('.chip', { hasText: '#travel' }).click()
  ok('Tag filter', (await p.locator('.row').count()) === 1 && await p.getByText('Showing').isVisible())
  await p.screenshot({ path: S + 'd1-brain.png' })
  await p.getByRole('button', { name: 'Clear' }).click()
  ok('3 items in brain', (await p.locator('.row').count()) === 3)

  // 6. a11y
  await p.addScriptTag({ content: axeSrc })
  let v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
  ok('axe WCAG A/AA Second Brain', v.length === 0, v.join(', '))
  await p.getByRole('button', { name: /Trip ideas/ }).click()
  await p.locator('#item-title').waitFor()
  v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
  ok('axe WCAG A/AA note editor', v.length === 0, v.join(', '))
  await closeSheet(p)

  // 7. Backup round trip keeps tags + file name
  await p.goto(U + '#/data')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
  await dl.saveAs(D + 'bk-d.json')
  const bk = JSON.parse(fs.readFileSync(D + 'bk-d.json', 'utf8'))
  const p2 = await (await b.newContext({ ...devices['iPhone 13'] })).newPage()
  await p2.goto(U + '#/data'); await p2.locator('input[type=file]').setInputFiles(D + 'bk-d.json')
  await p2.getByRole('button', { name: 'Add to this device' }).click(); await p2.getByText('Backup added').waitFor()
  await p2.goto(U + '#/modules/brain'); await p2.getByRole('button', { name: /packing-list/ }).click()
  ok('Backup keeps tags and file names', bk.media.some((m) => m.name === 'packing-list.pdf') && /packing-list\.pdf/.test(await p2.locator('.file-chip').innerText()) && bk.items.some((i) => i.tags?.includes('travel')))

  // Other studios unaffected
  await p.goto(U + '#/modules/learning')
  ok('Other studios still open (Learning has its own page now)', await p.getByRole('button', { name: 'Learn something new' }).isVisible())
  ok('No console errors', errors.length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1) })
