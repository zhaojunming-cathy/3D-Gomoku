import { put, attribute, original } from './language'
import type { Match } from './game'
import { sideName } from './journey'
import { describe } from './notation'
import { $, by, button, checkbox, preview, setIcon } from './ui'

export class Review {
  private timer = 0
  private n = 0
  private game?: Match
  private moves: number[] = []
  private example = false
  private slider = checkbox('through')
  constructor() {
    by('actual').onclick = () => this.select(false)
    by('example').onclick = () => this.select(true)
    by('earlier').onclick = () => this.step(-1)
    by('later').onclick = () => this.step(1)
    by('follow').onclick = () => this.toggle()
    this.slider.oninput = () => {
      this.stop()
      this.seek(+this.slider.value)
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop()
    })
    addEventListener('keydown', (e) => {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        !$('dialog[open][data-panel=review]') ||
        e.target === this.slider
      )
        return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        this.step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    })
  }
  open(g: Match) {
    this.game = g
    by('versions').hidden = !g.puzzle
    put(
      by('replayName'),
      g.puzzle?.title ??
        (g.mode === 'friend'
          ? '好友联机'
          : g.mode === 'pair'
            ? '同屏双人'
            : g.demo
              ? '灵兽降临'
              : g.master
                ? '顶级 AI 高手'
                : '与' + g.keeper.name + '对弈'),
    )
    this.select(!!g.puzzle && !g.solved)
  }
  private select(example: boolean) {
    const g = this.game!
    this.stop()
    this.example = example
    this.moves = example ? [...g.puzzle!.start, ...g.puzzle!.line] : g.moves.slice()
    this.slider.max = String(this.moves.length - g.base)
    by('example').setAttribute('aria-pressed', String(example))
    by('actual').setAttribute('aria-pressed', String(!example))
    // Show the first move of a solution immediately. A played game opens
    // on the decisive move and can be scrubbed all the way to its start.
    this.seek(example ? 1 : +this.slider.max)
  }
  private step(delta: number) {
    this.stop()
    this.seek(this.n + delta)
  }
  private seek(n: number) {
    const g = this.game!,
      max = +this.slider.max
    const ply = (this.n = Math.min(max, Math.max(0, n)))
    this.slider.value = String(ply)
    const reached = this.moves.slice(0, g.base + ply)
    const info = describe(this.moves, ply, g.base, g.puzzle)
    preview('reviewBoard', reached, { from: g.base, points: info.points, line: info.won })
    put(by('playCount'), ply + ' / ' + max)
    const lastSide = reached.length % 2 === 1 ? 1 : 2
    put(by('stoneName'), ply === 0 ? '开局' : sideName(lastSide) + '棋 · 第 ' + ply + ' 手')
    by('stoneName').className = ply === 0 ? '' : lastSide === 1 ? 'dark' : 'pale'
    put(by('commentary'), info.text)
    button('earlier').disabled = ply === 0
    button('later').disabled = ply === max
    if (ply === max) this.stop()
    if (ply > 0 && this.timer) g.audio.pluck(lastSide === 1 ? 329.63 : 493.88, 0, 0.04)
    this.label()
  }
  private label() {
    const b = by('follow')
    attribute(
      b,
      'title',
      this.timer ? '暂停播放' : this.n === +this.slider.max ? '从头播放' : '自动播放',
    )
    setIcon(b, this.timer ? 'pause' : 'play')
    put(b.lastElementChild!, original(b, 'title'))
  }
  stop() {
    if (!this.timer) return
    clearInterval(this.timer)
    this.timer = 0
    this.label()
  }
  private toggle() {
    if (this.timer) {
      this.stop()
      return
    }
    if (this.n === +this.slider.max) this.seek(0)
    this.timer = window.setInterval(() => this.seek(this.n + 1), this.example ? 1560 : 920)
    this.label()
  }
}
