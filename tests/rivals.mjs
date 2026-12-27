// Give each free-play opponent the same attack positions without telling it
// the solution or the move limit. Use the puzzle defender to answer each move.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { candidates } from '../src/ai.ts'
import { count, keepers, response, study } from '../src/journey.ts'
import { other, readBoard, winner } from '../src/rules.ts'
import { dailyPool } from '../src/studies.ts'

const attacks = (positions) => positions.filter((s) => !s.defend)
const main = attacks(Array.from({ length: count }, (_, i) => study(i)))
// One complete cycle of daily positions in a single orientation.
const daily = attacks(
  dailyPool.map((_, i) =>
    study(new Date((dailyPool.length * 360 + i) * 86400000).toISOString().slice(0, 10)),
  ),
)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const errors = []
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => localStorage.setItem('yijing_options', '{"mute":true}'))
  await page.goto(pathToFileURL(resolve('dist/test.html')).href)
  await page.waitForFunction(() => window.game, null, { timeout: 60000 })
  await page.evaluate(() => {
    freeze(true)
    game.mode = 'game'
    game.puzzle = undefined
    game.online = false
    game.cinema = false
  })
  const solve = async (level, position) => {
    const moves = position.start.slice()
    const board = readBoard(moves)
    const defender = other(position.side)
    for (let turn = 0; turn < position.limit; turn++) {
      const pick = await page.evaluate(
        async ({ moves, level, defender }) => {
          // Match.think uses the production worker, timeout and choice policy.
          game.difficulty = level
          game.human = defender
          game.reset(moves)
          await game.think()
          return game.intent
        },
        { moves, level, defender },
      )
      assert.equal(board[pick], 0, 'Invalid AI point in ' + position.key)
      moves.push(pick)
      board[pick] = position.side
      if (winner(board, pick)) return true
      if (turn === position.limit - 1) return false
      const reply = response(position, moves, board) ?? candidates(board, 2, defender)[0].i
      assert.equal(board[reply], 0)
      moves.push(reply)
      board[reply] = defender
      if (winner(board, reply)) return false
    }
    return false
  }
  for (const [table, positions] of [
    ['campaign', main],
    ['daily', daily],
  ]) {
    const results = []
    for (const [level, k] of keepers.entries()) {
      const counts = []
      // The first two opponents deliberately vary their choice, so collect
      // six reproducible runs. Higher ranks always take the first candidate.
      for (let run = 0; run < (level < 2 ? 6 : 1); run++) {
        await page.evaluate(
          (seed) => {
            Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
          },
          22497 + 47 * run,
        )
        let passed = 0
        for (const position of positions) if (await solve(level, position)) passed++
        counts.push(passed)
      }
      const mean = counts.reduce((a, b) => a + b, 0) / counts.length
      console.log(
        table,
        k.name,
        JSON.stringify({ counts, mean: +mean.toFixed(1), total: positions.length }),
      )
      results.push(mean)
    }
    assert(results.at(-1) > results[0])
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
