const { chromium, devices } = require('playwright')
;(async () => {
  const b = await chromium.launch()
  for (const [dev, extra] of [['iPhone 13', {}], ['iPhone SE', {}]]) {
    const p = await (await b.newContext({ ...devices[dev], deviceScaleFactor: 2 })).newPage()
    await p.goto('http://localhost:4173/#/modules/travel')
    await p.getByRole('button', { name: 'New trip' }).click()
    await p.getByPlaceholder('e.g. Puglia').fill('Puglia with the family')
    await p.getByRole('button', { name: 'Create trip' }).click()
    await p.locator('.tabs').waitFor()
    const r = await p.evaluate(() => { const t = document.querySelector('.tabs'); return { fits: t.scrollWidth <= t.clientWidth, last: document.querySelector('.tabs button:last-child').getBoundingClientRect().right, w: t.getBoundingClientRect().right } })
    console.log(dev, r.fits ? 'PASS all 5 tabs visible' : 'FAIL tabs overflow', JSON.stringify(r))
    if (dev === 'iPhone SE') await p.screenshot({ path: '/tmp/claude-0/s/180771750532/scratchpad/shots/f4-tabs-se.png' })
  }
  await b.close()
})()
