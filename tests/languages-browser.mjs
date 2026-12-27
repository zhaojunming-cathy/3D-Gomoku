import { chromium, firefox, webkit } from 'playwright-core'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { publicGame } from '../src/room-config.ts'
const engine = { firefox, webkit, chromium }[process.env.TEST_ENGINE || 'chromium']
const browser = await engine.launch(
  engine === chromium ? { channel: 'chrome', args: ['--enable-unsafe-swiftshader'] } : {},
)
const live = !!process.env.PAGES_LIVE
const url = live ? publicGame : pathToFileURL(process.cwd() + '/dist/弈境.html').href
const p = await browser.newPage({ locale: 'ko-KR', viewport: { width: 320, height: 568 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('request', (r) => {
  if (/^https?:/.test(r.url()) && !(live && r.url().startsWith(publicGame)))
    errors.push('Unexpected external request')
})
const click = (id) => p.locator('#' + id).evaluate((el) => el.click())
const ready = () => p.locator('#loading').waitFor({ state: 'hidden', timeout: 60000 })
const choice = (lang) => p.locator('#languageChoices [data-lang="' + lang + '"]')
const current = () => p.locator('#languageChoices [aria-checked="true"]').getAttribute('data-lang')
const stored = () => p.evaluate(() => localStorage.getItem('yijing_language'))
const rendered = () => p.locator('html').getAttribute('lang')
const choose = async (lang, id = 'language') => {
  const trigger = p.locator('#' + id)
  await trigger.click()
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  await choice(lang).click()
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
  assert.equal(await current(), lang)
}
const setBrowser = (languages, language) =>
  p.evaluate(
    ([preferences, primary]) => {
      Object.defineProperties(navigator, {
        languages: { configurable: true, value: preferences },
        language: { configurable: true, value: primary },
      })
      dispatchEvent(new Event('languagechange'))
    },
    [languages, language],
  )
try {
  await p.addInitScript(() => {
    localStorage.setItem('yijing_options', JSON.stringify({ movie: false, mute: true, eco: true }))
  })
  await p.goto(url)
  await ready()
  assert.equal(await p.locator('select#language,select#settingsLanguage').count(), 0)
  assert.equal(await current(), 'auto')
  assert.equal(await rendered(), 'ko')
  assert.equal(await stored(), null)
  await p.addStyleTag({
    content: '*,*::before,*::after{animation:none!important;transition:none!important}',
  })
  await setBrowser(['fr-CA', 'ja-JP', 'en'], 'fr-CA')
  assert.equal(await rendered(), 'ja')
  await setBrowser(['fr-CA', 'de-DE'], 'fr-CA')
  assert.equal(await rendered(), 'en')
  await setBrowser([], 'zh-TW')
  assert.equal(await rendered(), 'zh-CN')
  await setBrowser(undefined, undefined)
  assert.equal(await rendered(), 'en')
  assert.equal(await stored(), null)
  await p.locator('#language').focus()
  await p.keyboard.press('ArrowDown')
  assert(await choice('auto').evaluate((el) => document.activeElement === el))
  await p.keyboard.press('End')
  await p.keyboard.press('ArrowUp')
  await p.keyboard.press('Enter')
  assert.equal(await rendered(), 'ja')
  assert.equal(await stored(), 'ja')
  await setBrowser(['de-DE', 'ko-KR'], 'de-DE')
  assert.equal(await rendered(), 'ja')
  assert.equal(await p.locator('#browserLanguage').textContent(), '한국어')
  await choose('auto')
  assert.equal(await rendered(), 'ko')
  assert.equal(await stored(), null)
  await p.locator('#preferences').click()
  await p.locator('#settingsLanguage').click()
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [968, 755],
    [375, 633],
    [320, 568],
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(() => {
      const menu = document.getElementById('languageChoices').getBoundingClientRect()
      const chip = document.querySelector('.languageValue').getBoundingClientRect()
      return Math.abs(menu.right - chip.right) < 2 && Math.abs(menu.left + menu.right - innerWidth) < 2
    })
  }
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Escape')
  await p.locator('#languageMenu').waitFor({ state: 'hidden' })
  assert.equal(await stored(), null)
  assert.equal(await p.locator('#settingsLanguage').getAttribute('aria-expanded'), 'false')
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'settingsLanguage')
  await p.locator('#settingsLanguage').click()
  await p.mouse.click(3, 3)
  assert(await p.locator('#settingsPanel').isVisible())
  assert(!(await p.locator('#languageMenu').isVisible()))
  await click('cancel')
  const expected = { zh: '好友联机', en: 'Friends', ja: '友達対局', ko: '친구 대전' }
  for (const [lang, label] of Object.entries(expected)) {
    await choose(lang)
    assert.equal(await p.locator('#friends span').innerText(), label)
    assert.equal(await stored(), lang)
    assert.equal(await p.locator('#languageName').getAttribute('lang'), await rendered())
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
  await choose('en', 'settingsLanguage')
  await click('cancel')
  assert.equal(await p.locator('#mode').innerText(), '2 Players')
  await p.reload()
  await ready()
  assert.equal(await current(), 'en')
  assert.equal(await rendered(), 'en')
  await choose('auto')
  await p.reload()
  await ready()
  assert.equal(await stored(), null)
  assert.equal(await current(), 'auto')
  assert.equal(await rendered(), 'ko')
  assert.deepEqual(errors, [])
  console.log(
    engine.name(),
    'four languages, 240 cards, keyboard, browser matching, English fallback and manual/auto switching passed',
  )
} finally {
  await browser.close()
}
