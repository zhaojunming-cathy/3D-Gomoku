import { visitors } from './visitors'
import { grove, ground, satellite } from './grove'
import { occlusion } from './occlusion'
import { ridges } from './terrain'
import * as T from 'three'
import { fixed, model, part } from './models'
import { V, group, bake, TAU, PI, mesh, rng, contact, glow, haze, texture } from './art'
import { makeBoard } from './board'
const { cos, sin } = Math
export function sky(scene: T.Scene) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      magic: { value: 0 },
      landscape: { value: null as T.Texture | null },
      blend: { value: 0 },
      framing: { value: new T.Vector4(0.5, 0.5, 0.54, 0.36) },
      zenith: { value: new T.Color() },
      nadir: { value: new T.Color() },
    },
    vertexShader: `
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
   }`,
    fragmentShader: `
   uniform float time,magic,blend;
   uniform sampler2D landscape;
   uniform vec3 zenith,nadir;
   uniform vec4 framing;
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
    if (blend>0.) {
      // Project the painted far field onto a plane perpendicular to the
      // camera. This keeps architecture upright at the edges. Limit how far
      // the distant layer can shift so a landmark never repeats on screen.
      vec3 eye=mat3(viewMatrix)*d;
      vec2 plane=eye.xy/max(.01,-eye.z);
      float yaw=atan(-viewMatrix[0][2],viewMatrix[2][2]);
      float pitch=asin(clamp(viewMatrix[1][2],-1.,1.));
      float pan=clamp(framing.x+.19*sin(yaw-.15),framing.w,1.-framing.w);
      float u=pan+plane.x*framing.z;
      float v=clamp(framing.y+(.698-pitch)*.25,.29,.637)+plane.y*framing.z*2.25;
      vec3 vista=texture2D(landscape,vec2(u,clamp(v,.001,.999))).rgb;
      vista=mix(nadir,vista,smoothstep(.0,.115,v));
      vista=mix(vista,zenith,smoothstep(.947,1.005,v));
      vista=mix(vista,mix(zenith,nadir,step(0.,pitch)),smoothstep(1.12,1.54,abs(pitch)));
      col=mix(col,vista,blend);
    }
    col=mix(col,col*vec3(.1,.16,.37),magic);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`,
  })
  const dome = mesh(scene, new T.SphereGeometry(170, 32, 22), mat)
  dome.frustumCulled = false
  // Draw opaque surfaces first so the depth buffer rejects hidden sky fragments.
  dome.renderOrder = 50
  return mat.uniforms
}
export function makePavilion() {
  const pavilion = fixed('garden', 'Pavilion')
  pavilion.name = 'Songfeng'
  const hanging = Array.from({ length: 6 }, (_, i) => {
    const a = ((i + 0.5) * PI) / 3
    const l = fixed('garden', 'RedLantern')
    l.position.set(3.28 * sin(a), 4.86, 3.28 * cos(a))
    l.rotation.y = a
    pavilion.add(l)
    glow(l, '#ff8633', 1.833, 0, -0.605, 0, 0.55)
    return l
  })
  const chime = model('garden', 'Chime')
  chime.position.set(0, 4.56, 2.993)
  pavilion.add(chime)
  const pipes = [0, 1, 2].map((i) => part(chime, 'Pipe' + i))
  return { pavilion, hanging, chime, pipes }
}
export function garden(scene: T.Scene, wood: T.Texture) {
  const r = rng(136)
  makeBoard(scene, wood)
  const { trees, update } = grove(scene)
  const animals = visitors(scene)
  const lights: T.Group[] = []
  for (const [x, z, scale] of [
    [-9.67, -2.06, 1.12],
    [9.93, 2.4, 0.95],
    [8.57, -8.47, 1.27],
    [-3.23, -10.43, 0.91],
  ]) {
    const lamp = fixed('garden', 'Lantern')
    scene.add(lamp)
    lamp.position.set(x, ground, z)
    lamp.scale.setScalar(scale)
    lights.push(lamp)
    glow(lamp, '#ff9b43', 2.49, 0, 1.68, 0, 0.94)
    contact(scene, x, ground + 0.03, z, 2.3)
  }
  const range = group(scene)
  range.name = 'CloudPeaks'
  const landscape = ridges(range)
  const retreat = group(scene, -5.24, -3.38, -19.43)
  const { pavilion, hanging, chime, pipes } = makePavilion()
  retreat.add(pavilion)
  satellite(retreat)
  const billboards = new T.PlaneGeometry(1, 1)
  const puff = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 8, 64, 64, 63)
    g.addColorStop(0, 'white')
    g.addColorStop(0.43, '#fffcf6e0')
    g.addColorStop(0.81, '#fff8eb53')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const cloudMat = new T.MeshBasicMaterial({
    map: puff,
    color: '#fff8ef',
    depthWrite: false,
    transparent: true,
    opacity: 0.69,
  })
  // Billboard each layer to the camera in one call, including the lantern glows.
  const clouds = new T.InstancedMesh(billboards, cloudMat, 138)
  clouds.name = 'CloudSea'
  clouds.renderOrder = -2
  clouds.frustumCulled = false
  clouds.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(clouds)
  const banks = Array.from({ length: clouds.count }, (_, i) => {
    const a = i * 2.4,
      d = 18 + r() * 44
    return [d * cos(a), -8 - r() * 6 + 3 * sin(a * 5), d * sin(a), 15 + r() * 13, 6 + r() * 9]
  })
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
  const halos = new T.InstancedMesh(
    billboards,
    new T.MeshBasicMaterial({
      color: '#ffb251',
      map: haze,
      fog: false,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    30,
  )
  halos.frustumCulled = false
  halos.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const lanternSites: T.Vector3[] = []
  // The distant lamps remain lit when the victory fog moves in. A warm paper
  // gradient reads as light even at the size of a few pixels.
  const paper = new T.MeshBasicMaterial({
    fog: false,
    toneMapped: false,
    map: texture(32, 96, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 96)
      g.addColorStop(0, '#f59253')
      g.addColorStop(0.57, '#ffd484')
      g.addColorStop(0.86, '#fff7ce')
      g.addColorStop(1, '#ffbd50')
      c.fillStyle = g
      c.fillRect(0, 0, 32, 96)
    }),
  })
  const trim = new T.MeshBasicMaterial({ fog: false, color: '#bf6a36' })
  lanterns.add(halos)
  for (let j = 0; j < halos.count; j++) {
    const a = r() * TAU,
      d = 53 + r() * 18
    const l = group(lanternMeshes, d * cos(a), r() * 16 + 1.6, d * sin(a))
    mesh(l, new T.CylinderGeometry(0.316, 0.219, 0.776, 7), paper)
    mesh(l, new T.CylinderGeometry(0.222, 0.24, 0.067, 7), trim, 0, -0.391, 0)
    lanternSites.push(l.position.clone())
  }
  bake(lanternMeshes, false)
  const occ = [
    occlusion(retreat, new V(0, 3.1, 0), 4.08),
    ...trees.map((o) => occlusion(o, new V(0.03, 3.74, 0), 3.076 * o.scale.x)),
    ...lights.map((o) => occlusion(o, new V(0, 1.67, 0), 0.92 * o.scale.x)),
  ]
  let season = 0
  const change = (index: number) => {
    season = index
    range.visible = index === 0
    cloudMat.opacity = [0.69, 0.21, 0.22, 0.32, 0.135][index]
    petal.material.color.setHex([0xffa5b4, 0x9ce17b, 0xff6726, 0xe3faff, 0xac7aff][index])
    petal.material.emissive.setHex([0x6a1e2b, 0x164638, 0xac3612, 0xacccee, 0x7550ac][index])
    lanternMeshes.visible = halos.visible = index === 0 || index === 2 || index === 4
  }
  const draw = (
    t: number,
    camera: T.PerspectiveCamera,
    magic: number,
    since: number,
    warning: number,
    panorama: boolean,
    air?: T.Vector3[],
  ) => {
    const cam = camera.position
    if (range.visible) landscape(t, cam, magic)
    update(t, magic)
    animals(t, cam, magic, since, warning)
    hanging.forEach((l, i) => (l.rotation.z = 0.088 * sin(t * 1.63 + i)))
    chime.rotation.z = 0.093 * sin(1.71 * t)
    pipes.forEach((p, i) => (p.rotation.z = 0.087 * sin(t * 2.4 + i) + 0.17 * magic))

    for (const check of occ) check(cam, air, panorama)
    for (let i = 0; i < seeds.length; i++) {
      const [x, y, z, sc] = seeds[i],
        wind = t * (0.55 + sc * 0.59) * (season === 3 ? 1.44 : 1)
      tmp.position.set(
        ((x + wind * 0.89 + 16) % 32) - 16 + cos(wind + sc) * 0.63,
        16 - ((y + wind) % 20),
        z + sin(i + t * 0.67) * 1.2,
      )
      tmp.rotation.set(wind * 2, i + t * 0.65, sin(i + wind))
      const w =
        (Math.abs(tmp.position.x) < 8 && Math.abs(tmp.position.z) < 8 ? 0.39 : 1) *
        (0.039 + 0.066 * sc) *
        Math.min(1, tmp.position.distanceTo(cam) / 9)
      if (season === 3) tmp.scale.setScalar(w * 0.6)
      else tmp.scale.set(w, w * 0.17, w * (season === 1 ? 2.75 : 1.5))
      tmp.updateMatrix()
      petal.setMatrixAt(i, tmp.matrix)
    }
    petal.instanceMatrix.needsUpdate = true
    lanterns.position.y = 0.84 * sin(0.47 * t) + magic * 3.3
    halos.material.opacity = 0.38 + 0.43 * magic
    cloudMat.color.setRGB(1 - magic * 0.76, 0.96 - magic * 0.65, 0.88 - magic * 0.33)
    tmp.quaternion.copy(camera.quaternion)
    banks.forEach(([x, y, z, w, h], i) => {
      tmp.position.set(x, y + 0.55 * sin(i + t * 0.34), z)
      tmp.scale.set(w, h, 1)
      tmp.updateMatrix()
      clouds.setMatrixAt(i, tmp.matrix)
    })
    clouds.instanceMatrix.needsUpdate = true
    tmp.scale.set(2.29 + magic * 0.52, 2.29 + magic * 0.52, 1)
    lanternSites.forEach((v, i) => {
      tmp.position.copy(v)
      tmp.updateMatrix()
      halos.setMatrixAt(i, tmp.matrix)
    })
    halos.instanceMatrix.needsUpdate = true
  }
  return { draw, change, trees }
}
