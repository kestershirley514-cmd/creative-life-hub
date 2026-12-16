const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const D = '/tmp/claude-0/s/180771750532/scratchpad/'
const S = D + 'shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const dump = (p) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => {
  const tx = r.result.transaction(['items', 'media']); const a = tx.objectStore('items').getAll(); const m = tx.objectStore('media').getAll()
  tx.oncomplete = async () => {
    const media = await Promise.all(m.result.map(async (x) => { let w = 0, h = 0; try { const bm = await createImageBitmap(x.blob); w = bm.width; h = bm.height } catch {} return { id: x.id, itemId: x.itemId, size: x.blob.size, thumb: x.thumb ? x.thumb.size : 0, w, h, name: x.name } }))
    res({ items: a.result, media }); r.result.close()
  } } }))
const closeSheet = async (p) => { await p.keyboard.press('Escape'); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {}) }
const axe = async (p, label) => {
  await p.addScriptTag({ content: axeSrc })
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
  ok(`axe WCAG A/AA ${label}`, v.length === 0, v.join(', '))
}

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true })
  const p = await ctx.newPage(); await p.clock.setFixedTime(new Date('2026-12-14T11:00:00'))
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.goto(U + '#/modules/memory')
  await p.getByText('No memories yet').waitFor()
  ok('Empty timeline is gentle', true)
  await axe(p, 'Memory empty')

  // New memory from a big photo with EXIF date
  await p.locator('label:has-text("New memory with photos") input').setInputFiles(D + 'big.jpg')
  await p.locator('#item-title').waitFor()
  await p.waitForTimeout(300)
  ok('New memory opens with title selected', await p.evaluate(() => document.activeElement?.id === 'item-title' && document.activeElement.selectionEnd === 10))
  let d = await dump(p)
  let mem = d.items.find((i) => i.kind === 'memory')
  ok('Date taken read from photo (EXIF)', mem.date === '2019-07-21', mem.date)
  const big = d.media[0]
  ok('Big photo stored smaller (≤2048px) with thumbnail', big.w <= 2048 && big.h <= 2048 && big.size < 6942709 / 2 && big.thumb > 0 && big.thumb < 120000,
    `${big.w}x${big.h}, ${(big.size / 1024).toFixed(0)} KB (was 6780 KB), thumb ${(big.thumb / 1024).toFixed(0)} KB`)
  await p.keyboard.type('Sunset in Cefalù')
  await p.getByPlaceholder('Optional').fill('Cefalù, Sicily')
  await p.getByPlaceholder('What happened?').fill('We ate granita on the harbour wall\nand watched the sky turn pink.')
  await p.waitForTimeout(800)
  ok('Memory editor hides Done/Later/Today buttons', (await p.locator('dialog .actions').count()) === 0)
  await p.screenshot({ path: S + 'e2-editor.png' })
  await axe(p, 'Memory editor')
  await closeSheet(p)
  ok('Timeline groups by month', await p.getByRole('heading', { name: 'July 2019' }).isVisible())
  ok('Card shows title, place and story', /Sunset in Cefalù[\s\S]*Cefalù, Sicily[\s\S]*granita/.test(await p.locator('.memory').innerText()))

  // Second memory with two photos (one with date) → on this day
  await p.locator('label:has-text("New memory with photos") input').setInputFiles([D + 'p3.jpg', D + 'p2.jpg'])
  await p.locator('#item-title').waitFor()
  await p.keyboard.type('Christmas market with Nonna')
  await p.waitForTimeout(700)
  await closeSheet(p)
  d = await dump(p)
  mem = d.items.find((i) => i.title.startsWith('Christmas'))
  ok('Date from the photo that has one', mem.date === '2023-12-14', mem.date)
  ok('"On this day" shows the memory from 3 years ago', await p.getByText('On this day · 3 years ago').isVisible())
  await p.screenshot({ path: S + 'e1-timeline.png' })

  // Lightbox
  await p.locator('.on-this-day .tile').first().click()
  await p.locator('dialog.lightbox[open]').waitFor()
  ok('Lightbox opens', /1 \/ 2/.test(await p.locator('.lightbox-top').innerText()))
  await p.keyboard.press('ArrowRight')
  ok('Arrow key moves to next photo', /2 \/ 2/.test(await p.locator('.lightbox-top').innerText()))
  await p.screenshot({ path: S + 'e3-lightbox.png' })
  await axe(p, 'Lightbox')
  await p.keyboard.press('Escape')
  await p.locator('dialog.lightbox').waitFor({ state: 'detached' })
  ok('Esc closes lightbox', true)

  // Albums
  await p.getByRole('tab', { name: /Albums/ }).click()
  await p.getByText('Albums are optional').waitFor()
  await p.getByRole('button', { name: 'New album' }).click()
  await p.getByLabel('Album name').fill('Sicily')
  await p.getByRole('button', { name: 'Create' }).click()
  await p.locator('.album-card').click()
  await p.getByRole('heading', { name: 'Sicily' }).waitFor()
  await p.getByRole('button', { name: /Add memories you already have/ }).click()
  await p.locator('.row', { hasText: 'Sunset in Cefalù' }).getByRole('button', { name: 'Add' }).click()
  await p.waitForTimeout(300)
  ok('Add existing memory to album', (await p.locator('.memory').count()) === 1)
  await axe(p, 'Album view')
  await p.goto(U + '#/modules/memory')
  ok('Tab choice remembered (Albums)', await p.getByRole('tab', { name: /Albums/ }).getAttribute('aria-selected') === 'true')
  ok('Album shows cover photo and count', (await p.locator('.album-cover img').count()) === 1 && /1 memory/.test(await p.locator('.album-card').innerText()))
  await p.screenshot({ path: S + 'e4-albums.png' })
  await axe(p, 'Albums')

  // Remove photo + undo inside editor
  await p.getByRole('tab', { name: 'Timeline' }).click()
  await p.locator('.memory-text', { hasText: 'Christmas market' }).first().click()
  await p.locator('dialog .tile').first().click()
  await p.getByRole('button', { name: 'Remove photo' }).click()
  await p.getByText('Attachment removed').waitFor()
  ok('Remove photo from viewer', (await p.locator('dialog.sheet .tile').count()) === 1)
  await p.getByRole('button', { name: 'Undo', exact: true }).click()
  await p.waitForTimeout(300)
  ok('Undo brings photo back', (await p.locator('dialog.sheet .tile').count()) === 2)
  ok('Album picker in editor', (await p.locator('dialog select').first().locator('option').allInnerTexts()).includes('Sicily'))
  await closeSheet(p)

  // Quick capture photo into Memory Studio
  await p.getByRole('button', { name: 'Quick capture' }).click()
  ok('Capture in Memory Studio defaults there', (await p.locator('dialog select').inputValue()) === 'memory')
  await p.getByPlaceholder('Type anything').fill('Beach day')
  await p.locator('dialog input[type=file]').setInputFiles(D + 'big.jpg')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
  d = await dump(p)
  ok('Captured photo lands on timeline with its date', d.items.find((i) => i.title === 'Beach day')?.date === '2019-07-21' && (await p.locator('.memory').count()) >= 3)

  // Delete album → memories stay
  await p.goto(U + '#/modules/memory/albums/' + d.items.find((i) => i.kind === 'album').id)
  await p.getByRole('button', { name: 'Edit' }).click()
  await p.getByRole('button', { name: /More options/ }).click()
  await p.getByRole('button', { name: /Delete album/ }).click()
  await p.waitForTimeout(300)
  ok('Deleted album page explains memories are safe', await p.getByText(/Its memories are still in your timeline/).isVisible())
  await p.goto(U + '#/modules/memory'); await p.getByRole('tab', { name: 'Timeline' }).click()
  ok('Memories survive album delete', (await p.locator('.memory').count()) >= 3)

  // Keep originals
  await p.goto(U + '#/settings')
  await p.getByRole('switch', { name: /Keep full-size photos/ }).check()
  await p.goto(U + '#/modules/memory')
  await p.locator('label:has-text("New memory with photos") input').setInputFiles(D + 'big.jpg')
  await p.locator('#item-title').waitFor(); await closeSheet(p)
  d = await dump(p)
  ok('"Keep full-size photos" stores the original', d.media.some((m) => m.size === 6942709 && m.w === 4000))

  // Backup round trip without thumbnails
  await p.goto(U + '#/data')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
  await dl.saveAs(D + 'bk-e.json')
  const bk = JSON.parse(fs.readFileSync(D + 'bk-e.json', 'utf8'))
  ok('Backup excludes thumbnails (smaller file)', bk.media.every((m) => !('thumb' in m)))
  const p2 = await (await b.newContext({ ...devices['iPhone 13'] })).newPage(); await p2.clock.setFixedTime(new Date('2026-12-14T11:00:00'))
  await p2.goto(U + '#/data'); await p2.locator('input[type=file]').setInputFiles(D + 'bk-e.json')
  await p2.getByRole('button', { name: 'Add to this device' }).click(); await p2.getByText('Backup added').waitFor()
  await p2.goto(U + '#/modules/memory'); await p2.waitForTimeout(800)
  const loaded = await p2.locator('.memory .tile img').evaluateAll((imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length)
  ok('Restored memories show photos (dates kept)', loaded >= 3 && await p2.getByRole('heading', { name: 'July 2019' }).isVisible(), `${loaded} images`)

  ok('No console errors', errors.length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1) })
