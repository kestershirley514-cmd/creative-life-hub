const { chromium, devices } = require('playwright'); const fs = require('fs')
;(async () => {
  const b = await chromium.launch(); const U = 'http://localhost:4173/'
  const ctx = await b.newContext({ ...devices['iPhone 13'], acceptDownloads: true }); const p = await ctx.newPage()
  await p.goto(U + '#/settings'); await p.getByPlaceholder('Optional').fill('Sofia'); await p.getByText('XL', { exact: true }).click()
  await p.goto(U + '#/data')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
  await dl.saveAs('/tmp/claude-0/s/180771750532/scratchpad/s.json')
  const s = JSON.parse(fs.readFileSync('/tmp/claude-0/s/180771750532/scratchpad/s.json')).settings
  const ctx2 = await b.newContext({ ...devices['iPhone 13'] }); const q = await ctx2.newPage()
  await q.goto(U + '#/data'); await q.locator('input[type=file]').setInputFiles('/tmp/claude-0/s/180771750532/scratchpad/s.json')
  await q.getByText('Replace everything').click(); await q.getByText(/I understand/).click()
  await q.getByRole('button', { name: 'Replace and restore' }).click(); await q.getByText(/Restored/).waitFor()
  await q.goto(U); await q.waitForTimeout(200)
  const h = await q.locator('h1').innerText(); const t = await q.evaluate(() => document.documentElement.dataset.text)
  console.log(s && s.name === 'Sofia' && s.textSize === 'xl' ? 'PASS  settings in backup' : 'FAIL', '|', h.includes('Sofia') && t === 'xl' ? 'PASS  settings restored (replace)' : 'FAIL ' + h + t)
  await b.close()
})()
