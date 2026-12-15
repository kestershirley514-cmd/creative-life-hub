// Read aloud with the device voice: starts only on press, pauses between steps, pause/continue/stop, voice choice, stops when leaving.
const { chromium, devices } = require('playwright')
const fs = require('fs')
const axeSrc = fs.readFileSync('/home/user/node_modules/axe-core/axe.min.js', 'utf8')
const U = 'http://localhost:4173/'
const results = []
const ok = (name, cond, extra = '') => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`)
const MOCK = () => {
  window.__spoken = []; window.__cancels = 0
  const voices = [{ name: 'Claire', voiceURI: 'v.claire', lang: 'nl-NL', localService: true }, { name: 'Xander', voiceURI: 'com.apple.voice.enhanced.nl-NL.Xander', lang: 'nl-NL', localService: true }, { name: 'Ellen', voiceURI: 'v.ellen1', lang: 'nl-BE', localService: true }, { name: 'Ellen', voiceURI: 'v.ellen2', lang: 'nl-BE', localService: true }, { name: 'Samantha', voiceURI: 'v.sam', lang: 'en-US', localService: true }]
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  const ss = { speaking: false, getVoices: () => voices, addEventListener() {}, removeEventListener() {},
    speak(u) { window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name, rate: u.rate }); setTimeout(() => u.onend && u.onend(), 300) },
    cancel() { window.__cancels++ }, pause() {}, resume() {} }
  Object.defineProperty(window, 'speechSynthesis', { value: ss, configurable: true })
}
;(async () => {
  const b = await chromium.launch()
  const errors = []
  const ctx = await b.newContext({ ...devices['iPhone 13'], locale: 'nl-NL' })
  await ctx.addInitScript(MOCK)
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await p.clock.install()
  await p.goto(U + '#/modules/mindful/s/three-breaths'); await p.getByRole('heading', { name: 'Drie rustige ademhalingen' }).waitFor()
  ok('Read-aloud card, honestly labelled as computer voice', await p.getByText(/computerstem van je eigen apparaat — geen opname/).isVisible())
  ok('Nothing spoken before pressing', (await p.evaluate(() => window.__spoken.length)) === 0)
  await p.getByRole('button', { name: 'Voorlezen' }).click()
  let s = await p.evaluate(() => window.__spoken)
  ok('Starts with title + intro, Dutch, calm pace', s.length === 1 && s[0].text.startsWith('Drie rustige ademhalingen.') && s[0].lang === 'nl-NL' && s[0].rate === 0.85, JSON.stringify(s[0]))
  ok('Device default voice unless chosen (lets iPhone use its own setting)', s[0].voice === undefined, s[0].voice)
  await p.clock.runFor(300 + 1500 + 50)
  s = await p.evaluate(() => window.__spoken)
  ok('Then the first step', s.length === 2 && s[1].text === 'Zit of sta zoals het prettig is.', s.map((x) => x.text).join(' | '))
  ok('Shows where it is', await p.getByText('Deel 2 van 6').isVisible())
  await p.clock.runFor(300 + 3000)
  ok('Leaves a quiet pause between steps', (await p.evaluate(() => window.__spoken.length)) === 2)
  await p.clock.runFor(3200)
  ok('…then continues', (await p.evaluate(() => window.__spoken.length)) === 3)
  await p.getByRole('button', { name: 'Pauze' }).click()
  await p.clock.runFor(20000)
  ok('Pause stops speech', (await p.evaluate(() => window.__spoken.length)) === 3 && await p.getByRole('button', { name: 'Verder' }).isVisible())
  await p.getByRole('button', { name: 'Verder' }).click()
  s = await p.evaluate(() => window.__spoken)
  ok('Continue repeats the current part', s.length === 4 && s[3].text === s[2].text)
  await p.getByRole('button', { name: 'Stoppen', exact: true }).click()
  ok('Stop returns to the start button', await p.getByRole('button', { name: 'Voorlezen' }).isVisible())
  await p.locator('.tts-settings summary').click()
  const opts = await p.locator('.tts-settings select').first().locator('option').allInnerTexts()
  ok('Voice list: device default first, enhanced ★ next, region shown, no duplicates', JSON.stringify(opts) === JSON.stringify(['Standaardstem van je toestel', 'Xander (NL) ★', 'Claire (NL)', 'Ellen (Vlaams)']), JSON.stringify(opts))
  await p.locator('.tts-settings select').first().selectOption('v.claire')
  await p.locator('.tts-settings select').last().selectOption('1.6')
  ok('Voice settings tucked away and remembered', await p.evaluate(() => localStorage.getItem('clh.tts-voice-v2') === 'v.claire' && localStorage.getItem('clh.tts-pause') === '1.6'))
  const v = await (async () => { if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: axeSrc }); return p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id}: ${x.nodes[0]?.html?.slice(0, 90)}`)) })()
  ok('axe WCAG A/AA', v.length === 0, v.join(' | '))
  await p.getByRole('button', { name: 'Voorlezen' }).click()
  ok('Uses the chosen voice', (await p.evaluate(() => window.__spoken.at(-1).voice)) === 'Claire')
  const c0 = await p.evaluate(() => window.__cancels)
  await p.getByRole('link', { name: 'Stoppen — terug naar Mindful Moments' }).click()
  await p.getByRole('heading', { name: /Mindful Moments/ }).waitFor()
  ok('Leaving the session stops speaking', (await p.evaluate(() => window.__cancels)) > c0)
  await p.clock.runFor(30000)
  const n1 = await p.evaluate(() => window.__spoken.length)
  await p.clock.runFor(30000)
  ok('Nothing keeps talking in the background', (await p.evaluate(() => window.__spoken.length)) === n1)
  // Unsupported browser
  const c2 = await b.newContext({ ...devices['iPhone 13'], locale: 'nl-NL' })
  await c2.addInitScript(() => { delete window.speechSynthesis; Object.defineProperty(window, 'speechSynthesis', { value: undefined }); delete window.SpeechSynthesisUtterance })
  const p2 = await c2.newPage(); await p2.goto(U + '#/modules/mindful/s/wind-down')
  ok('Calm message when not supported', await p2.getByText(/Voorlezen werkt niet in deze browser|computerstem/).first().waitFor({ timeout: 5000 }).then(() => true).catch(() => false))
  await c2.close()
  ok('No console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
  console.log(results.join('\n')); await b.close()
})()
