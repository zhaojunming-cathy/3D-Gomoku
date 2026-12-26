import { occlusion } from './occlusion'
import { ridges } from './terrain'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import data from '../assets/garden.glb'
import {
  V,
  group,
  bake,
  TAU,
  PI,
  orb,
  rod,
  mesh,
  shadows,
  rng,
  contact,
  glow,
  lit,
  texture,
  plume,
} from './art'
import { makeBoard } from './board'
const { cos, sin } = Math
export async function loadProps() {
  const gltf = await new GLTFLoader().parseAsync(data.slice().buffer as ArrayBuffer, '')
  gltf.scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const m = o.material as T.MeshStandardMaterial
    o.material = new T.MeshPhongMaterial({
      color: m.color,
      emissive: m.emissive,
      emissiveIntensity: m.emissiveIntensity,
      shininess: 30,
      specular: 0x151315,
      side: T.DoubleSide,
    })
    o.castShadow = true
    o.receiveShadow = true
  })
  return gltf.scene
}
export function sky(scene: T.Scene) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { time: { value: 0 }, magic: { value: 0 } },
    vertexShader: `
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
   }`,
    fragmentShader: `
   uniform float time,magic;
   varying vec3 ray;
   float hash(vec2 p){return fract(sin(dot(p,vec2(145.12,74.9)))*29863.5);}
   float noise(vec2 p){
    vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
   }
   void main(){
    vec3 d=normalize(ray);
    vec3 sky=mix(vec3(1.,.82,.54),vec3(.085,.54,.82),smoothstep(-.06,.48,d.y));
    vec3 mist=mix(vec3(.41,.74,.81),vec3(1.,.91,.71),smoothstep(-.65,.01,d.y));
    vec2 u=d.xz/(.08+abs(d.y))*2.8+vec2(time*.013,0);
    float a=noise(u)*.54+noise(u*2.03)*.26+noise(u*4.21)*.14+noise(u*8.19)*.06;
    vec3 col=mix(mist,sky,smoothstep(-.07,.08,d.y));
    col=mix(col,vec3(1.,.97,.88),smoothstep(.38,.68,a)*smoothstep(.0,.36,abs(d.y))*.88);
    float s=max(0.,dot(d,normalize(vec3(-.58,.24,-.94))));
    col+=vec3(1.,.66,.25)*(pow(s,22.)*.42+smoothstep(.996,.997,s));
    col=mix(col,col*vec3(.1,.16,.37),magic);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`,
  })
  const dome = mesh(scene, new T.SphereGeometry(170, 32, 22), mat)
  dome.frustumCulled = false
  dome.renderOrder = -50
  return mat.uniforms
}
function tree(
  parent: T.Object3D,
  x: number,
  y: number,
  z: number,
  size: number,
  seed: number,
  pink = false,
) {
  const r = rng(seed),
    g = group(parent, x, y, z)
  const bark = '#53322c'
  const knot = new V(-0.33, 2.31, 0.15),
    crown = new V(0.64, 4.18, -0.56)
  plume(
    g,
    bark,
    [new V(), new V(0.16, 1.24, 0.05), knot, new V(-0.14, 3.14, -0.13), crown, new V(1.03, 5.3, -0.44)],
    [0.72, 0.44, 0.36, 0.32, 0.21, 0.04],
    0.93,
    9,
  )
  for (let j = 0; j < 6; j++)
    plume(
      g,
      bark,
      [
        new V(cos(j) * 1.54, 0.01, sin(j) * 1.54),
        new V(cos(j) * 0.44, 0.27, sin(j) * 0.44),
        new V(0, 1.2, 0),
      ],
      [0.03, 0.29, 0.17],
      0.84,
      7,
    )
  const colors = pink
    ? ['#df566d', '#ff90a1', '#ffadb1', '#ffc6b8', '#ffcfd0']
    : ['#114e49', '#156057', '#2a8271', '#63a65b', '#9dc24c']
  for (let k = 0; k < 9; k++) {
    const a = k * 2.41,
      h = 2.5 + k * 0.39,
      w = 2.91 - k * 0.28
    const end = new V(0.44 + cos(a) * w, h, sin(a) * w)
    const branch = k < 5 ? knot : crown
    const bend = branch.clone().lerp(end, 0.61)
    bend.y -= 0.3
    plume(
      g,
      bark,
      [branch, bend, end, new V(end.x + 0.26, h + 0.55, end.z)],
      [0.194, 0.142, 0.089, 0.013],
      0.94,
      7,
    )
    for (let j = 0; j < 13; j++) {
      const a = j * 2.4,
        b = r() ** 0.65 * 1.67
      const sc = 0.42 + 0.68 * r()
      const pt = end.clone().add(new V(cos(a) * b, 0.59 - b * 0.32 + r() * 0.42, sin(a) * b))
      if (j % 3 === 0) rod(g, bark, end, pt, 0.077, 0.03, 5)
      const q = orb(
        g,
        colors[Math.max(0, Math.floor(4.9 - b * 2.2 - r() * 1.23))],
        pt.x,
        pt.y,
        pt.z,
        sc,
        sc * (pink ? 0.64 : 0.48),
        sc * 0.99,
        2,
      )
      q.rotation.set(r() * 0.54, r() * PI, r() * 0.37)
      if (pink)
        for (let l = 0; l < 3; l++) {
          const ang = r() * TAU
          orb(
            g,
            colors[1 + Math.floor(r() * 4)],
            pt.x + cos(ang) * sc * 0.86,
            pt.y + r() * 0.7 - 0.2,
            pt.z + sin(ang) * sc * 0.85,
            0.22,
            0.17,
            0.24,
            3,
          )
        }
    }
  }
  g.scale.setScalar(size)
  g.rotation.y = seed
  return shadows(bake(g)) as T.Group
}
export function garden(scene: T.Scene, props: T.Group) {
  const r = rng(136)
  const ground = -1.8
  makeBoard(scene, props)
  const island = group(scene)
  const top = mesh(
    island,
    new T.CylinderGeometry(13.15, 13.02, 0.82, 64),
    '#88ad58',
    0,
    ground - 0.41,
    0,
  )
  top.receiveShadow = true
  const stone = ['#557171', '#416368', '#477376', '#65918b', '#90a580']
  const turf = ['#598944', '#7eae4b', '#adbf56', '#81a447', '#649346']
  const cliffs = group(scene),
    garden = group(scene)
  for (let k = 0; k < 56; k++) {
    const a = k * 2.4,
      rad = 10 + r() * 1.91,
      h = 1.7 + r() * 4.2
    const m = orb(
      cliffs,
      stone[k % 5],
      cos(a) * rad,
      ground - h - 0.76,
      sin(a) * rad,
      2 + r() * 1.2,
      h * 1.27,
      2.65,
      2,
    )
    m.rotation.set(r() * 0.23, r() * 6, r() * 0.18)
  }
  for (let j = 0; j < 3; j++)
    mesh(
      cliffs,
      new T.CylinderGeometry(12 - j * 2.8, 8.6 - j * 3, 3.3, 13),
      stone[j],
      0,
      ground - 2.19 - j * 3,
      0,
    )
  for (let j = 0; j < 188; j++) {
    const a = j * 2.4,
      w = r() * 1.3 + 0.63,
      d = 11.5 + r() * 1.7,
      h = r() * 0.55 + 0.37
    const m = orb(garden, turf[j % 5], cos(a) * d, ground - 0.27, sin(a) * d, w, h, w * 0.93, 2)
    m.rotation.y = a
  }
  for (let j = 0; j < 184; j++) {
    const a = TAU * r(),
      d = 9.41 + r() * 3.87,
      x = cos(a) * d,
      z = sin(a) * d
    if (Math.max(Math.abs(x), Math.abs(z)) < 8.85 || Math.hypot(x - 3.8, z + 10) < 2.48) continue
    const sc = 0.15 + 0.56 * r()
    orb(garden, stone[j % 5], x, ground + 0.01, z, sc, sc * 0.64, sc * 0.9, 2).rotation.y = a * 2
  }
  shadows(bake(garden))
  bake(cliffs)
  const grass = group(scene)
  const petals = ['#ffe1cf', '#ff8695', '#fff5b1', '#ffc646']
  for (let j = 0; j < 536; j++) {
    const a = r() * TAU,
      d = 8.72 + r() * 4.28,
      x = cos(a) * d,
      z = sin(a) * d
    if (Math.max(Math.abs(x), Math.abs(z)) < 8.32 || Math.hypot(x - 3.8, z + 10) < 1.7) continue
    const y = ground + (d > 11 ? 0.27 : 0)
    const size = 0.21 + r() * 0.41
    for (let h = 0; h < 3; h++) {
      const dir = (h * TAU) / 3 + a
      rod(
        grass,
        turf[Math.floor(r() * 5)],
        new V(x, y - 0.1, z),
        new V(x + cos(dir) * size * 0.56, y + size * (r() * 0.56 + 0.54), z + sin(dir) * size * 0.56),
        0.096,
        0,
        4,
      )
    }
    if (j % 3 === 0) {
      const px = x + r() * 0.14,
        py = y + size * 1.12
      rod(grass, '#539642', new V(x, y, z), new V(px, py, z), 0.027, 0.017, 4)
      for (let k = 0; k < 5; k++)
        orb(
          grass,
          petals[j % 4],
          px + 0.113 * cos((k * TAU) / 5),
          py,
          z + 0.113 * sin((k * TAU) / 5),
          0.112,
          0.067,
          0.1,
          3,
        )
      orb(grass, '#ffac1c', px, py + 0.04, z, 0.083, 0.079, 0.083, 3)
    }
  }
  bake(grass)
  const trees = [
    tree(scene, -12.06, ground, -6.2, 1.26, 17, true),
    tree(scene, 12.42, ground, 2, 0.89, 277),
    tree(scene, -6.9, ground, 11.54, 0.68, 143),
  ]
  const lights: T.Group[] = []
  for (const [x, z, scale] of [
    [-9.67, -2.06, 1.12],
    [9.73, 5.81, 0.94],
    [-9.1, 6.33, 0.72],
    [8.57, -8.47, 1.27],
    [-3.23, -10.43, 0.91],
  ]) {
    const lamp = props.getObjectByName('Lantern')!.clone() as T.Group
    scene.add(lamp)
    lamp.position.set(x, ground, z)
    lamp.scale.setScalar(scale)
    lights.push(lamp)
    glow(lamp, '#ff9b43', 2.49, 0, 1.68, 0, 0.94)
    contact(scene, x, ground + 0.03, z, 2.3)
  }
  const landscape = ridges(scene, props)
  const clouds: T.Sprite[] = []
  const puff = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 63)
    g.addColorStop(0, 'white')
    g.addColorStop(0.43, '#fffcf6e0')
    g.addColorStop(0.81, '#fff8eb53')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const cloudMat = new T.SpriteMaterial({
    map: puff,
    color: '#fff8ef',
    depthWrite: false,
    transparent: true,
    opacity: 0.69,
  })
  for (let i = 0; i < 242; i++) {
    const a = i * 2.4,
      d = 18 + r() * 44
    const spr = new T.Sprite(cloudMat)
    spr.position.set(d * cos(a), -8 - r() * 6 + 3 * sin(a * 5), d * sin(a))
    spr.scale.set(13 + r() * 12, 5 + r() * 8, 1)
    spr.userData.y = spr.position.y
    scene.add(spr)
    clouds.push(spr)
  }
  // One instanced shower of physically rotating blossom petals.
  const petal = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 4),
    new T.MeshPhongMaterial({ color: '#ffa5b4', emissive: '#6a1e2b', side: T.DoubleSide }),
    124,
  )
  petal.frustumCulled = false
  scene.add(petal)
  const tmp = new T.Object3D()
  const seeds = Array.from({ length: petal.count }, () => [r() * 32 - 16, r() * 20, r() * 30 - 15, r()])
  const lanterns = group(scene),
    lanternMeshes = group(lanterns)
  for (let j = 0; j < 30; j++) {
    const a = r() * TAU,
      d = 34 + r() * 21
    const l = group(lanternMeshes, d * cos(a), r() * 17 - 5, d * sin(a))
    mesh(l, new T.CylinderGeometry(0.34, 0.23, 0.84, 6), lit('#ffba55'))
    mesh(l, new T.CylinderGeometry(0.245, 0.255, 0.095, 6), '#7e3630', 0, -0.413, 0)
    glow(lanterns, '#ffb251', 2.39, l.position.x, l.position.y, l.position.z)
  }
  bake(lanternMeshes, false)
  const occ = [
    ...trees.map((o) => occlusion(o, new V(0.23, 4.47, 0), 3.88 * o.scale.x)),
    ...lights.map((o) => occlusion(o, new V(0, 1.67, 0), 0.92 * o.scale.x)),
  ]
  return (t: number, cam: T.Vector3, magic: number) => {
    landscape(t)
    for (const check of occ) check(cam)
    for (let i = 0; i < seeds.length; i++) {
      const [x, y, z, sc] = seeds[i],
        wind = t * (0.55 + sc * 0.59)
      tmp.position.set(
        ((x + wind * 0.89 + 16) % 32) - 16 + cos(wind + sc) * 0.63,
        16 - ((y + wind) % 20),
        z + sin(i + t * 0.67) * 1.2,
      )
      tmp.rotation.set(wind * 2, i + t * 0.65, sin(i + wind))
      const w =
        (Math.abs(tmp.position.x) < 8 && Math.abs(tmp.position.z) < 8 ? 0.53 : 1) * (0.048 + 0.09 * sc)
      tmp.scale.set(w, w * 0.17, w * 1.5)
      tmp.updateMatrix()
      petal.setMatrixAt(i, tmp.matrix)
    }
    petal.instanceMatrix.needsUpdate = true
    lanterns.position.y = 0.84 * sin(0.47 * t) + magic * 3.3
    cloudMat.color.setRGB(1 - magic * 0.76, 0.96 - magic * 0.65, 0.88 - magic * 0.33)
    clouds.forEach((c, i) => {
      c.position.y = c.userData.y + 0.55 * sin(i + t * 0.34)
    })
  }
}
