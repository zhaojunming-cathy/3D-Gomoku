// Measure the *actual* web controls, including controls populated by Hall.
// This runs only in the build browser. No page screenshots are used at runtime.
import { prepareLanguage, installLanguages, put } from '../../src/language'
import { Hall } from '../../src/hall'
import { setIcon, stars, face } from '../../src/ui'
import { challenge } from '../../src/journey'
prepareLanguage()
const hall = new Hall()
installLanguages()
const by = (id) => document.getElementById(id)
const $ = (s) => document.querySelector(s)
const text = (s, t) => put($(s), t)
const show = (...ids) => ids.forEach((id) => (by(id).hidden = false))
const hide = (...ids) => ids.forEach((id) => (by(id).hidden = true))
const click = (id) => by(id).click()
const toggle = (id, flag) => (by(id).hidden = !flag)
const pressed = (parent, index) =>
  [...by(parent).querySelectorAll('button')].forEach((el, i) =>
    el.setAttribute('aria-pressed', String(index === i)),
  )
window.measureUI = (capture) => {
  const lobby = () => capture('lobby', '#lobby')
  hall.progress(100, '棋灵就位')
  lobby()
  hide('loading')
  show('resumeNote')
  text('#resumeNote', '第 01 关 · 墨灵唤龙 · 已保存')
  capture('resume', '#resumeNote')
  hide('resumeNote')
  click('language')
  capture('languages', '#languageChoices')
  click('languageMenu')
  hall.enter(challenge(0))
  show('loading')
  capture('boarding', '#lobby')
  hall.home()
  hall.failure('连接中断，请重试')
  capture('failure', '#lobby')
  document.body.classList.remove('load-error')
  hide('loading')
  by('titleSound').disabled = false
  const panel = (id, key = id) => {
    hall.close()
    hall.show(id)
    show('previous')
    if (id === 'review') pressed('versions', 0)
    if (id === 'map') hide('previous')
    capture(key, '#menu')
  }
  for (const id of ['map', 'daily', 'duel', 'scene', 'settings', 'help', 'score']) {
    panel(id)
    if (id === 'map') {
      show('previous')
      capture('mapBack', '#menu')
      const won = $('#route button:not([aria-pressed=true])')
      won.classList.add('won')
      capture('won', '#route button.won')
      won.classList.remove('won')
      show('chapterMark')
      text('#chapterMark', '满星')
      capture('mark', '#chapterMark')
      hide('chapterMark')
    }
    if (id === 'score') {
      show('musicIssue')
      capture('scoreIssue', '#menu')
      hide('musicIssue')
    }
    if (id === 'settings') {
      click('settingsLanguage')
      capture('settingsLanguages', '#languageChoices')
      click('languageMenu')
    }
    if (id === 'duel') {
      hide('duelFriends')
      capture('duelGame', '#menu')
    }
  }
  hall.close()
  click('friends')
  // The hall has no 3D instance during measurement. Capture the enabled
  // plaque, then apply the original disabled state at runtime while loading.
  const peerFrame = (name) => {
    by('peerAction').disabled = false
    by('peerState').textContent = ''
    capture(name, '#menu')
    text('#peerState', '正在准备棋盘…')
    capture(name + 'Status', '#menu')
    by('peerState').textContent = ''
  }
  show('previous', 'manualLink')
  peerFrame('friend')
  click('joinTab')
  peerFrame('join')
  click('hostTab')
  click('manualLink')
  peerFrame('manual')
  click('joinTab')
  peerFrame('manualJoin')
  click('manualLink')
  click('hostTab')
  hide('friendTabs', 'friendSides', 'peerAction', 'incoming')
  by('peerAction').disabled = false
  text('#friendTip', '当前浏览器不支持手动联机，请换个浏览器再试。')
  text('#peerState', '')
  capture('unavailable', '#menu')
  show(
    'peerReset',
    'outgoing',
    'roomDigits',
    'copySignal',
    'shareRoom',
    'showQR',
    'copyCode',
    'friendOutput',
  )
  text('#roomDigits', '0000 0000')
  text('#outLabel', '邀请链接 · 10 分钟内有效')
  text('#peerState', '等待好友加入…')
  text('#copySignal span', '复制链接')
  text('#friendTip', '你执黑。只把房间码或链接告诉一位好友，保持本页打开。')
  capture('outgoing', '#menu')
  show('roomQR')
  by('roomQR').width = by('roomQR').height = 246
  capture('qr', '#menu')
  hide('outgoing')
  capture('waiting', '#menu')
  show('peerAction')
  hide('manualLink')
  text('#friendTip', '好友邀你下一局五子棋。')
  peerFrame('invited')
  show('manualLink', 'outgoing', 'incoming', 'copyCode')
  hide('roomDigits', 'shareRoom', 'showQR', 'roomQR')
  text('#friendTip', '你执黑 · 黑方先行 · 请保持本页打开')
  text('#copySignal span', '复制邀请链接')
  text('#inLabel', '第二步 · 填入好友的应答码')
  text('#outLabel', '第一步 · 私发邀请链接给好友')
  peerFrame('signal')
  hide('incoming', 'peerAction', 'copyCode')
  text('#peerState', '等待邀请人填入应答码…')
  text('#outLabel', '把应答码发回给邀请人')
  text('#copySignal span', '复制应答码')
  capture('answer', '#menu')
  hall.close()
  text('#pausedAt', '第 01 关 · 墨灵唤龙')
  text('#saveInfo', '落子后自动保存棋局')
  panel('pause')
  hide('reset', 'choose', 'change')
  show('resign')
  capture('pauseFriend', '#menu')
  panel('reset')
  text('#replayName', '墨灵唤龙')
  text('#stoneName', '黑棋 · 第 1 手')
  text('#commentary', '挡住了一端，另一处仍可成五。')
  text('#playCount', '1 / 3')
  panel('review')
  hide('versions')
  capture('reviewFree', '#menu')
  hall.close()
  document.body.classList.remove('at-title')
  text('#mode', '01 · 墨灵唤龙')
  text('#moves', '活四 · 2 手内连五')
  text('#turn b', '轮到你 · 黑棋')
  text('#turn small', '阿绯 · 挑战中')
  text('#guide span', '点金色花印，先连成四子')
  text('#talk b', '阿绯')
  text('#talk span', '瞧，金色花印亮了！')
  text('#peerAsk b', '好友想悔棋')
  face(by('portrait'), 0)
  show('talk', 'peerAsk', 'cameraMenu', 'lens', 'freeze', 'skip', 'photoHint', 'notice')
  text('#notice', '长按放大瞄准，松手落子')
  text('#aimLabel', '松开落子')
  for (const selector of [
    'header',
    '#turn',
    '#guide',
    '#talk',
    '#peerAsk',
    '#cameraMenu',
    '#lens',
    '#freeze',
    '#skip',
    '#photoHint',
  ])
    capture(selector.replace('#', ''), selector)
  by('lens').classList.add('blocked')
  capture('lensBlocked', '#lens')
  hide('peerAsk')
  capture('notice', '#notice')
  text('#notice', '已悔棋')
  capture('shortNotice', '#notice')
  document.body.dataset.sight = 'top'
  capture('guideTop', '#guide')
  document.body.dataset.sight = 'home'
  for (const [key, ids] of Object.entries({
    intro: ['restart'],
    puzzle: ['hint', 'restart'],
    game: ['hint', 'rivals'],
    pair: ['swap'],
    friend: [],
    reconnect: ['reconnect'],
  })) {
    for (const id of ['hint', 'restart', 'rivals', 'swap', 'reconnect']) toggle(id, ids.includes(id))
    toggle('undo', key !== 'reconnect')
    for (const home of [true, false]) {
      toggle('home', home)
      capture('tools' + key + Number(home), '#tools')
    }
  }
  show('result', 'resultMark')
  text('#resultMark', '圆满')
  text('#result small', '第 01 关 · 墨灵唤龙')
  text('#result strong', '破局成功')
  text('#verdict', '2 手完成 · 3 星已收集')
  by('medals').innerHTML = stars(3)
  for (const medals of [true, false]) {
    toggle('medals', medals)
    for (const buttons of [
      'review,again,improve,leave',
      'review,again,leave',
      'review,leave',
      'review,again,improve',
      'review,again',
      'review',
    ]) {
      for (const id of ['review', 'again', 'improve', 'leave'])
        toggle(id, buttons.split(',').includes(id))
      capture('result' + Number(medals) + buttons, '#result')
    }
  }
  show('collection')
  by('chooseItem').add(new Option('听岚 · 旅装造型'))
  text('#pageIndex', '01 / 20')
  text('#itemName', '墨团')
  text('#itemNote', '尖耳、金边和一枚青色水滴。它会拉起同伴的小手。')
  for (const inspect of [true, false])
    for (const pose of [true, false]) {
      toggle('pose', pose)
      toggle('inspect', inspect)
      capture('collection' + Number(inspect) + Number(pose), '#collection')
    }
  // Resolve the original lucide stroke geometry for switchable icon states.
  for (const [id, key] of [
    ['sound', 'mute'],
    ['titleSound', 'mute'],
    ['freeze', 'play'],
    ['scorePlay', 'pause'],
    ['follow', 'pause'],
    ['fs', 'shrink'],
  ]) {
    setIcon(by(id), key)
    const parent = by(id).closest('section[id$="Panel"]')
    if (parent) {
      parent.hidden = false
      if (!by('menu').open) by('menu').showModal()
    }
    if (id === 'titleSound') document.body.classList.add('at-title')
    capture(key + id, '#' + id)
    document.body.classList.remove('at-title')
  }
}
