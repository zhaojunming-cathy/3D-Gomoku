import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ locale: 'ko-KR', viewport: { width: 320, height: 568 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('request', (r) => {
  if (/^https?:/.test(r.url())) errors.push('Unexpected external request')
})
const click = (id) => p.locator('#' + id).evaluate((el) => el.click())
const ready = () => p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
try {
  await p.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
  })
  await p.goto(pathToFileURL(process.cwd() + '/dist/弈境.html').href)
  await ready()
  assert.equal(await p.locator('#language').inputValue(), 'ko')
  await p.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}',
  })
  const expected = { zh: '好友联机', en: 'Friends', ja: '友達対局', ko: '친구 대전' }
  for (const [lang, label] of Object.entries(expected)) {
    await p.selectOption('#language', lang)
    assert.equal(await p.locator('#friends span').innerText(), label)
    assert.equal(await p.locator('#settingsLanguage').inputValue(), lang)
    await click('map')
    const result = await p.evaluate((lang) => {
      const found = new Set(),
        bad = new Set()
      const rect = (e) => e.getBoundingClientRect()
      for (const book of document.querySelectorAll('#books button')) {
        book.click()
        const exit = rect(document.getElementById('cancel')),
          next = rect(document.getElementById('nextBook'))
        if (next.right > exit.left && next.top < exit.bottom && next.left < exit.right)
          bad.add('chapter buttons overlap')
        for (const level of document.querySelectorAll('#route button')) {
          if (level.getAttribute('aria-pressed') !== 'true') level.click()
          const card = document.getElementById('studyCard'),
            details = card.querySelector('div')
          const title = document.getElementById('lessonName').textContent
          found.add(level.dataset.key)
          if (
            details.scrollWidth > details.clientWidth + 2 ||
            rect(details).height > rect(card).height - 4
          )
            bad.add(title + ' layout')
          if (
            ['en', 'ko'].includes(lang) &&
            /\p{Script=Han}/u.test(card.innerText + level.getAttribute('aria-label'))
          )
            bad.add(title + ' translation')
        }
      }
      return { count: found.size, bad: [...bad] }
    }, lang)
    assert.equal(result.count, 60)
    assert.deepEqual(result.bad, [], lang + ' ' + result.bad.join(', '))
    await click('cancel')
    for (const id of ['new', 'daily', 'friends', 'preferences']) {
      await click(id)
      if (id === 'friends') await click('joinTab')
      if (id === 'preferences') await click('how')
      const problems = await p.evaluate((lang) => {
        const d = document.getElementById('menu'),
          bad = []
        if (d.scrollWidth > d.clientWidth + 1) bad.push('overflow')
        for (const e of d.querySelectorAll('*:not([lang])')) {
          if (e.closest('svg,select') || !e.getClientRects().length) continue
          if (
            ['en', 'ko'].includes(lang) &&
            /\p{Script=Han}/u.test(
              [
                e.title,
                e.ariaLabel,
                e.placeholder,
                ...[...e.childNodes].filter((t) => t.nodeType === 3).map((t) => t.nodeValue),
              ].join(''),
            )
          )
            bad.push(e.id || e.textContent)
        }
        return bad
      }, lang)
      assert.deepEqual(problems, [], lang + ' ' + id + ' ' + problems.join(', '))
      await click('cancel')
    }
  }
  await click('pair')
  await click('settings')
  await click('options')
  await p.selectOption('#settingsLanguage', 'en')
  await click('cancel')
  assert.equal(await p.locator('#mode').innerText(), '2 Players')
  await p.reload()
  await ready()
  assert.equal(await p.locator('#language').inputValue(), 'en')
  assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  assert.deepEqual(errors, [])
  console.log(
    'Four languages, 240 study cards at 320px, dialogs, auto-detection, in-game switch and persistence passed',
  )
} finally {
  await browser.close()
}
