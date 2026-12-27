// Full loopback gateway with a fake upstream. No paid requests, even when the
// development machine has a real key. The browser never sees the upstream key.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const port = 47537,
  address = 'http://127.0.0.1:' + port
const runtime = `
let n=0
globalThis.fetch=async(url,options)=>{
  if(url!=='https://api.deepseek.com/chat/completions'||options.headers.Authorization!=='Bearer local-test-only')throw Error()
  const {messages}=JSON.parse(options.body)
  const input=JSON.parse(messages[1].content)
  if(!messages[0].content.includes('English')||JSON.stringify(Object.keys(input))!=='["moves"]')throw Error()
  n++
  if(n===1){
    if(input.moves.length||!messages[0].content.includes('执黑'))throw Error()
    return Response.json({choices:[{message:{content:JSON.stringify({i:112,text:'I take the center.'})}}]})
  }
  if(n===2) throw new DOMException('timeout','TimeoutError')
  if(n===3)return Response.json({sk:'private-provider-body'},{status:401})
  throw Error()
}
await import('./server/main.mjs')
`
const start = async (key) => {
  const server = spawn(process.execPath, ['--input-type=module', '-e', runtime], {
    env: { ...process.env, YIJING_PORT: String(port), DEEPSEEK_API_KEY: key },
  })
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('Local server unavailable')
    }),
  ])
  return server
}
const stop = async (server) => {
  const done = once(server, 'exit')
  server.kill()
  await done
}
const server = await start('local-test-only')
let browser
try {
  const post = (body, origin = address) =>
    fetch(address + '/api/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    })
  assert.equal((await post({ moves: [] }, 'https://example.org')).status, 403)
  assert.equal((await post({ moves: [1, 1] })).status, 400)
  assert.equal((await post({ moves: [], lang: 'untrusted' })).status, 400)
  assert.equal((await post({ moves: [], blob: 'x'.repeat(3000) })).status, 413)
  assert.equal((await fetch(address + '/server/.env.local')).status, 404)
  assert(!(await (await fetch(address)).text()).includes('local-test-only'))
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  await page.addInitScript(() =>
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true })),
  )
  const click = (sel) => page.locator(sel).click()
  const external = []
  page.on('request', (req) => {
    if (req.url().startsWith('http') && !req.url().startsWith(address + '/'))
      external.push(new URL(req.url()).hostname)
  })
  await page.goto(address)
  await page.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
  await click('#begin')
  await click('#settings')
  await click('#quit')
  const save = await page.evaluate(() => localStorage.getItem('yijing_journey_v1'))
  await click('#new')
  for (const [width, height] of [
    [320, 568],
    [740, 360],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(160)
    const fits = await page.locator('#optionalAI').evaluate((el) => {
      const panel = document.querySelector('#menu').getBoundingClientRect()
      return [el, document.querySelector('#duelFriends')].every((button) => {
        const box = button.getBoundingClientRect()
        return (
          button.scrollWidth <= button.clientWidth + 1 &&
          box.right <= panel.right &&
          box.bottom <= panel.bottom &&
          box.top >= panel.top
        )
      })
    })
    assert(fits, 'Rival card and friend controls must fit at ' + width)
  }
  await click('[data-side="2"]')
  assert.match(await page.locator('#optionalAI').innerText(), /AI Master/)
  await click('#optionalAI')
  await page.waitForFunction(() => document.querySelector('#turn b').textContent.includes('Your turn'))
  assert.match(await page.locator('#moves').innerText(), /DeepSeek.*1/)
  assert.match(await page.locator('#turn').innerText(), /Master move/)
  await page.keyboard.press('2')
  await page.waitForTimeout(1750)
  await page.mouse.click(241, 422)
  await page.waitForFunction(
    () =>
      document.querySelector('#moves').textContent.includes('3') &&
      document.querySelector('#turn b').textContent.includes('Your turn'),
    null,
    { timeout: 20000 },
  )
  assert.match(await page.locator('#turn').innerText(), /Timeout.*Local AI/)
  await click('#settings')
  await click('#quit')
  assert.equal(await page.evaluate(() => localStorage.getItem('yijing_journey_v1')), save)
  assert.deepEqual(external, [])
  await page.waitForTimeout(1200)
  const auth = await post({ moves: [], lang: 'en' })
  assert.equal(auth.status, 502)
  assert.deepEqual(await auth.json(), { reason: 'auth' })
  console.log('Loopback isolation, AI black opening, timeout fallback and safe upstream errors passed')
} finally {
  await browser?.close()
  await stop(server)
}
const disabled = await start('')
try {
  const status = await (await fetch(address + '/api/status')).json()
  assert.equal(status.enabled, false)
  assert(!(await (await fetch(address)).text()).includes('DeepSeek'))
  console.log('No key, no local AI master entry')
} finally {
  await stop(disabled)
}
