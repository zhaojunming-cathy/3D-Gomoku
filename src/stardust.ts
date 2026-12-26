import * as T from 'three'
import { rng, TAU } from './art'

const capacity = 1280
const honey = new T.Color('#ffdc83')
const pearl = new T.Color('#ffffdb')

// A single point stream. Birth records are written once. Motion runs entirely
// on the GPU against match time, so pausing the tableau freezes every spark.
export class Stardust {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>
  private clock = { value: 0 }
  private height = { value: 1 }
  private pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3)
  private drift = new T.BufferAttribute(new Float32Array(capacity * 4), 4)
  private tone = new T.BufferAttribute(new Float32Array(capacity * 3), 3)
  private phase = new T.BufferAttribute(new Float32Array(capacity * 4), 4)
  private slots = [this.pos, this.drift, this.tone, this.phase]
  private next = 0
  private pending = 0
  private count = 0
  private expiry = -1
  private random = rng(5473)
  private tint = new T.Color()
  density = 1
  constructor(root: T.Group) {
    const geo = new T.BufferGeometry()
    for (const [i, key] of ['position', 'drift', 'tint', 'phase'].entries())
      geo.setAttribute(key, this.slots[i].setUsage(T.DynamicDrawUsage))
    geo.setDrawRange(0, 0)
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { now: this.clock, canvasHeight: this.height },
      vertexShader: `
        attribute vec4 drift, phase;
        attribute vec3 tint;
        uniform float now, canvasHeight;
        varying vec3 hue;
        varying vec4 v;
        void main() {
          float age = now-phase.x;
          float t = age/phase.y;
          if(t<0. || t>=1.) {
            gl_Position=vec4(2.,2.,2.,1.);
            gl_PointSize=1.;
            return;
          }
          float seed=phase.w;
          float s=fract(seed*23.3);
          float a=seed*6.283 + age*(s-.5)*7.8;
          vec3 p=position + drift.xyz * (age*(1.-.25*t));
          p.y-=drift.w*age*age;
          p.xz+=vec2(cos(a),sin(a))*(.04+.18*s)*sin(t*3.14159);
          vec4 view = modelViewMatrix*vec4(p,1.);
          float px = canvasHeight*projectionMatrix[1][1]*.5/max(.2,-view.z);
          float fade=smoothstep(0.,.06,t)*(1.-smoothstep(.24,1.,t));
          float flit=.68+.32*sin(seed*19.+age*10.);
          gl_PointSize=clamp(px*phase.z*(.8+.4*flit-.5*t),2.,90.);
          gl_Position=projectionMatrix*view;
          v=vec4(cos(a),sin(a),fade*(.78+.22*flit),s);
          hue=tint;
        }`,
      fragmentShader: `
        varying vec3 hue;
        varying vec4 v;
        void main() {
          vec2 r=gl_PointCoord*2.-1.;
          vec2 p=abs(mat2(v.x,-v.y,v.y,v.x)*r);
          float radius=dot(p,p);
          float core;
          if(v.w<.42) {
            // Four tapering glints
            float d=p.x+p.y+9.*p.x*p.y;
            core=1.-smoothstep(.36,.92,d);
          } else if(v.w<.75) {
            // Spinning flecks of gold leaf
            core=1.-smoothstep(.47,.78,p.y+2.1*p.x);
          } else {
            core=1.-smoothstep(.015,.116,radius);
          }
          float halo=pow(max(0.,1.-radius),4.);
          vec3 light=mix(hue,vec3(1.,.98,.87),core*.54);
          float weight = v.z*(core*.79 + halo*.34);
          gl_FragColor=vec4(light,1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*weight,weight*.73);
        }`,
    })
    this.mesh = new T.Points(geo, mat)
    this.mesh.name = 'Stardust'
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 5
    const buffer = new T.Vector2()
    this.mesh.onBeforeRender = (renderer) => {
      this.height.value = renderer.getDrawingBufferSize(buffer).y
    }
    root.add(this.mesh)
  }
  clear() {
    this.expiry = -1
    this.next = this.pending = this.count = 0
    this.mesh.visible = false
    this.mesh.geometry.setDrawRange(0, 0)
  }
  burst(
    p: T.Vector3,
    color: string,
    amount: number,
    force: number,
    time = this.clock.value,
    trail = false,
  ) {
    const r = this.random
    const n = Math.floor(amount * this.density + r())
    this.tint.set(color)
    for (let j = 0; j < n; j++) {
      const k = this.next
      this.next = (k + 1) % capacity
      this.count = Math.min(capacity, this.count + 1)
      this.pending++
      const a = ((j + r()) * TAU) / n
      const speed = force * (0.58 + r() * 2.7)
      const t = time + r() * (trail ? 0.028 : 0.079)
      const lifetime = trail ? 0.37 + r() * 0.42 : 0.48 + r() * 0.63
      const size = (0.124 + 0.193 * r()) * (trail ? 0.76 : 1) * (force > 1 ? 1.36 : 1)
      this.pos.setXYZ(k, p.x, p.y, p.z)
      this.drift.setXYZW(
        k,
        Math.cos(a) * speed,
        force * (1.26 + r() * 2.95),
        Math.sin(a) * speed,
        force * (trail ? 1.24 : 3.17),
      )
      this.phase.setXYZW(k, t, lifetime, size, r() * 9)
      const col = r() < 0.62 ? this.tint : r() < 0.84 ? honey : pearl
      this.tone.setXYZ(k, col.r, col.g, col.b)
      this.expiry = Math.max(this.expiry, t + lifetime)
    }
  }
  update(t: number) {
    this.clock.value = t
    if (this.expiry < t) {
      if (this.count) this.clear()
      return
    }
    if (this.pending) {
      const n = Math.min(this.pending, capacity)
      const from = (this.next - n + capacity) % capacity
      const beforeWrap = Math.min(n, capacity - from)
      for (const attr of this.slots) {
        attr.addUpdateRange(from * attr.itemSize, beforeWrap * attr.itemSize)
        if (n > beforeWrap) attr.addUpdateRange(0, (n - beforeWrap) * attr.itemSize)
        attr.needsUpdate = true
      }
      this.pending = 0
      this.mesh.geometry.setDrawRange(0, this.count)
    }
    this.mesh.visible = this.count > 0
  }
}
