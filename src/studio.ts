import { put, attribute, paintLabels } from './language'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { model, part, loadModel, ready } from './models'
import { group, PI, rng, texture, V } from './art'
import { spiritRig } from './spirits'
import { makePavilion } from './garden'
import type { Match } from './game'
const { sin, cos } = Math

type Exhibit = {
  portrait?: { joint: string; y: number; radius: number; yaw: number }
  name: string
  note: string
  make: () => T.Object3D
  alternate?: () => T.Object3D
  alternateNote?: string
  yaw?: number
  pitch?: number
  floating?: boolean
}

function collection(scene: T.Scene): [string, Exhibit[]][] {
  const stone = (side: 1 | 2, cheering = false) => {
    const rig = spiritRig(side, true)
    rig.pebble.removeFromParent()
    if (cheering) {
      rig.mouth.removeFromParent()
      rig.eyes.forEach((o) => o.removeFromParent())
      rig.arms.forEach((arm, i) => {
        const s = i ? 1 : -1
        arm.rotation.set(0, -s * 0.47, s * 1.026)
        arm.position.y += 0.285
      })
      rig.ears.forEach((ear, i) => (ear.rotation.z = (i ? 1 : -1) * 0.263))
    } else {
      rig.joy.removeFromParent()
      rig.laugh.forEach((o) => o.removeFromParent())
      rig.arms.forEach((arm, i) => arm.rotation.set(0, i ? -1.26 : 1.26, i ? -0.32 : 0.32))
    }
    rig.root.traverse((o) => {
      if (o instanceof T.Mesh && o.userData.star !== undefined) o.material.color.set('#f9b850')
    })
    return rig.root
  }
  const thinking = () => {
    const fox = model('cast', 'Afei')
    part(fox, 'FoxHead').rotation.set(0.154, 0.17, 0.24)
    part(fox, 'FoxArmL').rotation.set(-1.993, 0.116, 0.121)
    part(fox, 'FoxBrowR').rotation.z = 0.337
    part(fox, 'FoxEarL').rotation.z = 0.513
    part(fox, 'FoxEarR').rotation.z = -0.169
    return fox
  }
  const plants = () => {
    const g = new T.Group()
    for (const [i, name] of ['Sedge', 'Lily', 'MossStone', 'Fern', 'Sprig'].entries()) {
      const m = model('botany', name)
      m.position.set((i - 2) * 1.086, 0, i === 2 ? 0.49 : 0)
      g.add(m)
    }
    return g
  }
  const jars = () => {
    const g = new T.Group()
    for (const s of [-1, 1]) {
      const name = s < 0 ? 'Indigo' : 'Pearl'
      const jar = model('equipment', name + 'Jar')
      jar.position.x = s * 1.639
      const lid = model('equipment', name + 'Lid')
      lid.position.set(s * 1.328, 0, 2.651)
      g.add(jar, lid)
    }
    return g
  }
  return [
    [
      '棋灵与棋手',
      [
        {
          name: '墨团',
          note: '尖耳、金边和一枚青色水滴。它会拉起同伴的小手。',
          make: () => stone(1),
          alternate: () => stone(1, true),
          alternateNote: '墨团举起双手，听见远方的龙吟。',
        },
        {
          name: '团雪',
          note: '瓷白的身子，耳尖一抹绯红。额间藏着一弯新月。',
          make: () => stone(2),
          alternate: () => stone(2, true),
          alternateNote: '连成五子，团雪开心得眯起了眼。',
        },
        {
          name: '阿绯',
          portrait: { joint: 'FoxHead', y: 0.49, radius: 1.86, yaw: -0.192 },
          note: '执白的狐狸棋手。听见铃声，她已经想好了下一手。',
          make: () => model('cast', 'Afei'),
          yaw: -0.18,
          alternate: thinking,
          alternateNote: '支着下巴想一想，怎么才能破局？',
        },
        {
          name: '听岚',
          portrait: { joint: 'TinglanHead', y: 0.316, radius: 1.584, yaw: -0.162 },
          note: '执黑的听岚盘膝而坐，指间捏着还在打盹的墨团。',
          make: () => model('cast', 'Tinglan'),
          yaw: -0.23,
          alternate: () => model('travel', 'TinglanTravel'),
          alternateNote: '长裙垂到脚面，腰间的棋盒装着她一路带来的棋子。',
        },
      ],
    ],
    [
      '五子守护灵',
      [
        {
          name: '玄澜',
          portrait: { joint: 'XHead', y: 0.491, radius: 1.984, yaw: -0.587 },
          note: '五枚水滴连成一线，玄澜踏着碧浪而来。',
          make: () => model('dragon', 'Xuanlan'),
          yaw: -0.19,
          pitch: 4,
          floating: true,
        },
        {
          name: '曦羽',
          portrait: { joint: 'Crown', y: 0.279, radius: 1.071, yaw: 0.315 },
          note: '双翼铺开，五束曙色尾羽在金光中舒展。',
          make: () => model('phoenix', 'Xiyu'),
          yaw: 0.07,
          pitch: 3,
          floating: true,
        },
      ],
    ],
    [
      '山间来客',
      [
        {
          name: '花栗鼠',
          note: '松子舍不得放下，棋局也舍不得错过。',
          make: () => model('visitors', 'Chipmunk'),
          yaw: -0.087,
        },
        {
          name: '溪畔鹤',
          note: '丹顶鹤收起黑色飞羽，站在云溪边听水。',
          make: () => model('visitors', 'Standing'),
          yaw: 1.18,
        },
        {
          name: '掠云鹤',
          note: '双翅展开，迎风滑翔。远山间还有它的同伴。',
          make: () => model('visitors', 'Flight'),
          yaw: 0.81,
          pitch: 27,
          floating: true,
        },
        {
          name: '青玉蝶',
          note: '青绿的翅面嵌着细细的金边，在盘外的花间翻飞。',
          make: () => model('visitors', 'Butterfly'),
          yaw: -0.33,
          pitch: 13,
          floating: true,
        },
      ],
    ],
    [
      '云庭草木',
      [
        {
          name: '迎客松',
          note: '老根缠石，枝上层层盛着青绿的松针。',
          make: () => model('botany', 'Pine'),
          yaw: 0.22,
          pitch: 16,
        },
        {
          name: '山杏',
          note: '一树深浅不一的五瓣花，风过时花瓣飘落棋盘。',
          make: () => model('botany', 'Apricot'),
          yaw: 0.233,
          pitch: 15,
        },
        { name: '石间花草', note: '萱草、卷叶蕨、苔石与一截杏花枝。', make: plants, pitch: 18 },
      ],
    ],
    [
      '棋具与云屿',
      [
        {
          name: '云纹棋盘',
          note: '十五路、五颗星。四隅包铜，盘沿与云足都刻了卷云。',
          make: () => part(scene, 'GomokuBoard').clone(),
          yaw: 0.51,
          pitch: 29,
        },
        {
          name: '一双棋罐',
          note: '靛蓝与月白，两种釉色。罐中安睡着还未登场的棋灵。',
          make: jars,
          pitch: 24,
        },
        {
          name: '松风亭',
          note: '六面青瓦在檐角翘起，灯笼和风铃悬在檐下。',
          make: () => makePavilion().pavilion,
          yaw: 0.36,
          pitch: 14,
        },
        {
          name: '石灯',
          note: '一盏暖光从石座上亮起。',
          make: () => model('garden', 'Lantern'),
          yaw: 0.4,
        },
        {
          name: '流苏灯',
          note: '朱红灯笼缀着金线，迎风轻摆。',
          make: () => model('garden', 'RedLantern'),
          floating: true,
        },
        {
          name: '玉坠风铃',
          note: '云头下挂着三根铜管，末端垂一枚青玉。',
          make: () => model('garden', 'Chime'),
          floating: true,
        },
        {
          name: '云屿',
          note: '绕到底下，可以看到悬空的石脉和探入云海的树根。',
          make: () => model('island', 'CloudIslet'),
          yaw: 0.34,
          pitch: 18,
          floating: true,
        },
      ],
    ],
  ]
}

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
  const camera = new T.PerspectiveCamera(26, 1, 0.017, 145)
  const orbit = new OrbitControls(camera, pad)
  orbit.enablePan = false
  orbit.enableDamping = true
  orbit.dampingFactor = 0.097
  orbit.autoRotateSpeed = 1.223
  orbit.enabled = false
  const scene = new T.Scene()
  scene.environment = world.environment
  scene.environmentIntensity = 0.482
  const paper = () =>
    texture(1024, 1024, (c) => {
      const g = c.createRadialGradient(566, 416, 19, 566, 416, 732)
      g.addColorStop(0, '#fff8e8')
      g.addColorStop(0.61, '#f7e6ca')
      g.addColorStop(1, '#e6d1ab')
      c.fillStyle = g
      c.fillRect(0, 0, 1024, 1024)
      const rngPaper = rng(3285)
      const pixels = c.getImageData(0, 0, 1024, 1024)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const grain = (rngPaper() - 0.5) * 7
        for (let j = 0; j < 3; j++) pixels.data[i + j] += grain
      }
      c.putImageData(pixels, 0, 0)
    })
  const sun = new T.DirectionalLight(0xffe9c6, 1.886)
  sun.position.set(-4.27, 7.76, 4.14)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 0.1, far: 26 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.006
  sun.shadow.bias = -0.00023
  sun.shadow.radius = 3
  const back = new T.DirectionalLight(0xffd4a6, 1.137)
  back.position.set(2.81, 4.09, -5.296)
  const fill = new T.HemisphereLight(0xfff8f1, 0xf5c69d, 1.145)
  const shadow = new T.Mesh(
    new T.PlaneGeometry(47, 47),
    new T.ShadowMaterial({ color: 0x712e17, opacity: 0.19 }),
  )
  shadow.rotation.x = -PI * 0.5
  shadow.receiveShadow = true
  scene.add(sun, back, fill, shadow)
  const g = group(scene)
  const entries: Exhibit[] = [],
    menu: HTMLButtonElement[] = []
  const cache = new Map<number, T.Object3D>()
  const joints = new Map<string, T.Object3D>()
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
    const size = new T.Box3().setFromObject(g, true).getSize(new V())
    const aim = inspecting ? exhibit.portrait : undefined
    const yaw = aim?.yaw ?? exhibit.yaw ?? 0.194,
      pitch = ((exhibit.pitch ?? 8) * PI) / 180
    // Fit the actual silhouette at the requested angle. The diagonal bounding box
    // of a bird, tilted board or flying island includes a lot of empty air.
    const eye = new V().setFromSphericalCoords(1, PI * 0.5 - pitch, yaw)
    const inverseView = new T.Matrix4().lookAt(eye, new V(), camera.up).transpose()
    const projected = new V(),
      localToView = new T.Matrix4()
    const lens = innerHeight / (0.844 * Math.tan((camera.fov * PI) / 360))
    let d = 3.8
    g.updateMatrixWorld(true)
    const center = new V()
    if (aim) {
      const joint = (posed && index === 3 ? 'Travel' : '') + aim.joint
      joints.get(joint)!.localToWorld(center.set(0, aim.y, 0))
      const r = aim.radius * g.scale.x
      d = r * (0.55 + lens / Math.min(area.width, area.height))
    } else
      g.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return
        localToView.multiplyMatrices(inverseView, o.matrixWorld)
        const positions = o.geometry.attributes.position
        for (let i = 0; i < positions.count; i++) {
          const v = projected.fromBufferAttribute(positions, i).applyMatrix4(localToView)
          d = Math.max(d, v.z + lens * Math.max(Math.abs(v.x) / area.width, Math.abs(v.y) / area.height))
        }
      })
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      (innerWidth - area.width) * 0.5 - area.left,
      (innerHeight - area.height) * 0.5 - area.top,
      innerWidth,
      innerHeight,
    )
    camera.position.setFromSphericalCoords(d, PI * 0.5 - pitch, yaw).add(center)
    orbit.target.copy(center)
    if (!aim) defaultDistance = d
    orbit.maxDistance = d * (aim ? 5 : 2.3)
    orbit.minDistance = d * (aim ? 0.34 : 0.213)
    inspectButton.setAttribute('aria-pressed', String(!!aim))
    put(inspectButton, aim ? '全身' : '特写')
    orbit.update(0)
    shadeLabels()
    shadow.position.y = -size.y * 0.5 - 0.003
    shadow.visible = !exhibit.floating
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
    if (!cache.has(slot)) {
      const obj = posed ? exhibit.alternate!() : exhibit.make()
      const extras: T.Object3D[] = []
      obj.traverse((o) => {
        if (
          o instanceof T.Sprite ||
          (o instanceof T.Mesh && o.material.transparent && !o.material.depthWrite)
        )
          extras.push(o)
      })
      extras.forEach((o) => o.removeFromParent())
      const bounds = new T.Box3().setFromObject(obj, true)
      obj.position.sub(bounds.getCenter(new V()))
      cache.set(slot, obj)
    }
    const obj = cache.get(slot)!
    g.clear()
    g.scale.setScalar(1)
    g.add(obj)
    joints.clear()
    obj.traverse((o) => {
      if (o.name) joints.set(o.name, o)
    })
    const size = new T.Box3().setFromObject(g, true).getSize(new V())
    g.scale.setScalar(4.69 / Math.max(...size.toArray()))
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
    if (!game.reduced) {
      const pose = (name: string, angle: number, axis: 'x' | 'y' | 'z' = 'z') => {
        const node = joints.get(name)
        if (node) node.rotation[axis] = angle
      }
      pose('TailTip', 0.052 * sin(elapsed * 2.25))
      pose('Bell', 0.068 * sin(elapsed * 2.311))
      pose('HairLockR', 0.038 * cos(elapsed * 1.962))
      pose('HairLockL', 0.046 * sin(elapsed * 1.97))
      pose('NutHead', 0.049 * sin(elapsed * 2.12))
      pose('TravelHairLockL', 0.035 * cos(elapsed * 1.972))
      pose('TravelHairLockR', 0.038 * sin(elapsed * 1.976))
      for (const prefix of ['', 'Travel']) {
        pose(prefix + 'PinTassel0', 0.093 * sin(elapsed * 2.43))
        pose(prefix + 'PinTassel1', 0.087 * sin(elapsed * 2.43 - 0.71))
        pose(prefix + 'JadeDropL', 0.064 * sin(elapsed * 2.32))
        pose(prefix + 'JadeDropR', 0.071 * sin(elapsed * 2.32 + 0.514))
      }
      // Small idle poses leave the silhouette readable while the camera orbits.
      pose('DragonJaw', 0.089 + 0.096 * sin(elapsed * 1.667), 'x')
      pose('TailFlame', 0.107 * sin(elapsed * 2.22))
      pose('StandingNeck', 0.225 * sin(elapsed * 1.32), 'y')
      pose('StripeTail', 0.049 * sin(elapsed * 2.773))
      for (const [i, side] of ['L', 'R'].entries()) {
        const sign = i ? 1 : -1
        pose('Whisker' + side, sign * 0.097 * sin(elapsed * 2.42 + i))
        pose('Shoulder' + side, sign * 0.061 * sin(elapsed * 1.82))
        pose('Wrist' + side, sign * 0.088 * sin(elapsed * 1.82 - 0.85))
        pose('FlightWing' + side, sign * 0.182 * sin(elapsed * 2.19))
        pose('ButterflyWing' + side, sign * (0.249 + 0.456 * sin(elapsed * 5.63)), 'y')
      }
      for (let i = 0; i < 5; i++) pose('Train' + i, 0.04 * sin(elapsed * 1.876 + i * 0.75))
      if (index < 2) {
        const breath = sin(elapsed * 2.37)
        for (const s of ['L', 'R']) {
          const ear = joints.get('Ear' + s)!
          ear.rotation.x = 0.072 * breath
          if (posed)
            joints.get('Arm' + s)!.rotation.z = (s === 'L' ? -1 : 1) * (1.026 + 0.153 * sin(elapsed * 5))
        }
      }
      if (index === 2) {
        const blink = 1 - 0.93 * Math.max(0, cos(elapsed * 1.957)) ** 120
        for (const s of ['L', 'R']) joints.get('FoxEye' + s)!.scale.y = blink
      }
      if (index === 3) {
        const prefix = posed ? 'Travel' : ''
        const blink = 1 - 0.919 * Math.max(0, cos(elapsed * 1.739)) ** 120
        for (const s of ['L', 'R']) joints.get(prefix + 'TinglanEye' + s)!.scale.y = blink
      }
      for (let i = 0; i < 3; i++) pose('Pipe' + i, 0.056 * sin(elapsed * 1.975 + i))
    }
    renderer.render(scene, camera)
    return true
  }
}
