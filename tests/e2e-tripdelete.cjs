// Delete a trip from its page, keep the other one, and undo works.
const { chromium, devices } = require('playwright')
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'nl-NL' })
  const p = await ctx.newPage(); let ok = 0, fail = 0
  const check = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); c ? ok++ : fail++ }
  for (const name of ['Costa Rica — Pura Vida', 'CR']) {
    await p.goto('http://localhost:4173/#/modules/travel'); await p.getByRole('button', { name: 'Nieuwe reis' }).click()
    await p.getByLabel('Waarheen?').first().fill(name); await p.getByRole('button', { name: 'Reis maken' }).click(); await p.waitForTimeout(400)
  }
  const btn = p.getByRole('button', { name: 'Reis verwijderen (je kunt het ongedaan maken)' })
  check('delete button visible', await btn.isVisible())
  await btn.click(); await p.waitForTimeout(500)
  check('back on travel list', p.url().endsWith('#/modules/travel'))
  check('CR gone', (await p.getByRole('link', { name: /^CR/ }).count()) === 0)
  check('Costa Rica kept', (await p.getByText('Costa Rica — Pura Vida').count()) > 0)
  await p.getByRole('button', { name: /Ongedaan|Herstel/ }).first().click(); await p.waitForTimeout(500)
  check('undo restores CR', (await p.getByRole('link', { name: /^CR/ }).count()) === 1)
  await p.screenshot({ path: process.env.SHOT || '/tmp/x.png' })
  console.log(`${ok} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0)
})()
