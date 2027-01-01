import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three'

type At = { x: number; y: number; z: number }

/** How fast the water goes (m/s), and how fast it falls. Real water is quicker, but then you wouldn't see the jet bend. */
const SPEED = 19, FALL = 21
/** Seconds between one bit of water and the next, and room for all those in the air at once. */
const EVERY = 1 / 60, BITS = 80, DROPS = 150, PATCHES = 36

/** A bit of water on its way to `to`: how long it is in the air, and how fast it sets off. */
export function thrown(from: At, to: At) {
  const time = 0.16 + Math.hypot(to.x - from.x, to.z - from.z) / SPEED
  return { time, x: (to.x - from.x) / time, y: (to.y - from.y) / time + FALL * time / 2, z: (to.z - from.z) / time }
}

interface Flying extends At { vx: number; vy: number; vz: number; age: number; time: number }
interface Bit extends Flying { born: number; first: boolean }
const fly = (o: Flying, dt: number) => { o.age += dt; o.x += o.vx * dt; o.y += o.vy * dt - FALL * dt * dt / 2; o.z += o.vz * dt; o.vy -= FALL * dt }
const any = (much: number) => (Math.random() - 0.5) * 2 * much

const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), dir = new Vector3(), UP = new Vector3(0, 1, 0), FLAT = new Quaternion()

