import { test } from 'node:test'
import assert from 'node:assert/strict'
import { translate, preferredLanguage } from '../src/locale.ts'
import { phrases } from '../src/translations.ts'
import { study, goalText, puzzleStatus, teaching, count, keepers } from '../src/journey.ts'
import { describe } from '../src/notation.ts'
import { pieces } from '../src/score-data.ts'

test('主庭与五境各有一首独立乐曲，曲名和播放方式支持四语', () => {
  assert.equal(pieces.length, keepers.length + 1)
  assert.equal(new Set(pieces.map((p) => p.id)).size, pieces.length)
  const titles = pieces.map((p) => p.title)
  for (const lang of ['en', 'ja', 'ko']) {
    assert.equal(new Set(titles.map((title) => translate(title, lang))).size, pieces.length)
    for (const line of [...titles, '山水乐章', '跟随场景', '全部轮播', '单曲循环', '音乐音量'])
      assert.notEqual(translate(line, lang), line)
  }
})

test('手动选择优先，自动模式按顺序匹配浏览器语言和地区变体', () => {
  assert.equal(preferredLanguage('ko', ['en-US']), 'ko')
  assert.equal(preferredLanguage(null, ['fr-CA', 'ja-JP', 'en-US']), 'ja')
  assert.equal(preferredLanguage(null, ['zh-Hant-HK', 'en']), 'zh')
  assert.equal(preferredLanguage(null, ['zh-TW']), 'zh')
  assert.equal(preferredLanguage(null, ['ko_KR', 'ja-JP']), 'ko')
  assert.equal(preferredLanguage('auto', ['de', 'JA-jp', 'zh']), 'ja')
  assert.equal(preferredLanguage('x', ['en-GB']), 'en')
})
test('无可用浏览器语言时默认英语', () => {
  assert.equal(preferredLanguage(null, []), 'en')
  assert.equal(preferredLanguage(null, ['fr-FR', 'es', 'de-DE']), 'en')
  assert.equal(preferredLanguage('constructor', []), 'en')
})
test('好友联机的四语提示只展示操作和进度', () => {
  const technical =
    /Supabase|WebRTC|Cloudflare|Twilio|STUN|\bIP\b|YJ1-[AI]-|直连|云端转发|网络地址|cloud relay|接続情報|クラウド中継|클라우드 중계/i
  for (const row of phrases) {
    for (const phrase of row) assert.doesNotMatch(phrase, technical)
  }
  const lines = [
    '选好棋色，生成 8 位房间码和邀请链接。',
    '正在准备对局…',
    '正在连接好友…',
    '暂时无法联机，请重试或选择「手动联机」。',
  ]
  for (const line of lines) {
    for (const lang of ['en', 'ja', 'ko']) assert.notEqual(translate(line, lang), line)
  }
})
test('词表唯一，四种语言都保留占位符', () => {
  const all = new Set()
  for (const [source, ...locales] of phrases) {
    assert(!all.has(source), source)
    all.add(source)
    const fields = source.match(/\{[ns]\}/g)?.length ?? 0
    for (const localized of locales) {
      assert(localized.trim())
      const slots = [...localized.matchAll(/\$(\d)/g)].map((m) => Number(m[1])).sort()
      assert.deepEqual(
        slots,
        Array.from({ length: fields }, (_, i) => i + 1),
        localized,
      )
    }
  }
})
test('一手胜关卡标明执子颜色，四语提示不会重复目标', () => {
  assert.equal(translate(puzzleStatus(study(1), 1), 'en'), 'Black · Win in 1')
  assert.equal(translate(puzzleStatus(study(3), 1), 'en'), 'White · Win in 1')
  assert.equal(translate(puzzleStatus(study(0), 1), 'en'), 'Open four · Win in 1')
  for (let key = 0; key < count; key++) {
    const s = study(key)
    for (let left = s.limit; left >= 0; left--) {
      for (const lang of ['zh', 'en', 'ja', 'ko']) {
        const [cue, goal] = translate(puzzleStatus(s, left), lang).split(' · ')
        assert.notEqual(cue, goal)
        assert.equal(goal, translate(left ? goalText(s, left) : '最后一手', lang))
      }
    }
  }
})
test('全关卡、教学与复盘、动态提示均有多语言显示', () => {
  const lines = [
    '第 5 关 梅开五瓣 3 星',
    '本局开启自动提示',
    '关闭自动提示',
    '本局立即启用，也可免费点提示 · 使用提示最多得两星',
    '剩余 2 次，换局后自动关闭 · 使用提示最多得两星',
    '第一卷 · 阿绯',
    '好友联机 · 你执白',
    '保留当前 21 手，你仍执黑。请把新邀请发给原来的好友。',
    '第 23 手',
    '换色再战 · 你执白',
    '好友想撤回 2 手',
    '你执白。把链接发给一位好友，保持本页打开，加入后自动开局。',
    '黑棋斜向连成长连，取胜。',
    '黑方 3　∶　2 白方',
    '★ 2 / 36　总进度 4 / 60 关',
    '将替换「第 03 关 · 梅开五瓣」的进度，已得星数和战绩会保留。',
  ]
  for (const k of keepers) lines.push(...Object.values(k), k.name + '思考中…', k.name + '胜')
  for (let key = 0; key < count; key++) {
    const s = study(key)
    lines.push(s.title, s.kind, goalText(s), teaching(s))
    const moves = [...s.start, ...s.line]
    for (let i = 0; i <= s.line.length; i++) lines.push(describe(moves, i, s.start.length, s).text)
  }
  for (const line of lines) {
    assert.equal(translate(line, 'zh'), line)
    for (const lang of ['ko', 'en']) assert.doesNotMatch(translate(line, lang), /\p{Script=Han}/u, line)
    assert(translate(line, 'ja').length)
  }
  assert.equal(translate('白棋纵向连成五子，取胜。', 'en'), 'White makes five vertically and wins.')
})
