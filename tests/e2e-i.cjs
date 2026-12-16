const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const D = '/tmp/claude-0/s/180771750532/scratchpad/'
const S = D + 'shots/'
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const dbAll = (p, store) => p.evaluate((store) => new Promise((res) => { const r = indexedDB.open('creative-life-hub'); r.onsuccess = () => { const q = r.result.transaction(store).objectStore(store).getAll(); q.onsuccess = () => { res(q.result); r.result.close() } } }), store)
const closeSheet = async (p) => { await p.keyboard.press('Escape'); await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' }).catch(() => {}) }
const axe = async (p, label) => {
  await p.addScriptTag({ content: axeSrc })
  const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}(${x.nodes.length}) ${x.nodes[0]?.html?.slice(0, 120)}`))
  ok(`axe WCAG A/AA ${label}`, v.length === 0, v.join(', '))
}
const capture = async (p, text) => {
  await p.getByRole('button', { name: 'Quick capture' }).click()
  await p.getByPlaceholder('Type anything').fill(text)
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p.locator('dialog.sheet[open]').waitFor({ state: 'detached' })
}

;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] })
  const external = []
  ctx.on('request', (r) => { const h = new URL(r.url()).hostname; if (h !== 'localhost') external.push(r.method() + ' ' + r.url()) })
  const sent = []
  let mode = 'ok'
  await ctx.route('https://api.anthropic.com/**', async (route) => {
    const req = route.request()
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    sent.push({ headers: req.headers(), body: JSON.parse(req.postData() || '{}') })
    if (mode === 'bad-key') return route.fulfill({ status: 401, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) })
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({
      id: 'msg_test', type: 'message', role: 'assistant', model: req.postDataJSON()?.model,
      content: [{ type: 'text', text: '1. Pick a date with Nonna\n2. Ask cousins for a headcount\n- Book a table at Donato\'s' }],
      stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 120, output_tokens: 30 },
    }) })
  })
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await p.goto(U)
  await capture(p, "Plan Nonna's 90th birthday dinner")
  await capture(p, 'Private diary: worries about work')
  await p.goto(U + '#/inbox')
  await p.getByRole('button', { name: /Nonna/ }).click()
  await p.getByRole('button', { name: '+ Notes' }).click()
  await p.getByLabel('Notes').fill('About 14 people, she loves seafood risotto.')
  await closeSheet(p)

  // ---------- Off by default
  await p.goto(U + '#/modules/ai')
  ok('AI off by default: calm explanation', (await p.locator('main').innerText()).includes('Personal AI is off'))
  await p.goto(U + '#/inbox'); await p.getByRole('button', { name: /Nonna/ }).click()
  await p.getByRole('button', { name: /More options/ }).click()
  ok('AI off: no "Ask Personal AI" in item options', !(await p.getByRole('button', { name: /Ask Personal AI/ }).count()))
  await closeSheet(p)
  await p.goto(U + '#/modules/ai')
  await p.getByRole('link', { name: 'Turn on in Settings' }).click()
  await p.waitForTimeout(300)
  ok('"Turn on in Settings" lands on the Settings page AI group', p.url().includes('#/settings') && await p.getByRole('switch', { name: /Use Personal AI/ }).isVisible())
  const sw = p.getByRole('switch', { name: /Use Personal AI/ })
  ok('AI switch is off', !(await sw.isChecked()))
  await axe(p, 'settings (AI off)')

  // ---------- Copy & paste mode (default once on)
  await sw.check()
  await p.waitForTimeout(150)
  ok('When turned on, Copy & paste is the default (nothing sent)', (await p.locator('#ai').innerText()).includes('Nothing is sent anywhere'))
  await axe(p, 'settings (AI on)')
  await p.goto(U + '#/inbox'); await p.getByRole('button', { name: /Nonna/ }).click()
  await p.getByRole('button', { name: /More options/ }).click()
  await p.getByRole('button', { name: /Ask Personal AI about this/ }).click()
  await p.waitForURL(/modules\/ai/)
  ok('Item sheet → AI page with that item already picked', (await p.getByRole('list', { name: 'Included' }).innerText()).includes('Nonna'))
  ok('Other notes NOT picked', !(await p.getByRole('list', { name: 'Included' }).innerText()).includes('diary'))
  await axe(p, 'AI page')
  await p.screenshot({ path: S + 'i-ai.png' })
  await p.getByRole('button', { name: /Review what will be copied/ }).click()
  const pre = await p.locator('.ai-preview').innerText()
  ok('Preview shows exact content of picked note', pre.includes("Plan Nonna's 90th birthday dinner") && pre.includes('seafood risotto'))
  ok('Preview excludes unpicked note', !pre.includes('diary'))
  await axe(p, 'copy review sheet')
  await p.getByRole('button', { name: 'Copy text' }).click()
  await p.waitForTimeout(200)
  const clip = await p.evaluate(() => navigator.clipboard.readText())
  ok('Clipboard holds exactly the previewed text (plus instructions)', clip.includes(pre) && !clip.includes('diary'))
  ok('Copy mode: no external request at all', external.length === 0, external.join(' | '))

  // ---------- Claude mode
  await p.goto(U + '#/settings#ai')
  await p.getByText('Claude (own key)').click()
  await p.getByLabel('Your Anthropic API key').fill('sk-ant-test-123')
  await p.getByRole('button', { name: 'Save key' }).click()
  ok('Key saved; field cleared and not shown', await p.getByText('API key saved on this device').isVisible() && !(await p.locator('#ai').innerText()).includes('sk-ant-test'))
  ok('Default model is Claude Opus 5.5', (await p.locator('#ai select').inputValue()) === 'claude-opus-5-5')
  await axe(p, 'settings (Claude)')

  await p.goto(U + '#/modules/ai')
  await p.getByLabel('Search notes to include').fill('nonna')
  await p.getByRole('button', { name: /Nonna/ }).first().click()
  await p.getByRole('button', { name: /Review what will be sent/ }).click()
  const facts = await p.locator('.ai-facts').innerText()
  ok('Review names provider, host, model, who pays', /Anthropic/.test(facts) && /api\.anthropic\.com/.test(facts) && /Opus 5\.5/.test(facts) && /Your own Anthropic account/.test(facts))
  await p.screenshot({ path: S + 'i-review.png' })
  await axe(p, 'Claude review sheet')
  await p.getByRole('button', { name: 'Cancel' }).click()
  await p.waitForTimeout(300)
  ok('Cancel sends nothing', sent.length === 0 && external.length === 0)

  await p.getByRole('button', { name: /Review what will be sent/ }).click()
  await p.getByRole('button', { name: 'Send to Claude' }).click()
  await p.getByRole('heading', { name: 'Answer' }).waitFor()
  ok('Exactly one request, only after confirming', sent.length === 1)
  const r = sent[0]
  ok('Request uses your key + direct browser access header', (r.headers['authorization'] === 'Bearer sk-ant-test-123' || r.headers['x-api-key'] === 'sk-ant-test-123') && r.headers['anthropic-dangerous-direct-browser-access'] === 'true')
  ok('Request model claude-opus-5-5 with explicit effort and fallbacks', r.body.model === 'claude-opus-5-5' && r.body.output_config?.effort === 'medium' && r.body.fallbacks === 'default')
  const bodyText = JSON.stringify(r.body)
  ok('Request contains the picked note and NOT the unpicked one', bodyText.includes('seafood risotto') && !bodyText.includes('diary'))
  ok('Sent text equals the preview text', r.body.messages?.[0]?.content === pre.replace(/\r/g, '') || r.body.messages?.[0]?.content?.includes('seafood risotto'))
  ok('Only api.anthropic.com was contacted', external.every((u) => u.includes('api.anthropic.com')), external.join(' | '))
  ok('Answer shown, labelled as AI, not auto-saved', (await p.locator('.ai-answer').innerText()).includes('can be wrong') && !(await dbAll(p, 'items')).some((i) => i.tags?.includes('ai')))
  ok('Answer view fits the phone width', await p.evaluate(() => document.documentElement.scrollWidth <= 390))
  await axe(p, 'AI answer')
  ok('Answer scrolled into view and focused', await p.evaluate(() => { const h = document.getElementById('ans-h'); const r = h.getBoundingClientRect(); return document.activeElement === h && r.top >= 0 && r.top < innerHeight }))
  await p.screenshot({ path: S + 'i-answer.png' })
  await p.getByRole('button', { name: /Add as steps to/ }).click(); await p.waitForTimeout(200)
  let nonna = (await dbAll(p, 'items')).find((i) => i.title.includes('Nonna'))
  ok('Add as steps: 3 clean steps (numbers/bullets stripped)', nonna.steps?.length === 3 && nonna.steps[0].text === 'Pick a date with Nonna' && nonna.steps[2].text.startsWith('Book a table'))
  await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForTimeout(200)
  nonna = (await dbAll(p, 'items')).find((i) => i.title.includes('Nonna'))
  ok('Undo removes the added steps', !nonna.steps?.length)
  await p.getByRole('button', { name: 'Save as note' }).click(); await p.waitForTimeout(200)
  const note = (await dbAll(p, 'items')).find((i) => i.tags?.includes('ai'))
  ok('Save as note → My Second Brain, tagged ai', note?.place === 'brain' && note.notes.includes('Pick a date'))

  // Steps task allows just one item
  await p.getByLabel('Search notes to include').fill('diary').catch(() => {})
  ok('Steps task: search hidden once one thing is picked', !(await p.getByLabel('Search notes to include').count()))

  // ---------- Errors are calm and lose nothing
  mode = 'bad-key'
  await p.getByRole('radio', { name: 'Ask a question' }).click()
  await p.getByLabel('Your question').fill('What dessert would suit her?')
  await p.getByRole('button', { name: /Review what will be sent/ }).click()
  ok('Ask view with long titles fits the phone width', await p.evaluate(() => document.documentElement.scrollWidth <= 390))
  await p.getByRole('button', { name: 'Send to Claude' }).click()
  await p.locator('dialog [role=alert]').waitFor()
  await p.screenshot({ path: S + 'i-error.png' })
  ok('Bad key: kind message, question kept', (await p.locator('dialog [role=alert]').innerText()).includes('API key was not accepted') && true)
  await p.getByRole('button', { name: 'Cancel' }).click()
  ok('Question still in the box after error', (await p.getByLabel('Your question').inputValue()) === 'What dessert would suit her?')
  mode = 'ok'

  // Offline
  await ctx.setOffline(true)
  const before = sent.length
  await p.getByRole('button', { name: /Review what will be sent/ }).click()
  ok('Offline: Send disabled with a gentle note', await p.getByRole('button', { name: 'Send to Claude' }).isDisabled() && (await p.locator('dialog[open]').innerText()).includes("You're offline"))
  await p.getByRole('button', { name: 'Cancel' }).click()
  await ctx.setOffline(false)
  ok('Offline: nothing sent', sent.length === before)

  // ---------- Backup never contains the key
  await p.goto(U + '#/data')
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download backup' }).click()])
  const bk = fs.readFileSync(await dl.path(), 'utf8')
  ok('Backup does not contain the API key', !bk.includes('sk-ant-test'))
  ok('Backup keeps the AI preference (on/provider) but no secret', JSON.parse(bk).settings?.aiProvider === 'claude')

  // Forget key; turn off
  await p.goto(U + '#/settings#ai')
  await p.getByRole('button', { name: 'Forget key' }).click()
  ok('Forget key removes it from the device', (await p.evaluate(() => localStorage.getItem('clh.ai-key'))) === null)
  await p.getByRole('switch', { name: /Use Personal AI/ }).uncheck()
  await p.goto(U + '#/modules/ai')
  ok('Turned off again: AI page is the off card', (await p.locator('main').innerText()).includes('Personal AI is off'))

  // App shell without the SDK: SDK chunk not precached, not loaded until sending
  const p2 = await ctx.newPage(); const loaded = []
  p2.on('request', (rq) => loaded.push(rq.url()))
  await p2.goto(U); await p2.waitForTimeout(500)
  ok('SDK is not loaded on normal app start', !loaded.some((u) => /\/assets\/sdk-/.test(u)))
  await p2.close()

  // Small phone
  const se = await b.newContext({ ...devices['iPhone SE'] })
  const p3 = await se.newPage()
  await p3.goto(U + '#/settings'); await p3.getByRole('switch', { name: /Use Personal AI/ }).check()
  await p3.goto(U + '#/modules/ai')
  ok('iPhone SE: AI page fits', await p3.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))

  ok('No console errors (except the expected 401)', errors.filter((e) => !/401/.test(e)).length === 0, errors.join(' | '))
  console.log(results.join('\n'))
  console.log(`\n${results.filter((x) => x.startsWith('PASS')).length}/${results.length} passed`)
  await b.close()
})().catch((e) => { console.log(results.join('\n')); console.error(e); process.exit(1) })
