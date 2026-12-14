const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const D = '/tmp/claude-0/s/180771750532/scratchpad/'
const S = D + 'shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)

async function capture(p, text, { photo } = {}) {
  await p.getByRole('button', { name: 'Quick capture' }).click()
  await p.getByPlaceholder('Type anything').fill(text)
  if (photo) await p.locator('dialog input[type=file]').setInputFiles(photo)
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {})
  await p.waitForTimeout(150)
}
async function countItems(p) {
  return p.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => {
      const tx = r.result.transaction(['items', 'media']); const a = tx.objectStore('items').count(); const b = tx.objectStore('media').count()
      tx.oncomplete = () => { res({ items: a.result, media: b.result }); r.result.close() }
    }
  }))
}

;(async () => {
  const b = await chromium.launch()
  const errors = []
  const mk = async (opts = {}) => {
    const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true, ...opts })
    const p = await ctx.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    return { ctx, p }
  }

  // --- Device A: create data
  const A = await mk()
  await A.p.goto(U); await A.p.getByText('Next step').waitFor()
  await capture(A.p, 'Holiday photo from Sicily', { photo: '/home/user/public/icon-512.png' })
  for (const t of ['Book table for anniversary', 'Learn 10 Italian words', 'Watch La dolce vita', 'Repaint the hallway']) await capture(A.p, t)
  await A.p.goto(U + '#/inbox')
  await A.p.getByRole('button', { name: /Book table/ }).click()
  await A.p.getByLabel('New step').fill('Check the calendar')
  await A.p.getByRole('button', { name: 'Add', exact: true }).click()
  await A.p.keyboard.press('Escape')
  await A.p.goto(U)
  await A.p.locator('.slot-add').click()
  await A.p.getByPlaceholder('One thing for today').fill('Water the plants')
  await A.p.getByRole('button', { name: 'Add', exact: true }).click()
  await A.p.waitForTimeout(200)
  ok('Home shows gentle backup line when ≥5 items and no backup', await A.p.getByRole('link', { name: /Backup/ }).isVisible())
  await A.p.screenshot({ path: S + 'c1-home-nudge.png' })

  // Storage + backup
  await A.p.goto(U + '#/data')
  await A.p.getByText(/used of about/).waitFor()
  ok('Storage usage and quota shown', true, await A.p.getByText(/used of about/).innerText())
  await A.p.screenshot({ path: S + 'c2-data.png', fullPage: true })
  const [dl] = await Promise.all([A.p.waitForEvent('download'), A.p.getByRole('button', { name: 'Download backup' }).click()])
  const backupPath = D + 'backup-A.json'
  await dl.saveAs(backupPath)
  const bk = JSON.parse(fs.readFileSync(backupPath, 'utf8'))
  ok('Backup file is versioned', bk.app === 'creative-life-hub' && bk.version === 1, `name ${dl.suggestedFilename()}`)
  ok('Backup contains 6 items, 1 photo, 1 day plan', bk.items.length === 6 && bk.media.length === 1 && bk.days.length === 1,
    `${bk.items.length} items, ${bk.media.length} media, ${bk.days.length} days`)
  ok('Photo bytes identical in backup', Buffer.from(bk.media[0].data, 'base64').equals(fs.readFileSync('/home/user/public/icon-512.png')))
  await A.p.goto(U); await A.p.waitForTimeout(200)
  ok('Backup line disappears after a backup', (await A.p.getByRole('link', { name: /Backup/ }).count()) === 0)

  // --- Device B: empty, restore (merge)
  const B = await mk()
  await B.p.goto(U + '#/data'); await B.p.getByText('Restore from a backup').waitFor()
  await B.p.locator('input[type=file]').setInputFiles(backupPath)
  await B.p.getByText('In this backup').waitFor()
  const pv = await B.p.locator('.preview').innerText()
  ok('Preview shows contents before changing anything', /6 items, 1 photo /.test(pv) && /6 new to this device/.test(pv))
  ok('Nothing written during preview', (await countItems(B.p)).items === 0)
  await B.p.screenshot({ path: S + 'c3-restore-preview.png', fullPage: true })
  await B.p.getByRole('button', { name: 'Add to this device' }).click()
  await B.p.getByText('Backup added to this device').waitFor()
  const cB = await countItems(B.p)
  ok('Round trip: all items and photo restored', cB.items === 6 && cB.media === 1, JSON.stringify(cB))
  await B.p.goto(U); await B.p.getByText('Next step').waitFor()
  ok('Round trip: today\'s priority restored', (await B.p.locator('.slot.filled').count()) === 1, String(await B.p.locator('.slot.filled').count()))
  await B.p.goto(U + '#/inbox')
  await B.p.getByRole('button', { name: /Holiday photo/ }).click()
  const imgOk = await B.p.locator('dialog img.thumb.large').evaluate((img) => img.complete && img.naturalWidth === 512).catch(() => false)
  ok('Round trip: photo displays at original size', imgOk)
  await B.p.keyboard.press('Escape')
  await B.p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {})
  await B.p.getByRole('button', { name: /Book table/ }).click()

  ok('Round trip: small steps restored', await B.p.getByText('Check the calendar').waitFor({ timeout: 5000 }).then(() => true, () => false))
  await B.p.keyboard.press('Escape')
  // Deep equality of item records
  const itemsB = await B.p.evaluate(() => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const q = r.result.transaction('items').objectStore('items').getAll(); q.onsuccess = () => res(q.result) } }))
  const norm = (a) => JSON.stringify([...a].sort((x, y) => x.id.localeCompare(y.id)))
  ok('Round trip: item records identical', norm(itemsB) === norm(bk.items))

  // Merge keeps newer local edit and never deletes
  await B.p.getByRole('button', { name: /Repaint the hallway/ }).click()
  await B.p.locator('#item-title').fill('Repaint the hallway — sage green')
  await B.p.waitForTimeout(900)
  await B.p.keyboard.press('Escape')
  await capture(B.p, 'Only on device B')
  await B.p.goto(U + '#/data')
  await B.p.locator('input[type=file]').setInputFiles(backupPath)
  await B.p.getByText('In this backup').waitFor()
  ok('Preview notices newer local changes', /1 changed more recently here/.test(await B.p.locator('.preview').innerText()))
  await B.p.getByRole('button', { name: 'Add to this device' }).click()
  await B.p.getByText('Backup added to this device').waitFor()
  await B.p.goto(U + '#/inbox')
  ok('Merge keeps the newer local edit', await B.p.getByText('Repaint the hallway — sage green').isVisible())
  ok('Merge never deletes local-only items', await B.p.getByText('Only on device B').isVisible() && (await countItems(B.p)).items === 7)

  // Replace: needs confirmation + safety download
  await B.p.goto(U + '#/data')
  await B.p.locator('input[type=file]').setInputFiles(backupPath)
  await B.p.getByText('In this backup').waitFor()
  await B.p.getByText('Replace everything').click()
  ok('Replace is blocked until confirmed', await B.p.getByRole('button', { name: 'Replace and restore' }).isDisabled())
  await B.p.getByText(/I understand that the 7 items/).click()
  await B.p.screenshot({ path: S + 'c4-replace.png', fullPage: true })
  const [safety] = await Promise.all([B.p.waitForEvent('download'), B.p.getByRole('button', { name: 'Replace and restore' }).click()])
  await B.p.getByText(/Restored\. A copy/).waitFor()
  const sp = D + 'safety.json'; await safety.saveAs(sp)
  ok('Replace downloads a safety copy first (with the 7 current items)', safety.suggestedFilename().startsWith('life-hub-before-restore') && JSON.parse(fs.readFileSync(sp, 'utf8')).items.length === 7)
  ok('Replace makes device match backup', (await countItems(B.p)).items === 6)

  // Bad files
  fs.writeFileSync(D + 'bad.json', '{"hello": "world"}'); fs.writeFileSync(D + 'broken.json', '{not json')
  for (const [f, msg] of [['bad.json', 'not a Life Hub backup'], ['broken.json', 'could not be read']]) {
    await B.p.locator('input[type=file]').setInputFiles(D + f)
    ok(`Rejects ${f} with a clear message, nothing changed`, await B.p.getByRole('alert').getByText(new RegExp(msg)).waitFor().then(() => true, () => false) && (await countItems(B.p)).items === 6)
  }
  const future = { ...bk, version: 99 }; fs.writeFileSync(D + 'future.json', JSON.stringify(future))
  await B.p.locator('input[type=file]').setInputFiles(D + 'future.json')
  ok('Rejects backup from a newer app version', await B.p.getByRole('alert').getByText(/newer version/).waitFor().then(() => true, () => false))

  // axe on data screen with preview open
  await B.p.locator('input[type=file]').setInputFiles(backupPath)
  await B.p.getByText('In this backup').waitFor()
  await B.p.addScriptTag({ content: axeSrc })
  const v = await B.p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
  ok('axe WCAG A/AA on Your data (with preview)', v.length === 0, v.join(', '))

  // --- Device C: storage full simulation
  const C = await mk()
  await C.p.goto(U); await C.p.getByText('Next step').waitFor()
  await capture(C.p, 'Saved before storage filled up')
  await C.p.evaluate(() => {
    const orig = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...a) { if (this.name === 'items') throw new DOMException('full', 'QuotaExceededError'); return orig.apply(this, a) }
  })
  await C.p.getByRole('button', { name: 'Quick capture' }).click()
  await C.p.getByPlaceholder('Type anything').fill('This one will not fit')
  await C.p.getByRole('button', { name: 'Save', exact: true }).click()
  await C.p.waitForTimeout(400)
  const toast = await C.p.locator('.toast').innerText().catch(() => '')
  ok('Storage full: clear message, nothing deleted', /Storage is full.*Nothing was deleted/.test(toast) && (await countItems(C.p)).items === 1, toast)
  ok('Storage full: draft kept in capture box', (await C.p.getByPlaceholder('Type anything').inputValue()) === 'This one will not fit')
  await C.p.screenshot({ path: S + 'c5-quota.png' })

  ok('No unexpected console errors', errors.filter((e) => !/QuotaExceeded|full/.test(e)).length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1) })