/** The ribbon always faces the camera. The pattern is fixed to the water, so it travels with it, and it comes apart towards the end. */
const water = () => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide,
  uniforms: { deep: { value: new Color(0x58b4ea) }, pale: { value: new Color(0xbfe6ff) }, white: { value: new Color(0xffffff) } },
  vertexShader: `
    attribute vec3 along; attribute vec4 flow; varying vec3 f;
    void main() {
      f = flow.xyz;
      vec4 at = modelMatrix * vec4(position, 1.0);
      at.xyz += normalize(cross(along, cameraPosition - at.xyz)) * flow.x * flow.w;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  fragmentShader: `
    uniform vec3 deep, pale, white; varying vec3 f;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
    float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u *= u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x), u.y); }
    void main() {
      float edge = 1.0 - abs(f.x), old = f.z;
      float broad = noise(vec2(f.x * 1.7 + 9.0, f.y * 1.3)), fine = noise(vec2(f.x * 3.6 + 5.0, f.y * 2.6));
      float solid = smoothstep(0.0, 0.16, edge - broad * old * 0.85) * smoothstep(-0.06, 0.06, fine - (old - 0.5) * 0.75);
      vec3 colour = mix(deep, pale, smoothstep(0.2, 0.75, edge + broad * 0.4 - 0.1));
      colour = mix(colour, white, smoothstep(0.56, 0.7, fine + old * 0.16));
      gl_FragColor = vec4(colour, solid * 0.95);
      #include <colorspace_fragment>
    }`,
})

/**
 * The fire hose. Each bit of water leaves the nozzle and flies its own way, so the jet bends when the truck turns, takes a moment to
 * get there, and falls out of the air when it's turned off.
 */
export class Hose {
  readonly root = new Group()
  /** Where it points, a moment behind where it's told to. */
  readonly aim = { x: 0, y: 0, z: 0 }
  private bits: Bit[] = []
  private drops: Flying[] = []
  private patches: { x: number; z: number; age: number; size: number }[] = []
  private due = 0
  private born = 0
  private on = false
  private points = new Float32Array(BITS * 6)
  private along = new Float32Array(BITS * 6)
  private flow = new Float32Array(BITS * 8)
  private jet: Mesh<BufferGeometry, ShaderMaterial>
  private spray = new InstancedMesh(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: 0xffffff }), DROPS)
  private wet = new InstancedMesh(new CircleGeometry(1, 14).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x0d1722, transparent: true, opacity: 0.24 }), PATCHES)

  constructor() {
    const g = new BufferGeometry(), add = (name: string, a: Float32Array, n: number) => g.setAttribute(name, new BufferAttribute(a, n).setUsage(DynamicDrawUsage))
    add('position', this.points, 3); add('along', this.along, 3); add('flow', this.flow, 4)
    g.setIndex(new BufferAttribute(new Uint16Array(BITS * 6), 1).setUsage(DynamicDrawUsage)); g.setDrawRange(0, 0)
    this.jet = new Mesh(g, water())
    for (let i = 0; i < DROPS; i++) this.spray.setColorAt(i, new Color([0xffffff, 0xbfe6ff, 0x8fd0f7][i % 3]))
    for (const m of [this.wet, this.jet, this.spray]) { m.frustumCulled = false; this.root.add(m) }
    this.jet.renderOrder = 2; this.spray.count = this.wet.count = 0
  }
  /** Whether there is water in the air. */
  get flying() { return this.bits.length > 0 }

  /** `to` is where it should land; `ground` is whether that's on the ground, which gets wet, or on a fire. */
  update(from: At, to: At, on: boolean, ground: boolean, dt: number) {
    const ease = on && this.on ? 1 - Math.exp(-dt * 9) : 1
    for (const k of ['x', 'y', 'z'] as const) this.aim[k] += (to[k] - this.aim[k]) * ease
    for (const b of this.bits) fly(b, dt)
    for (const d of this.drops) fly(d, dt)

    // New water, spread over the whole of the frame so that a slow one leaves no gaps.
    if (!on) this.due = 0
    else for (this.due += dt; this.due >= EVERY; this.due -= EVERY) {
      const v = thrown(from, this.aim), late = this.due - EVERY
      // It wavers, but smoothly: each bit goes much the same way as the one before, or the jet would be in shreds.
      const n = this.born += EVERY * SPEED, waver = Math.sin(n * 0.5) * 0.4 + Math.sin(n * 1.27) * 0.3
      const b: Bit = { x: from.x, y: from.y, z: from.z, vx: v.x + waver * v.z / SPEED, vy: v.y + Math.sin(n * 0.81) * 0.4, vz: v.z - waver * v.x / SPEED, age: 0, time: v.time, born: n, first: !this.on }
      fly(b, late); this.bits.push(b); this.on = true
    }
    this.on = on

    this.bits = this.bits.filter(b => {
      const t = b.age / b.time
      if (t < 1) { if (t > 0.4 && Math.random() < dt * 3.4) this.drop(b, b.vx * 0.85 + any(1.2), b.vy + any(1), b.vz * 0.85 + any(1.2)); return true }
      // It lands: some of it goes up again, and the ground gets wet.
      for (let i = 0; i < 3; i++) this.drop(b, b.vx * 0.12 + any(2.6), 2 + Math.random() * 3.4, b.vz * 0.12 + any(2.6))
      if (ground) this.soak(b.x, b.z)
      return false
    })
    if (this.bits.length > BITS - 1) this.bits.splice(0, this.bits.length - BITS + 1)
    this.drops = this.drops.filter(d => d.y > 0 && d.age < d.time)
    this.patches = this.patches.filter(w => (w.age += dt) < 9)
    this.ribbon(from); this.scatter()
  }
  clear() { this.bits = []; this.drops = []; this.patches = []; this.on = false; this.due = 0; this.ribbon({ x: 0, y: 0, z: 0 }); this.scatter() }

  private drop(at: At, vx: number, vy: number, vz: number) { if (this.drops.length < DROPS) this.drops.push({ x: at.x, y: Math.max(0.1, at.y), z: at.z, vx, vy, vz, age: 0, time: 0.8 }) }
  private soak(x: number, z: number) {
    const near = this.patches.find(w => Math.hypot(w.x - x, w.z - z) < 1)
    if (near) { near.age = Math.min(near.age, 0.5); near.size = Math.min(1.9, near.size + 0.012) }
    else { if (this.patches.length >= PATCHES) this.patches.shift(); this.patches.push({ x, z, age: 0, size: 0.9 + Math.random() * 0.4 }) }
  }

  private ribbon(from: At) {
    // From the nozzle outwards: the newest first.
    const list: (At & { born: number; t: number; first: boolean })[] = this.on ? [{ x: from.x, y: from.y, z: from.z, born: this.born, t: 0, first: false }] : []
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]!; list.push({ x: b.x, y: b.y, z: b.z, born: b.born, t: b.age / b.time, first: b.first }) }
    const g = this.jet.geometry, index = g.index!.array as Uint16Array
    let n = 0
    list.forEach((a, i) => {
      const back = list[Math.max(0, i - 2)]!, on = list[Math.min(list.length - 1, i + 2)]!, wide = 0.17 + a.t ** 1.2 * 0.55
      for (const k of [0, 1]) {
        this.points.set([a.x, a.y, a.z], i * 6 + k * 3); this.along.set([on.x - back.x, on.y - back.y, on.z - back.z], i * 6 + k * 3)
        this.flow.set([k * 2 - 1, a.born, a.t, wide], i * 8 + k * 4)
      }
      if (i + 1 < list.length && !a.first) { const v = i * 2; index.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], n); n += 6 }
    })
    g.setDrawRange(0, n); g.index!.needsUpdate = true
    for (const name of ['position', 'along', 'flow']) g.attributes[name]!.needsUpdate = true
  }
  private scatter() {
    this.spray.count = this.drops.length; this.wet.count = this.patches.length
    this.drops.forEach((d, i) => {
      // Longer the faster it goes, and smaller as it goes.
      const fast = dir.set(d.vx, d.vy, d.vz).length(), size = 0.15 * (1 - d.age / d.time * 0.6)
      this.spray.setMatrixAt(i, m4.compose(p.set(d.x, d.y, d.z), q.setFromUnitVectors(UP, dir.divideScalar(fast || 1)), s.set(size, size * (1 + fast * 0.11), size)))
    })
    // Each is a hair below the one before, so where they overlap only the first is drawn and it's all one dark puddle.
    this.patches.forEach((w, i) => { const r = w.size * Math.min(1, 0.5 + w.age * 2, (9 - w.age) / 3.5); this.wet.setMatrixAt(i, m4.compose(p.set(w.x, 0.13 - i * 0.0025, w.z), FLAT, s.set(r, 1, r))) })
    this.spray.instanceMatrix.needsUpdate = this.wet.instanceMatrix.needsUpdate = true
  }
}
