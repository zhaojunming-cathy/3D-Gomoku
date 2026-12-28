import { Advertising } from './platform/advertising'
import { allowsMidgame, supportsAutoHints } from './ad-placements'
import { deviceStore, Gameplay, platform } from './platform'
import { put, attribute, paintLabels } from './language'
import type { FriendStart, Match } from './game'
import { Friends } from './friends'
import { localRival } from './local-rival'
import type { Side } from './rules.ts'
import { Review } from './review'
import { Sound } from './audio'
import { pieces, type MusicMode } from './score-data'
import {
  $,
  by,
  button,
  checkbox,
  face,
  notice,
  ornaments,
  plate,
  preview,
  stars,
  backdrop,
  setIcon,
} from './ui'
import {
  challenge,
  count,
  digits,
  goalText,
  Journey,
  keepers,
  perChapter,
  sideName,
  study,
  teaching,
  today,
  type Round,
} from './journey.ts'

const titles: Record<string, string> = {
  review: '棋局复盘',
  settings: '游戏设置',
  score: '山水乐章',
  pause: '小憩片刻',
  help: '弈境棋谱',
  map: '关卡图卷',
  daily: '每日一局',
  duel: '选择对手',
  friend: '好友联机',
  scene: '山水画境',
  reset: '另开一局',
}
const optionsKey = 'yijing_options'
type Pending = Round | FriendStart | 'intro' | 'rival'
const locations = [
  [8, 23],
  [26, 11],
  [46, 25],
  [69, 12],
  [90, 27],
  [79, 52],
  [56, 48],
  [32, 55],
  [11, 67],
  [29, 88],
  [58, 83],
  [86, 85],
]
const numerals = '一二三四五'
const pair: Round = { mode: 'pair', side: 1, fox: 0 }
function roundName(r: Round | FriendStart) {
  if (r.mode === 'friend') return '好友联机'
  if (r.mode === 'game') return '对弈 · ' + keepers[r.fox].name
  if (r.mode === 'pair') return '同屏双人'
  return typeof r.key === 'string'
    ? '每日一局'
    : '第 ' + digits(r.key! + 1) + ' 关 · ' + study(r.key!).title
}
export class Hall {
  game?: Match
  friends?: Friends
  journal = new Journey(platform.progress)
  playtime = new Gameplay()
  syncGameplay() {
    const g = this.game
    const playing =
      !!g &&
      this.active &&
      !document.hidden &&
      !this.adBusy &&
      !this.dialog.open &&
      by('collection').hidden &&
      !g.endedGame &&
      !g.frozen &&
      (g.mode !== 'friend' || !!this.friends?.available)
    this.playtime.set(playing)
    return playing
  }
  audio = new Sound()
  options = {
    music: true,
    musicMode: 'scene' as MusicMode,
    track: 0,
    volume: 60,
    sfx: true,
    mute: false,
    movie: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    // Start conservatively on low-memory devices; saved preferences win.
    eco: ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4,
    land: -1,
    fox: 0,
    side: 1 as Side,
  }
  dialog = $<HTMLDialogElement>('#menu')
  stack: string[] = []
  pending?: Pending
  selection = 0
  active = false
  private ads = new Advertising()
  get adBusy() {
    return this.ads.busy
  }
  private hints = 0
  private autoHintsOn = false
  private saveHints(count: number) {
    this.hints = count
    if (!count) this.autoHintsOn = false
    try {
      platform.progress?.setItem('autoHints', String(count))
    } catch {}
  }
  private get canGuide() {
    const g = this.game
    return !!g && supportsAutoHints(g) && g.phase === 'ready' && g.marked < 0
  }
  private requestAd(kind: 'midgame' | 'rewarded') {
    return this.ads.request(
      kind,
      this.playtime.seconds,
      (busy) => {
        this.dialog.inert = busy
        by('playArea').inert = busy
        document.body.classList.toggle('awaitingAd', busy)
        this.syncGameplay()
      },
      (muted) => {
        if (this.audio.adMuted === muted) return
        this.audio.adMuted = muted
        this.audio.update()
      },
    )
  }
  private review = new Review()
  private openToday = ''
  private lastSave = ''
  private nextAction?: () => void
  private applyLand?: (index: number) => void
  private resize?: (quality: number) => void
  private launched = false
  private loadFailed = false
  get atTitle() {
    return document.body.classList.contains('at-title')
  }
  get panel() {
    return this.dialog.dataset.panel
  }
  get currentScene() {
    return this.options.land < 0 ? (this.game?.difficulty ?? 0) : this.options.land
  }
  constructor() {
    ornaments()
    const { options: o, audio } = this
    try {
      const stored = JSON.parse(deviceStore()?.getItem(optionsKey) || '{}')
      for (const k of ['music', 'sfx', 'mute', 'movie', 'eco'] as const)
        if (typeof stored[k] === 'boolean') o[k] = stored[k]
      if (Number.isInteger(stored.land) && keepers[stored.land]) o.land = stored.land
      if (Number.isInteger(stored.fox) && keepers[stored.fox]) o.fox = stored.fox
      if (stored.musicMode === 'list' || stored.musicMode === 'single') o.musicMode = stored.musicMode
      if (Number.isInteger(stored.track) && pieces[stored.track]) o.track = stored.track
      if (Number.isInteger(stored.volume) && stored.volume >= 0 && stored.volume <= 100)
        o.volume = stored.volume
      if (stored.side === 2) o.side = 2
      if (stored.eco === undefined && stored.quality === 0) o.eco = true
      if (
        stored.fox === undefined &&
        Number.isInteger(stored.level) &&
        stored.level >= 0 &&
        stored.level <= 2
      )
        o.fox = [0, 2, 3][stored.level]
    } catch {}
    audio.muted = o.mute
    audio.bgm = o.music
    audio.sfx = o.sfx
    audio.music.setVolume(o.volume)
    audio.music.select(o.musicMode, o.track)
    if (platform.advertise) {
      try {
        const count = Number(platform.progress?.getItem('autoHints'))
        if (Number.isInteger(count) && count > 0 && count <= 3) this.hints = count
      } catch {}
    }
    this.paintAudio()
    this.homeLabels()
    platform.onMute?.((muted) => {
      if (audio.platformMuted === muted) return
      audio.platformMuted = muted
      if (audio.ctx) audio.update()
      this.paintAudio()
    })
    this.setupPanels()
    this.setupOptions()
    this.setupScore()
    this.setupDuel()
    this.setupJourney()
    this.setupPlay()
    if (ENABLE_ONLINE && platform.friends) this.friends = new Friends(this)
    else {
      by('friends').hidden = by('duelFriends').hidden = true
      for (const item of document.querySelectorAll<HTMLElement>('[data-friends]')) item.hidden = true
    }
    document.addEventListener('pointerdown', (e) => {
      if (
        this.game?.frozen ||
        (e.target as Element).closest('#sound,#titleSound,#sfx,#music,#scorePanel')
      )
        return
      audio.unlock()
    })
    document.addEventListener('click', (e) => {
      if (
        this.game?.frozen ||
        !(e.target as Element).closest('button') ||
        (e.target as Element).closest('#hint,#undo,#sound,#titleSound,#skip,#scorePanel')
      )
        return
      audio.unlock()
      audio.tone(580, 0.16, 0.05, 0, 880)
      audio.tone(1160, 0.22, 0.028, 0.025, 1318)
    })
    if (location.hash === '#play') this.enter(this.journal.current ?? challenge(0))
    if (location.hash === '#gallery') this.enter('intro')
    if (location.hash === '#intro' || location.hash === '#rival')
      this.enter(location.hash === '#intro' ? 'intro' : 'rival')
    if (location.hash === '#map') this.show('map')
    if (location.hash === '#duel') this.show('duel')
  }
  save() {
    try {
      deviceStore()?.setItem(optionsKey, JSON.stringify(this.options))
    } catch {}
  }
  progress(n: number, text: string) {
    if (this.loadFailed) return
    put(by('step'), text)
    put(by('percent'), n + '%')
    by('fill').style.width = n + '%'
    document.querySelectorAll('.beads i').forEach((el, i) => el.classList.toggle('lit', i <= n / 25))
  }
  failure(message: string) {
    this.loadFailed = true
    this.audio.platformMuted = true
    this.audio.update()
    this.home()
    by('loading').hidden = false
    put(by('step'), message)
    by('percent').hidden = true
    by('retry').hidden = false
    by('retry').onclick = () => location.reload()
    document.body.classList.add('load-error')
  }
  ready(game: Match, resize: (quality: number) => void, applyLand: (id: number) => void) {
    this.game = game
    platform.loading?.(false)
    this.resize = resize
    this.applyLand = applyLand
    game.cinema = this.options.movie
    this.progress(100, '棋灵就位')
    by('loading').hidden = true
    this.friends?.loaded()
    if (this.pending) this.enter(this.pending)
  }
  homeLabels() {
    const j = this.journal
    if (j.current?.mode === 'puzzle' && typeof j.current.key === 'string' && j.current.key !== today())
      j.current = undefined
    plate(
      by('begin'),
      j.current ? '继续棋局' : j.cleared === count ? '重游五境' : j.cleared ? '继续闯关' : '开始闯关',
    )
    const note = by('resumeNote')
    note.hidden = !(j.current || j.cleared)
    put(
      note,
      j.current
        ? roundName(j.current) + (j.writable ? ' · 已保存' : ' · 本页暂存')
        : '已过 ' + j.cleared + ' / ' + count + ' 关  ·  ' + j.earned + ' 星',
    )
    by('daily').classList.toggle('doneToday', !!j.days[today()])
  }
  home() {
    this.active = false
    this.friends?.leave()
    this.close()
    this.pending = undefined
    this.audio.music.visit(0)
    document.body.classList.add('at-title')
    document.body.classList.remove('movie', 'clean', 'finished')
    by('cameraMenu').hidden = by('boarding').hidden = true
    by('entrances').hidden = false
    this.game?.cancelReply()
    if (this.game?.online) this.game.setOnline(false)
    this.homeLabels()
    button('begin').focus({ preventScroll: true })
  }
  enter(round: Pending) {
    this.active = false
    // Only the balance survives a restart, a different board or a restored save.
    // Clear consent before Match.start can synchronously call track().
    this.autoHintsOn = false
    this.close()
    if (!this.game) {
      this.pending = round
      by('entrances').hidden = true
      by('boarding').hidden = false
      put(by('boundFor'), typeof round === 'string' ? '灵兽降临' : roundName(round))
      put(
        by('loadingTip'),
        typeof round !== 'string' && round.mode === 'puzzle'
          ? teaching(study(round.key!))
          : '横、竖或斜向，率先连成五子即胜。',
      )
      return
    }
    this.pending = undefined
    this.active = true
    this.lastSave = ''
    const game = this.game
    by('cameraMenu').hidden = true
    document.body.classList.remove('at-title', 'clean')
    if (typeof round === 'string') game.begin(round)
    else {
      if (typeof round.key === 'number') this.journal.selected = round.key
      game.start(round)
    }
    if (!this.launched) {
      game.rig.preset('home', undefined, 0)
      game.rig.update(0)
      this.launched = true
    }
    this.applyLand?.(this.currentScene)
    this.track()
    this.syncGameplay()
    $('#stage canvas').focus({ preventScroll: true })
  }
  // Save only landed moves. If the player left while the fox was thinking,
  // starting the saved round will request a fresh local reply.
  track() {
    const playing = this.syncGameplay()
    const g = this.game
    if (!g || !this.active || g.demo || g.master || g.mode === 'friend' || g.phase === 'flying') return
    if (g.endedGame) {
      if (!g.settled) {
        g.settled = true
        const before = this.journal.cleared
        this.journal.complete(g.snapshot(), g.winner, g.solved, g.score)
        if (this.journal.cleared > before)
          platform.completed?.(Math.round((100 * this.journal.cleared) / count))
        this.lastSave = ''
      }
      return
    }
    if (playing && this.autoHintsOn && this.hints > 0 && this.canGuide && g.reveal() >= 0) {
      this.saveHints(this.hints - 1)
      return
    }
    const snapshot = g.snapshot()
    const key = JSON.stringify(snapshot)
    if (this.lastSave === key) return
    this.lastSave = key
    this.journal.current = snapshot
    this.journal.store()
  }
  fresh(r: Round) {
    const current = this.journal.current
    if (current?.mode === 'puzzle' && current.key === r.key && !this.active) return this.enter(current)
    if (
      current?.played?.length &&
      !(current.mode === 'game' && current.side === 2 && current.played.length === 1)
    ) {
      this.confirm(
        '将替换「' + roundName(current) + '」的进度，已得星数和战绩会保留。',
        '开始新局',
        () => this.enter(r),
      )
    } else this.enter(r)
  }
  confirm(line: string, label: string, action: () => void) {
    this.nextAction = action
    put(by('confirmLine'), line)
    plate(by('proceed'), label)
    this.show('reset')
  }
  restart() {
    const g = this.game!
    if (g.demo) return this.enter(g.mode === 'intro' ? 'intro' : 'rival')
    const r = g.snapshot()
    this.enter({
      mode: r.mode,
      fox: r.fox,
      side: r.side,
      key: r.key,
      online: g.online,
      master: g.master,
    })
  }
  show(panel: string, remember = true) {
    if (this.panel === 'friend' && panel !== 'friend') this.friends?.cancelSetup()
    if (panel !== 'review') this.review.stop()
    if (this.dialog.open && remember && this.panel && this.panel !== panel) this.stack.push(this.panel)
    if (!this.dialog.open) this.stack = []
    by('cameraMenu').hidden = true
    by('previous').hidden = !this.stack.length
    this.dialog.dataset.panel = panel
    put(by('menuTitle'), titles[panel])
    for (const section of this.dialog.querySelectorAll('section'))
      section.hidden = section.id !== panel + 'Panel'
    if (panel === 'map') {
      if (remember) {
        const key = this.active ? this.game?.puzzle?.key : this.journal.current?.key
        this.selection = typeof key === 'number' ? key : this.journal.next
      }
      this.paintMap()
    }
    if (panel === 'daily') this.paintDaily()
    if (panel === 'duel') this.paintDuel()
    if (panel === 'scene') this.paintLand()
    if (panel === 'score') this.paintScore()
    if (panel === 'pause' && this.game) {
      const friend = this.game.mode === 'friend'
      const offer = !this.hints && this.canGuide && this.ads.ready('rewarded', this.playtime.seconds)
      const toggle = this.hints > 0 && supportsAutoHints(this.game)
      by('autoHints').hidden = !offer
      by('toggleHints').hidden = !toggle
      by('hintOffer').hidden = !offer && !toggle
      if (toggle) plate(by('toggleHints'), this.autoHintsOn ? '关闭自动提示' : '本局开启自动提示')
      if (toggle || offer) {
        const note = toggle
          ? '剩余 ' + this.hints + ' 次，换局后自动关闭'
          : '本局立即启用，也可免费点提示'
        put(by('hintOffer'), note + (this.game.puzzle ? ' · 使用提示最多得两星' : ''))
      }
      for (const id of ['reset', 'choose', 'change']) by(id).hidden = friend
      by('resign').hidden = !friend
      put(
        by('pausedAt'),
        friend
          ? '好友联机 · 你执' + sideName(this.game.human)
          : this.game.master
            ? '顶级 AI 高手'
            : this.game.demo
              ? '灵兽降临'
              : roundName(this.game.snapshot()),
      )
      put(
        by('saveInfo'),
        friend
          ? (this.friends?.pauseNote ?? '')
          : this.game.master
            ? '本局不影响本地存档和战绩。'
            : this.game.demo
              ? ''
              : !this.journal.writable
                ? '浏览器未开启存储，仅在本页保留进度。'
                : '落子后自动保存棋局',
      )
    }
    if (panel === 'settings' && localRival) {
      by('onlineSwitch').hidden = !this.active || !this.game?.master
      checkbox('llm').checked = !!this.game?.online
    }
    if (!this.dialog.open) this.dialog.showModal()
    this.syncGameplay()
    this.dialog.scrollTop = 0
    by('cancel').focus({ preventScroll: true })
  }
  close() {
    if (this.panel === 'friend') this.friends?.cancelSetup()
    this.nextAction = undefined
    this.review.stop()
    if (this.dialog.open) this.dialog.close()
    this.syncGameplay()
    this.stack = []
  }
  back() {
    const previous = this.stack.pop()
    if (previous) this.show(previous, false)
    else this.close()
  }
  private setupPanels() {
    by('cancel').onclick = () => this.close()
    by('previous').onclick = () => this.back()
    this.dialog.oncancel = (e) => {
      e.preventDefault()
      if (!this.adBusy) this.back()
    }
    this.dialog.onclick = (e) => {
      if (e.target !== this.dialog) return
      const r = this.dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        this.close()
    }
    for (const b of document.querySelectorAll<HTMLElement>('.done')) b.onclick = () => this.back()
    for (const [id, name] of Object.entries({
      map: 'map',
      choose: 'map',
      daily: 'daily',
      new: 'duel',
      change: 'duel',
      rivals: 'duel',
      preferences: 'settings',
      settings: 'pause',
      options: 'settings',
      openScore: 'score',
      help: 'help',
      how: 'help',
      scenery: 'scene',
      duelScene: 'scene',
    }))
      by(id).onclick = () => this.show(name)
    by('begin').onclick = () => {
      this.homeLabels()
      if (!this.journal.current && this.journal.cleared === count) this.show('map')
      else this.enter(this.journal.current ?? challenge(this.journal.next))
    }
    by('cancelLoad').onclick = () => this.home()
    by('continue').onclick = () => this.close()
    by('quit').onclick = () => {
      if (this.game?.mode === 'friend' && !this.game.endedGame)
        this.confirm('离开会断开联机，本页的好友棋局将丢失。', '离开对局', () => this.home())
      else this.home()
    }
    by('proceed').onclick = () => this.nextAction?.()
    by('reset').onclick = () => {
      if (this.game!.canUndo)
        this.confirm('当前对局将从头开始，已得星数和战绩会保留。', '重新开局', () => this.restart())
      else this.restart()
    }
  }
  private paintAudio() {
    for (const k of ['sound', 'titleSound']) {
      const el = button(k)
      el.disabled = this.audio.platformMuted
      attribute(el, 'title', this.audio.silent ? '开启声音' : '静音')
      setIcon(el, this.audio.silent ? 'mute' : 'sound')
    }
  }
  private setupOptions() {
    const { audio, options: o } = this
    by('titleSound').onclick = by('sound').onclick = () => {
      o.mute = audio.muted = !audio.muted
      if (!o.mute && !o.music && !o.sfx) {
        o.sfx = audio.sfx = checkbox('sfx').checked = true
      }
      this.paintAudio()
      audio.update()
      this.save()
    }
    for (const k of ['sfx', 'music', 'movie', 'eco'] as const) {
      checkbox(k).checked = o[k]
      checkbox(k).onchange = () => {
        o[k] = checkbox(k).checked
        if (k === 'movie' && this.game) this.game.cinema = o.movie
        if (k === 'eco') this.resize?.(+!o.eco)
        if (k === 'music' || k === 'sfx') {
          if (o[k]) o.mute = audio.muted = false
          if (!o.sfx && !o.music) o.mute = audio.muted = true
          audio.bgm = o.music
          if (k === 'music' && o.music && !o.volume) audio.music.setVolume((o.volume = 60))
          audio.sfx = o.sfx
          this.paintAudio()
          audio.update()
        }
        this.save()
      }
    }
    by('fs').hidden = !platform.fullscreen || !document.fullscreenEnabled
    if (platform.fullscreen) {
      by('fs').onclick = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        } catch {
          notice('此窗口不支持全屏')
        }
      }
      document.onfullscreenchange = () =>
        setIcon(by('fs'), document.fullscreenElement ? 'shrink' : 'expand')
    }
    if (localRival) checkbox('llm').onchange = () => this.game?.setOnline(checkbox('llm').checked)
    const change = (n: number) => {
      o.land = n
      this.save()
      if (this.active) this.applyLand?.(this.currentScene)
      this.back()
    }
    by('auto').onclick = () => change(-1)
    keepers.forEach((k, i) => {
      const b = document.createElement('button')
      b.innerHTML = '<span>' + k.scene + '</span>'
      b.onclick = () => change(i)
      by('landscapes').append(b)
    })
  }
  private setupScore() {
    const { audio, options: o } = this
    const { music } = audio
    const choose = (mode: MusicMode, index = music.index) => {
      o.musicMode = mode
      music.select(mode, index)
      o.track = music.index
      audio.unlock()
      this.save()
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('#musicModes button'))
      button.onclick = () => choose(button.dataset.mode as MusicMode)
    pieces.forEach(({ title }, index) => {
      const card = document.createElement('button')
      card.innerHTML = '<small></small><span></span><i aria-hidden="true"></i>'
      put(card.querySelector('small')!, index ? keepers[index - 1].scene : '主庭')
      put(card.querySelector('span')!, title)
      card.onclick = () => choose(music.mode === 'list' ? 'list' : 'single', index)
      by('tracks').append(card)
    })
    by('scorePlay').onclick = () => {
      if (music.failed && music.sounding === undefined && !music.paused) return choose(music.mode)
      const toggle = checkbox('music')
      toggle.checked = music.paused
      toggle.dispatchEvent(new Event('change'))
    }
    const slider = $<HTMLInputElement>('#musicVolume')
    slider.oninput = () => {
      o.volume = slider.valueAsNumber
      music.setVolume(o.volume)
      audio.update()
      this.paintVolume()
      this.save()
    }
    music.changed = () => {
      if (this.dialog.open && this.panel === 'score') this.paintScore()
    }
  }
  private paintVolume() {
    const slider = $<HTMLInputElement>('#musicVolume')
    slider.value = String(this.audio.music.volume)
    slider.style.setProperty('--fill', slider.value + '%')
    by('volumeValue').textContent = slider.value + '%'
  }
  private paintScore() {
    const music = this.audio.music
    for (const b of document.querySelectorAll<HTMLButtonElement>('#musicModes button'))
      b.setAttribute('aria-pressed', String(b.dataset.mode === music.mode))
    document.querySelectorAll<HTMLButtonElement>('#tracks button').forEach((b, i) => {
      if (i && !b.style.getPropertyValue('--art'))
        b.style.setProperty('--art', backdrop('swatch' + (i - 1)))
      const selected = i === music.index
      b.setAttribute('aria-pressed', String(selected))
      b.setAttribute('aria-busy', String(selected && music.loading))
      b.classList.toggle('playing', music.sounding === i)
    })
    const play = by('scorePlay')
    const stopped = music.paused || (music.failed && music.sounding === undefined)
    attribute(play, 'title', stopped ? '播放音乐' : '暂停音乐')
    setIcon(play, stopped ? 'play' : 'pause')
    by('musicIssue').hidden = !music.failed || music.paused
    this.paintVolume()
  }
  private paintLand() {
    by('auto').setAttribute('aria-pressed', String(this.options.land < 0))
    document.querySelectorAll<HTMLElement>('#landscapes button').forEach((el, i) => {
      el.style.backgroundImage = backdrop('swatch' + i)
      el.setAttribute('aria-pressed', String(this.options.land === i))
    })
  }
  private setupDuel() {
    const o = this.options
    keepers.forEach((k, i) => {
      const b = document.createElement('button')
      b.innerHTML = '<i class="avatar"></i><span>' + k.name + '</span><small>' + k.rank + '</small>'
      attribute(b, 'aria-label', k.name + ' · ' + k.rank)
      b.onclick = () => {
        o.fox = i
        this.paintDuel()
      }
      by('opponents').append(b)
    })
    document.querySelectorAll<HTMLButtonElement>('[data-side]').forEach((b) => {
      b.onclick = () => {
        o.side = Number(b.dataset.side) as Side
        this.paintDuel()
      }
    })
    by('pair').onclick = $('[data-mode="pair"]').onclick = () => this.fresh(pair)
    $('[data-mode="game"]').onclick = () => {
      this.save()
      this.fresh({ mode: 'game', fox: o.fox, side: o.side })
    }
    if (localRival)
      localRival.card.onclick = () => {
        this.save()
        this.enter({ mode: 'game', fox: keepers.length - 1, side: o.side, master: true, online: true })
      }
  }
  private paintDuel() {
    by('duelFriends').hidden = !this.friends || this.active
    const { fox, side, land } = this.options
    const k = keepers[fox],
      stats = this.journal.rivals[fox]
    const index = land < 0 ? fox : land
    document.querySelectorAll<HTMLButtonElement>('#opponents button').forEach((b, i) => {
      face(b.firstElementChild as HTMLElement, i)
      b.setAttribute('aria-pressed', String(i === fox))
    })
    face($('.duelVista .avatar'), fox)
    $('.duelVista').style.backgroundImage = backdrop('scape' + index)
    put(by('rank'), '本地 AI · ' + k.rank)
    put(by('opponentName'), k.name)
    put(by('opponentStyle'), k.style)
    put(by('record'), stats.wins + ' 胜  ·  ' + stats.losses + ' 负  ·  ' + stats.draws + ' 和')
    put($('#duelScene span'), keepers[index].scene)
    document
      .querySelectorAll<HTMLElement>('[data-side]')
      .forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.side) === side)))
    put(
      $('.replaceNote'),
      this.journal.current?.played?.length ? '新对局会替换当前棋谱' : '十五路自由五子棋 · 无禁手',
    )
  }
  private setupJourney() {
    const book = (inc: number) => {
      const chapter = (Math.floor(this.selection / perChapter) + inc + keepers.length) % keepers.length
      this.selection = chapter * perChapter
      this.paintMap()
    }
    by('priorBook').onclick = () => book(-1)
    by('nextBook').onclick = () => book(1)
    keepers.forEach((k, i) => {
      const tab = document.createElement('button')
      attribute(tab, 'aria-label', k.chapter)
      tab.onclick = () => book(i - Math.floor(this.selection / perChapter))
      by('books').append(tab)
    })
    const path = locations
      .map(([x, y], i) => {
        const a = locations[i - 1]
        return i
          ? 'C' +
              (a[0] + x) * 5 +
              ' ' +
              a[1] * 4 +
              ' ' +
              (a[0] + x) * 5 +
              ' ' +
              y * 4 +
              ' ' +
              x * 10 +
              ' ' +
              y * 4
          : 'M' + x * 10 + ' ' + y * 4
      })
      .join(' ')
    $('#route svg').innerHTML = '<path d="' + path + '"/><path d="' + path + '"/>'
    locations.forEach(([x, y], i) => {
      const node = document.createElement('button')
      node.style.left = x + '%'
      node.style.top = y + '%'
      node.onclick = () => {
        const key = Math.floor(this.selection / perChapter) * perChapter + i
        if (key === this.selection) by('playStudy').click()
        else {
          this.selection = key
          this.paintMap()
        }
      }
      by('route').append(node)
    })
    by('playStudy').onclick = () => {
      if (this.active && this.game?.puzzle?.key === this.selection && !this.game.endedGame) this.close()
      else this.fresh(challenge(this.selection))
    }
    by('dailyStart').onclick = () => {
      if (this.openToday !== today()) {
        this.paintDaily()
        return
      }
      if (this.active && this.game?.puzzle?.key === this.openToday && !this.game.endedGame) this.close()
      else this.fresh(challenge(this.openToday))
    }
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.metaKey || e.ctrlKey || !this.dialog.open || this.panel !== 'map') return
      if (e.key === 'ArrowLeft') book(-1)
      else if (e.key === 'ArrowRight') book(1)
    })
  }
  private paintMap() {
    const n = this.selection,
      chapter = Math.floor(n / perChapter),
      offset = chapter * perChapter
    const k = keepers[chapter],
      j = this.journal
    $('.mapSky').style.backgroundImage = backdrop('scape' + chapter)
    put(by('chapterIndex'), '第' + numerals[chapter] + '卷 · ' + k.name)
    put(by('chapterName'), k.chapter)
    const earned = j.stars.slice(offset, offset + perChapter).reduce((a, b) => a + b, 0)
    put(
      by('chapterSeal'),
      '★ ' + earned + ' / ' + perChapter * 3 + '　总进度 ' + j.cleared + ' / ' + count + ' 关',
    )
    by('chapterMark').hidden = !j.stars.slice(offset, offset + perChapter).every(Boolean)
    put(by('chapterMark'), earned === perChapter * 3 ? '满星' : '通关')
    document
      .querySelectorAll<HTMLElement>('#books button')
      .forEach((el, i) => el.setAttribute('aria-current', String(chapter === i)))
    document.querySelectorAll<HTMLElement>('#route button').forEach((node, i) => {
      const index = offset + i,
        s = study(index),
        score = j.stars[index]
      attribute(node, 'aria-label', '第 ' + (index + 1) + ' 关 ' + s.title + ' ' + score + ' 星')
      node.setAttribute('aria-pressed', String(index === n))
      node.dataset.key = String(index)
      node.classList.toggle('won', !!score)
      node.innerHTML = '<b>' + digits(index + 1) + '</b>' + stars(score)
      paintLabels(node)
    })
    const s = study(n)
    preview('mapDiagram', s.start)
    put(by('lessonNumber'), '第 ' + digits(n + 1) + ' 关 · ' + s.kind)
    put(by('lessonName'), s.title)
    put(by('lessonTip'), '执' + sideName(s.side) + ' · ' + goalText(s))
    plate(by('playStudy'), this.journal.current?.key === n ? '继续' : j.stars[n] ? '重温' : '入局')
  }
  private paintDaily() {
    const key = (this.openToday = today())
    const s = study(key),
      j = this.journal
    preview('todayDiagram', s.start)
    put(by('calendar'), key.replaceAll('-', ' . ') + '　·　' + keepers[s.fox].name + '出题')
    put(by('dailyGoal'), s.kind + ' · 执' + sideName(s.side) + ' · ' + goalText(s))
    put(
      by('dailyNote'),
      j.days[key] ? '今日 ' + j.days[key] + ' 星 · 已连续破局 ' + j.streak() + ' 天' : teaching(s),
    )
    plate(by('dailyStart'), j.days[key] ? '再试一次' : j.current?.key === key ? '接着下' : '前去挑战')
  }
  private setupPlay() {
    by('toggleHints').onclick = () => {
      if (
        this.adBusy ||
        !this.dialog.open ||
        this.panel !== 'pause' ||
        !this.hints ||
        !this.game ||
        !supportsAutoHints(this.game)
      )
        return
      this.autoHintsOn = !this.autoHintsOn
      this.close()
      this.track()
    }
    by('autoHints').onclick = async () => {
      if (this.adBusy || !this.dialog.open || !this.canGuide || this.hints || this.panel !== 'pause')
        return
      const rewarded = await this.requestAd('rewarded')
      if (!rewarded) {
        by('autoHints').hidden = true
        put(by('hintOffer'), '暂时没有广告，可继续对弈。')
        return
      }
      this.saveHints(3)
      if (!this.dialog.open || this.panel !== 'pause') return
      this.autoHintsOn = true
      this.close()
      notice('已获得 3 次自动提示')
      this.track()
    }
    by('review').onclick = () => {
      this.review.open(this.game!)
      this.show('review')
    }
    by('chapter').onclick = () => {
      const key = this.game?.puzzle?.key
      this.show(typeof key === 'number' ? 'map' : typeof key === 'string' ? 'daily' : 'pause')
    }
    by('restart').onclick = () => this.restart()
    by('improve').onclick = () => this.restart()
    by('leave').onclick = () => this.home()
    by('resultsList').onclick = () => {
      if (this.game?.mode === 'friend') return this.friends?.respond(false)
      if (typeof this.game?.puzzle?.key === 'string') this.home()
      else this.show(this.game?.puzzle ? 'map' : 'duel')
    }
    by('rematch').onclick = async () => {
      if (this.adBusy) return
      const g = this.game!
      if (g.mode === 'friend') {
        if (this.friends?.invitedAgain) this.friends?.respond(true)
        else if (this.friends?.connected) this.friends?.ask()
        else by('reconnect').click()
        return
      }
      const key = g.puzzle?.key
      if (allowsMidgame(g) && this.ads.ready('midgame', this.playtime.seconds))
        await this.requestAd('midgame')
      if (g.solved && typeof key === 'number') {
        if (key === count - 1) {
          this.options.fox = keepers.length - 1
          this.show('duel')
        } else this.enter(challenge(key + 1))
      } else if (g.solved && typeof key === 'string') this.show('map')
      else if (g.demo) {
        this.homeLabels()
        this.enter(this.journal.current ?? { mode: 'game', fox: 0, side: 1 })
      } else this.restart()
    }
  }
}
