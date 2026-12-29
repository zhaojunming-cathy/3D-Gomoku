import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { host } from './tt-host.mjs'
import { publicGame, roomOrigin } from '../src/room-config.ts'

// The second player runs the unmodified web entry. No room ids, signals,
// clipboard contents or private seat keys are printed or saved as artifacts.
const web = pathToFileURL(resolve(process.env.TT_WEB_REFERENCE || 'dist/test.html')).href
const shareBase = new URL(process.env.GAME_PUBLIC_URL || publicGame).href
const rpc = (process.env.TT_ROOM_ORIGIN || roomOrigin) + '/rest/v1/rpc/gomoku_room'
await host(
  async ({ page: p, browser, errors, start }) => {
    const requests = new Set()
    p.on('request', (r) => {
      if (r.method() === 'POST') requests.add(r.url())
    })
    const tap = async (id) => {
      const xy = await p.evaluate(async (id) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
        const el = yj.doc.getElementById(id)
        if (!el || el.closest('[hidden]') || el.disabled) throw Error('Inactive control: ' + id)
        const rect = yj.ui.rect(el)
        const x = rect.left + rect.width / 2,
          y = rect.top + rect.height / 2
        if (!el.contains(yj.ui.hit(x, y))) throw Error('Unexpected target for ' + id)
        return [x, y]
      }, id)
      await p.touchscreen.tap(...xy)
    }
    const wait = (fn) => p.waitForFunction(fn, null, { timeout: 40000 })
    const phoneMove = async (x) => {
      const xy = await p.evaluate((x) => {
        const g = yj.hall.game,
          pt = g.focus.clone().set(x, 0, 0).project(g.rig.camera)
        return [((pt.x + 1) * innerWidth) / 2, ((1 - pt.y) * innerHeight) / 2]
      }, x)
      await p.touchscreen.tap(...xy)
    }
    for (const manual of [false, true]) {
      if (manual) await start({ rtc: true, noCrypto: true })
      const guest = await browser.newPage({
        locale: 'zh-CN',
        viewport: { width: 393, height: 852 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      })
      guest.setDefaultTimeout(75000)
      guest.on('pageerror', (e) => errors.push(e.message))
      try {
        await guest.goto(web)
        await guest.waitForFunction(() => window.game)
        await tap('friends')
        if (manual) await tap('manualLink')
        await tap('peerAction')
        await wait(
          () =>
            !yj.doc.getElementById('outgoing').hidden ||
            yj.doc.getElementById('peerState').classList.contains('error'),
        )
        const issue = await p.evaluate(() =>
          yj.doc.getElementById('peerState').classList.contains('error')
            ? yj.doc.getElementById('peerState').textContent
            : '',
        )
        assert.equal(issue, '')
        await tap('copyCode')
        const code = await p.evaluate(() => window.copied)
        if (manual) assert(/^YJ1-I-/.test(code))
        else {
          assert(/^\d{8}$/.test(code))
          assert.deepEqual([...requests], [rpc])
          await tap('copySignal')
          assert(await p.evaluate((url) => window.copied === url, shareBase + '#room=' + code))
          await tap('shareRoom')
          assert(await p.evaluate((k) => window.shared === 'room=' + k, code))
          await tap('showQR')
          assert(await p.evaluate(() => !yj.doc.getElementById('roomQR').hidden))
          await tap('showQR')
        }
        await guest.locator('#friends').tap()
        await guest.locator('#joinTab').tap()
        if (manual) await guest.locator('#manualLink').tap()
        await guest.locator('#friendInput').fill(code)
        await guest.locator('#peerAction').tap()
        if (manual) {
          await guest.locator('#friendOutput').waitFor()
          const answer = await guest.locator('#friendOutput').inputValue()
          assert(/^YJ1-A-/.test(answer))
          await tap('friendInput')
          await p.evaluate((value) => events.KeyboardConfirm({ value }), answer)
          await tap('peerAction')
        }
        await wait(
          () =>
            yj.hall.game.mode === 'friend' &&
            yj.hall.friends.connected &&
            yj.hall.game.phase === 'ready',
        )
        await guest.waitForFunction(() => game.mode === 'friend' && hall.friends.connected)
        assert.equal(await p.evaluate(() => yj.hall.game.human), 1)
        if (!manual) assert(await p.evaluate(() => yj.hall.friends.link.relayed))
        await phoneMove(0)
        await guest.waitForFunction(() => game.moves.length === 1 && game.phase === 'ready')
        const xy = await guest.evaluate(() => {
          const pt = game.focus.clone().set(1, 0, 0).project(game.rig.camera)
          return [((pt.x + 1) * innerWidth) / 2, ((1 - pt.y) * innerHeight) / 2]
        })
        await guest.touchscreen.tap(...xy)
        await wait(() => yj.hall.game.moves.length === 2 && yj.hall.game.phase === 'ready')
        assert.deepEqual(await p.evaluate(() => yj.hall.game.moves), [112, 113])
        await tap('undo')
        await guest.locator('#peerYes').tap()
        await wait(() => !yj.hall.game.moves.length && yj.hall.game.phase === 'ready')
        await tap('settings')
        await tap('resign')
        await tap('proceed')
        await guest.waitForFunction(() => game.endedGame && game.winner === 2)
        await wait(() => yj.hall.game.endedGame && yj.hall.game.winner === 2)
        console.log(
          manual ? 'Manual YJ1 WebRTC' : 'Automatic room with no native WebRTC, real HTTPS mailbox',
          'passed invitation, two moves, undo and resignation.',
        )
      } finally {
        await p.evaluate(() => yj.hall.friends.link?.close()).catch(() => {})
        await guest.close()
      }
    }
    assert.deepEqual(errors, [])
  },
  { online: true, noCrypto: true },
)
