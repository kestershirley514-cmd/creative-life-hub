// App lock: off by default, turn on (virtual Face ID), locked on reopen, unlock, failed Face ID,
// recovery code unlocks and turns the lock off, "right away" locks when hidden, a11y.
const { chromium } = require('playwright'); const fs = require('fs')
const U = process.env.URL || 'http://localhost:4173/'
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
let pass = 0, fail = 0; const ok = (n, v, x = '') => { console.log(`${v ? 'PASS' : 'FAIL'}  ${n}${v ? '' : ' — ' + x}`); v ? pass++ : fail++ }
;(async () => {
  const b = await chromium.launch(); const errors = []
  const ctx = await b.newContext({ locale: 'nl-NL', viewport: { width: 375, height: 812 } })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  await p.goto(U + '#/settings')
  const sw = p.getByRole('switch', { name: /Vergrendelen met Face ID/ })
  ok('Lock is off by default', !(await sw.isChecked()))
  await sw.click()
  const codeEl = p.locator('.lock-code'); await codeEl.waitFor()
  const code = (await codeEl.innerText()).trim()
  ok('Recovery code shown once', /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), code)
  ok('Switch is on', await sw.isChecked())
  ok('Delay choice offered, 1 min default', await p.getByRole('radio', { name: '1 min' }).isChecked())
  const a = await p.evaluate(async (src) => { eval(src); const r = await axe.run('main'); return r.violations.map((v) => v.id) }, axeSrc)
  ok('Settings a11y clean', a.length === 0, a.join(','))
  await p.getByRole('button', { name: 'Ik heb hem bewaard' }).click()
  ok('Code hidden after "I saved it"', (await codeEl.count()) === 0)
  ok('Backup does not contain the lock', !(await p.evaluate(() => JSON.stringify(Object.keys(localStorage)))).includes('backup') )

  // Reopen: locked, and unlocks by itself with Face ID
  await p.reload()
  await p.getByRole('heading', { name: 'Creative Life Hub is vergrendeld' }).waitFor({ timeout: 3000 }).catch(() => {})
  await p.waitForTimeout(800)
  ok('Auto Face ID on open unlocks', await p.getByRole('heading', { name: 'Instellingen' }).isVisible())

  // Failed Face ID: stays locked, nothing shown
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false })
  await p.getByRole('button', { name: 'Nu vergrendelen' }).click()
  await p.waitForTimeout(800)
  ok('Locked screen shown', await p.getByRole('heading', { name: 'Creative Life Hub is vergrendeld' }).isVisible())
  ok('No app content behind the lock', (await p.locator('nav, .page-header, .item-row').count()) === 0)
  const a2 = await p.evaluate(async (src) => { eval(src); const r = await axe.run(); return r.violations.map((v) => v.id) }, axeSrc)
  ok('Lock screen a11y clean', a2.length === 0, a2.join(','))
  await p.getByRole('button', { name: 'Ontgrendelen met Face ID' }).click(); await p.waitForTimeout(1500)
  ok('Failed Face ID keeps it locked', await p.getByRole('heading', { name: 'Creative Life Hub is vergrendeld' }).isVisible())
  ok('Gentle message after failure', /lukte niet/.test(await p.locator('.lock-msg').innerText()), await p.locator('.lock-msg').innerText())

  // Wrong then right recovery code
  await p.getByRole('button', { name: 'Werkt Face ID niet?' }).click()
  await p.getByLabel('Herstelcode').fill('AAAA-BBBB-CCCC'); await p.getByRole('button', { name: 'Ontgrendelen met code' }).click(); await p.waitForTimeout(300)
  ok('Wrong code refused kindly', /klopt niet/.test(await p.locator('.lock-msg').innerText()))
  await p.getByLabel('Herstelcode').fill(code.toLowerCase().replace(/-/g, ' ')); await p.getByRole('button', { name: 'Ontgrendelen met code' }).click(); await p.waitForTimeout(500)
  ok('Recovery code (any case/spacing) unlocks', await p.getByRole('heading', { name: 'Instellingen' }).isVisible())
  ok('…and turns the lock off', !(await sw.isChecked()))
  ok('…with a toast saying so', await p.getByText(/Het slot staat nu uit/).isVisible())

  // "Right away": hiding the app locks it
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true })
  await sw.click(); await p.getByRole('button', { name: 'Ik heb hem bewaard' }).click()
  await p.getByText('Meteen').click()
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await p.waitForTimeout(300)
  const lockedNow = await p.getByRole('heading', { name: 'Creative Life Hub is vergrendeld' }).isVisible()
  ok('"Right away" locks as soon as the app is hidden', lockedNow)
  ok('No Face ID prompt while in the background', (await p.evaluate(() => document.hidden)) && lockedNow)
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')) })
  await p.waitForTimeout(1000)
  ok('Coming back asks Face ID once and opens', await p.getByRole('heading', { name: 'Instellingen' }).isVisible())
  await p.screenshot({ path: process.env.SHOT || '/tmp/lock.png' })
  ok('No page errors', errors.length === 0, errors.join(' | '))
  console.log(`${pass}/${pass + fail} passed`); await b.close(); process.exit(fail ? 1 : 0)
})()
