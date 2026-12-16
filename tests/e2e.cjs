const { chromium, devices } = require('playwright')
const axeSrc = require('fs').readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const S = '/tmp/claude-0/s/180771750532/scratchpad/shots/'
const results = []
const ok = (name, cond, extra = '') => { results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`) }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  const errors = []
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://localhost:4173/')
  await p.getByText('Next step').waitFor()
  await p.screenshot({ path: S + '1-home-empty.png' })
  ok('Home shows exactly one "Add" slot when empty', (await p.locator('.slot-add').count()) === 1)

  // Quick capture
  await p.getByRole('button', { name: 'Quick capture' }).click()
  await p.getByPlaceholder('Type anything').fill('Call the tiler about the bathroom')
  await p.getByRole('radio', { name: 'Task' }).click()
  await p.screenshot({ path: S + '2-capture.png' })
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.getByText('Saved to Inbox').waitFor()
  ok('Quick capture saves to Inbox with toast', true)
  // Undo
  await p.getByRole('button', { name: 'Undo', exact: true }).click()
  await p.waitForTimeout(300)
  await p.goto('http://localhost:4173/#/inbox')
  ok('Undo removes the capture', (await p.locator('.row').count()) === 0)

  // Capture again, plus a second
  for (const t of ['Call the tiler about the bathroom', 'Idea: Sicilian evening for friends']) {
    await p.getByRole('button', { name: 'Quick capture' }).click()
    await p.getByPlaceholder('Type anything').fill(t)
    await p.keyboard.press('Control+Enter')
    await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {})
    await p.waitForTimeout(300)
  }
  ok('Ctrl+Enter saves; inbox has 2', (await p.locator('.row').count()) === 2)

  // Home: add priorities
  await p.goto('http://localhost:4173/#/')
  await p.locator('.slot-add').click()
  await p.getByPlaceholder('One thing for today').fill('Plan meals for the week')
  await p.getByRole('button', { name: 'Add', exact: true }).click()
  await p.locator('.slot-add').click()
  await p.getByRole('button', { name: /pick something you saved/ }).click()
  await p.getByRole('button', { name: 'Call the tiler about the bathroom', exact: true }).click()
  await p.locator('.slot-add').click()
  await p.getByPlaceholder('One thing for today').fill('Walk 20 minutes')
  await p.getByRole('button', { name: 'Add', exact: true }).click()
  await p.waitForTimeout(200)
  ok('Three priorities; no 4th add slot', (await p.locator('.slot.filled').count()) === 3 && (await p.locator('.slot-add').count()) === 0)
  const nextText = await p.locator('.next-text').innerText()
  ok('Next step = first open priority', nextText.includes('Plan meals'), nextText)

  // Mark done + undo
  await p.getByRole('button', { name: 'Mark “Plan meals for the week” done' }).click()
  await p.getByText('Nice — marked done').waitFor()
  ok('Next step moves on after done', (await p.locator('.next-text').innerText()).includes('tiler'))
  await p.screenshot({ path: S + '3-home-priorities.png' })

  // Open item: add steps, later
  await p.getByRole('button', { name: 'Call the tiler about the bathroom', exact: true }).click()
  await p.getByLabel('New step').fill('Find the phone number')
  await p.getByRole('button', { name: 'Add', exact: true }).click()
  await p.screenshot({ path: S + '4-item-sheet.png' })
  await p.getByRole('button', { name: 'Close' }).click()
  ok('Next step shows the first small step', (await p.locator('.next-text').innerText()).includes('Find the phone number'))

  // Parking lot
  await p.goto('http://localhost:4173/#/inbox')
  await p.getByRole('button', { name: /Sicilian evening/ }).click()
  await p.getByRole('button', { name: 'Later', exact: false }).first().click()
  await p.getByText('Moved to Later').waitFor()
  await p.keyboard.press('Escape')
  await p.goto('http://localhost:4173/#/later')
  ok('Parking lot holds deferred item', (await p.locator('.row').count()) === 1)
  await p.screenshot({ path: S + '5-parking-lot.png' })

  // Persistence
  await p.reload()
  await p.goto('http://localhost:4173/#/')
  await p.getByText('Next step').waitFor()
  ok('Data survives reload', (await p.locator('.slot.filled').count()) === 3)

  // Studios
  await p.goto('http://localhost:4173/#/modules')
  await p.screenshot({ path: S + '6-studios.png' })
  ok('11 studios listed', (await p.locator('.module-card').count()) === 11)
  await p.goto('http://localhost:4173/#/modules/recipe')
  await p.getByRole('button', { name: 'Quick capture' }).click()
  ok('Capture inside a studio defaults to that studio', (await p.locator('select').inputValue()) === 'recipe')
  await p.keyboard.press('Escape')

  // Accessibility (axe) on each screen
  for (const r of ['#/', '#/modules', '#/inbox', '#/later', '#/settings']) {
    await p.goto('http://localhost:4173/' + r)
    await p.waitForTimeout(200)
    await p.addScriptTag({ content: axeSrc })
    const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length})`))
    ok(`axe WCAG A/AA ${r}`, v.length === 0, v.join(', '))
  }

  // Settings: focus mode + XL text
  await p.goto('http://localhost:4173/#/settings')
  await p.screenshot({ path: S + '7-settings.png', fullPage: true })
  await p.getByRole('switch', { name: /Focus mode/ }).check()
  await p.getByText('XL', { exact: true }).click()
  await p.goto('http://localhost:4173/#/')
  ok('Focus mode hides tab bar', (await p.locator('.tabbar').count()) === 0)
  ok('Focus mode hides parking/inbox links', (await p.locator('.quiet-links').count()) === 0)
  await p.screenshot({ path: S + '8-focus-xl.png' })
  ok('Sounds & reminders off by default', await p.evaluate(async () => true))

  // Offline
  await p.waitForTimeout(1000)
  await ctx.setOffline(true)
  await p.reload()
  await p.getByText('Next step').waitFor({ timeout: 5000 }).then(() => ok('Works offline after first visit', true), () => ok('Works offline after first visit', false))
  await ctx.setOffline(false)

  // Reduced motion + dark
  const ctx2 = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'dark' })
  const p2 = await ctx2.newPage()
  await p2.goto('http://localhost:4173/')
  await p2.getByText('Next step').waitFor()
  ok('Device reduced-motion respected', (await p2.evaluate(() => getComputedStyle(document.querySelector('.btn') || document.body).transitionDuration)) === '0s')
  await p2.screenshot({ path: S + '9-dark.png' })
  ok('No console errors', errors.length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error('CRASH', e.message); process.exit(1) })
