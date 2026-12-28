import { put, attribute, paintLabels } from './language'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ready, loadModel } from './models'
import { exhibition, collection, type Exhibit } from './exhibits'
import type { Match } from './game'
export function makeStudio(
  renderer: T.WebGLRenderer,
  world: T.Scene,
  game: Match,
  stateChanged: () => void,
) {
  const get = (id: string) => document.getElementById(id)!
  const panel = get('collection'),
    pad = get('studioPad'),
    spin = get('spin')
  const picker = get('chooseItem') as HTMLSelectElement
  const { camera, scene, paper, mount, frame, animate } = exhibition(world)
  const orbit = new OrbitControls(camera, pad)
  orbit.enablePan = false
  orbit.enableDamping = true
  orbit.dampingFactor = 0.097
  orbit.autoRotateSpeed = 1.223
  orbit.enabled = false
  const entries: Exhibit[] = [],
    menu: HTMLButtonElement[] = []
  let index = 0,
    elapsed = 0,
    posed = false
  const poseButton = get('pose')
  const inspectButton = get('inspect')
  let inspecting = false,
    defaultDistance = 0
  function shadeLabels() {
    panel.classList.toggle('magnified', inspecting || orbit.getDistance() < defaultDistance * 0.89)
  }
  orbit.addEventListener('change', shadeLabels)
  function setSpin(on: boolean) {
    orbit.autoRotate = on
    spin.setAttribute('aria-pressed', String(on))
    put(spin.lastChild!, on ? '停止' : '环绕')
  }
  function fit() {
    const area = pad.getBoundingClientRect()
    if (!(area.width && area.height)) return
    const exhibit = entries[index]
    const { center, d, aim } = frame(exhibit, index, posed, inspecting, area, innerWidth, innerHeight)
    orbit.target.copy(center)
    if (!aim) defaultDistance = d
    orbit.maxDistance = d * (aim ? 5 : 2.3)
    orbit.minDistance = d * (aim ? 0.34 : 0.213)
    inspectButton.setAttribute('aria-pressed', String(!!aim))
    put(inspectButton, aim ? '全身' : '特写')
    orbit.update(0)
    shadeLabels()
  }
  let request = 0
  function show(i: number, changePose = false) {
    const chosen = (i + entries.length) % entries.length
    const need =
      chosen === 3 && changePose ? 'travel' : chosen === 4 ? 'dragon' : chosen === 5 ? 'phoenix' : null
    const seq = ++request
    if (need && !ready(need)) {
      put(get('itemNote'), '请稍候，正在迎接' + entries[chosen].name + '…')
      void loadModel(need)
        .then(() => {
          if (seq === request && !panel.hidden) show(chosen, changePose)
        })
        .catch(() => {
          if (seq === request) put(get('itemNote'), '未能载入，请再试一次。')
        })
      return
    }
    index = chosen
    const exhibit = entries[index]
    posed = changePose && !!exhibit.alternate
    const slot = index + (posed ? entries.length : 0)
    poseButton.hidden = !exhibit.alternate
    inspectButton.hidden = !exhibit.portrait
    inspecting = false
    poseButton.setAttribute('aria-pressed', String(posed))
    mount(exhibit, slot, posed)
    put(get('pageIndex'), String(index + 1).padStart(2, '0') + ' / ' + entries.length)
    put(get('itemName'), exhibit.name)
    put(get('itemNote'), posed ? exhibit.alternateNote! : exhibit.note)
    picker.selectedIndex = index
    menu.forEach((el, j) => el.setAttribute('aria-current', String(j === index)))
    menu[index].scrollIntoView({ block: 'nearest' })
    fit()
  }
  for (const [heading, items] of collection(world)) {
    const section = document.createElement('h3')
    put(section, heading)
    const buttons = document.createElement('div')
    buttons.className = 'items'
    get('catalogue').append(section, buttons)
    const options = document.createElement('optgroup')
    attribute(options, 'label', heading)
    picker.add(options)
    for (const item of items) {
      const i = entries.push(item) - 1
      const btn = document.createElement('button')
      put(btn, item.name)
      btn.onclick = () => show(i)
      buttons.append(btn)
      menu.push(btn)
      const entry = new Option(item.name, String(i))
      paintLabels(entry)
      options.append(entry)
    }
  }
  const open = () => {
    if (game.playingMovie || document.body.classList.contains('at-title')) return
    get('cameraMenu').hidden = true
    game.hover = -1
    scene.background ??= paper()
    panel.hidden = false
    stateChanged()
    document.body.classList.add('studying')
    orbit.enabled = true
    show(index)
    get('backToGame').focus({ preventScroll: true })
  }
  function close() {
    request++
    orbit.enabled = false
    panel.hidden = true
    stateChanged()
    setSpin(false)
    document.body.classList.remove('studying')
  }
  poseButton.onclick = () => show(index, !posed)
  inspectButton.onclick = () => {
    setSpin(false)
    inspecting = !inspecting
    fit()
  }
  picker.onchange = () => show(picker.selectedIndex)
  get('visit').onclick = open
  get('backToGame').onclick = close
  get('previousItem').onclick = () => show(index - 1)
  get('nextItem').onclick = () => show(index + 1)
  spin.onclick = () => setSpin(!orbit.autoRotate)
  orbit.addEventListener('start', () => setSpin(false))
  get('resetStudio').onclick = () => {
    setSpin(false)
    inspecting = false
    fit()
  }
  addEventListener('resize', () => {
    if (!panel.hidden) fit()
  })
  addEventListener('keydown', (e) => {
    if (document.body.classList.contains('awaitingAd')) return
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || document.querySelector('dialog[open]')) return
    const key = e.key.toLowerCase()
    if (key === 'g') panel.hidden ? open() : close()
    else if (!panel.hidden) {
      if (key === 'escape') close()
      else if (e.target !== picker) {
        if (key === 'arrowright') show(index + 1)
        if (key === 'arrowleft') show(index - 1)
        if (key === 'r') get('resetStudio').click()
      }
    }
  })
  if (location.hash === '#gallery') open()
  addEventListener('hashchange', () => {
    if (location.hash === '#gallery' && panel.hidden) open()
  })
  return (dt: number) => {
    if (panel.hidden) return false
    elapsed += dt
    orbit.update(dt)
    if (!game.reduced) animate(index, posed, elapsed)
    renderer.render(scene, camera)
    return true
  }
}
