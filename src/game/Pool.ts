import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from 'three'

/** Columns of water across the tank and along it. */
const NX = 20, NZ = 34, N = NX * NZ
/** How strongly it levels itself (quicker than real water, as the truck is tiny), how much it feels the truck, and how soon it is still. */
const PULL = 26, FEEL = 1.25, DRAG = 1.1, STEP = 1 / 90
/** The steepest it can stand before it slumps. */
const STEEP = 0.5
/** How deep a full tank is, and how high the water can get up the walls (m). */
export const DEEP = 0.5, BRIM = 0.74

const turn = new Quaternion(), push = new Vector3()
/** How much runs from one column to the next just by being higher (m): a little always, and a lot if it's too steep to stand. */
const slump = (fall: number, wide: number) => fall * 0.02 + Math.sign(fall) * Math.max(0, Math.abs(fall) - wide * STEEP) * 0.2

/** Blue where it's deep and clear where it's shallow, with a shine on the slopes (never on flat water, which the sun would turn white all over) and white where it has been thrown about. */
function material(time: { value: number }) {
  const m = new MeshLambertMaterial({ transparent: true, depthWrite: false })
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { time, shallow: { value: new Color(0x63c3ea) }, deep: { value: new Color(0x1763b8) }, sheen: { value: new Color(0x9fdcf7) } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wet; varying vec2 vWet; varying vec2 vAt; varying vec2 vTilt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWet = wet; vAt = position.xz; vTilt = (mat3(modelMatrix) * normal).xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float time; uniform vec3 shallow, deep, sheen; varying vec2 vWet, vAt, vTilt;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u *= u * (3.0 - 2.0 * u); return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x), u.y); }`)
      .replace('#include <color_fragment>', `
      float fine = noise(vAt * 7.0) * 0.65 + noise(vAt * 15.0) * 0.35;
      float froth = smoothstep(0.0, 0.14, vWet.y - 0.25 - fine * 0.7);
      vec3 blue = mix(shallow, deep, 1.0 - exp(-vWet.x * 3.4));
      // Ripples of light, two sets of them drifting through each other.
      vec2 bend = vec2(noise(vAt * 1.7 + time * 0.35), noise(vAt * 1.7 - time * 0.3 + 9.0)) * 1.6 + vTilt * 1.5;
      float ridge = min(abs(noise(vAt * 2.3 + bend + time * 0.25) - 0.5), abs(noise(vAt * 2.7 - bend - time * 0.2 + 5.0) - 0.5));
      blue = mix(blue, sheen, (1.0 - smoothstep(0.0, 0.08, ridge)) * 0.45 * smoothstep(0.02, 0.12, vWet.x));
      float lit = dot(vTilt, vec2(-0.5, -0.86)) + (fine - 0.5) * 0.08;
      blue = mix(mix(blue, sheen, smoothstep(0.06, 0.3, lit) * 0.7), vec3(1.0), smoothstep(0.24, 0.34, lit) * 0.6);
      diffuseColor.rgb = mix(blue, vec3(1.0), froth);
      diffuseColor.a = smoothstep(0.004, 0.03, vWet.x) * mix(1.0 - 0.75 * exp(-vWet.x * 9.0), 1.0, froth);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.3; // so that you can see how much is left at night')
  }
  return m
}

/**
 * The water in the tank, to look at: how it handles is up to Tank. It's a grid of columns, each running into the ones beside it, so it
 * piles up against a wall, runs back, and leaves the floor bare when there isn't much of it. None is ever lost but what the level says.
 */
export class Pool {
  readonly mesh: Mesh<BufferGeometry, MeshLambertMaterial>
  /** How deep each column is (m). */
  readonly depth = new Float32Array(N)
  private froth = new Float32Array(N)
  private across = new Float32Array(N) // how fast it runs in from the column before, in x and in z
  private along = new Float32Array(N)
  private qx = new Float32Array(N) // and how much of it does
  private qz = new Float32Array(N)
  private out = new Float32Array(N)
  private into = new Float32Array(N)
  private ahead = new Float32Array(NX)
  private was?: Vector3
  private felt = { x: 0, z: 0 }
  private time = { value: 0 }
  private dx: number
  private dz: number

  /** `half` its width, and its length. The mesh sits on the floor, in the middle. */
  constructor(half: number, long: number) {
    this.dx = half * 2 / NX; this.dz = long / NZ
    const g = new BufferGeometry(), at = new Float32Array(N * 3), index: number[] = []
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i
      at[k * 3] = (i / (NX - 1) - 0.5) * half * 2; at[k * 3 + 2] = (j / (NZ - 1) - 0.5) * long
      if (i && j) index.push(k - NX - 1, k - 1, k, k - NX - 1, k, k - NX)
    }
    g.setAttribute('position', new BufferAttribute(at, 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage)); g.setAttribute('wet', new BufferAttribute(new Float32Array(N * 2), 2).setUsage(DynamicDrawUsage))
    g.setIndex(index)
    this.mesh = new Mesh(g, material(this.time)); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false
  }
  /** How deep it is on average. */
  get mean() { let sum = 0; for (const d of this.depth) sum += d; return sum / N }

  /** `level` is how full it is (0 to 1), and the rest is how the truck is moving. */
  update(level: number, velocity: Vector3, rotation: Quaternion, dt: number) {
    dt = Math.min(dt, 0.05)
    this.top(level * DEEP, dt)
    if (dt > 0) {
      // What the truck is doing, as the water feels it: smoothed, as a frame can have one of the truck's steps in it or three.
      push.copy(velocity).sub(this.was ?? velocity).divideScalar(dt).clampLength(0, 22).applyQuaternion(turn.copy(rotation).invert())
      this.was = (this.was ?? new Vector3()).copy(velocity)
      const ease = 1 - Math.exp(-dt * 16), speed = Math.min(1, velocity.length() / 10)
      this.felt.x += (push.x - this.felt.x) * ease; this.felt.z += (push.z - this.felt.z) * ease
      // The road is never quite smooth.
      for (let n = 0; n < 3; n++) { const k = Math.floor(Math.random() * N); this.across[k] += (Math.random() - 0.5) * speed * 1.2; this.along[k] += (Math.random() - 0.5) * speed * 1.2 }
      const steps = Math.ceil(dt / STEP)
      for (let n = 0; n < steps; n++) this.flow(dt / steps)
    }
    this.draw()
  }

  /** More water splashes in at the middle, and less goes from everywhere at once. */
  private top(want: number, dt: number) {
    const d = this.depth, mean = this.mean, gap = want - mean
    if (Math.abs(gap) > 0.04 || !dt) { if (Math.abs(gap) > 1e-4) { d.fill(want); this.froth.fill(0); this.across.fill(0); this.along.fill(0) } return }
    if (gap < 0) { const k = want / mean; for (let n = 0; n < N; n++) d[n] *= k }
    else if (gap > 1e-5) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = (NZ / 2 + j) * NX + NX / 2 + i; d[k] += gap * N / 25; this.froth[k] = 1 }
  }

  private flow(dt: number) {
    const { depth: d, across: u, along: w, qx, qz, out, into, dx, dz, froth } = this, slow = Math.exp(-dt * DRAG), fastX = 0.45 * dx / dt, fastZ = 0.45 * dz / dt
    // It never goes all together: some of it is always ahead of the rest.
    const t = this.time.value += dt, one = (n: number, by: number) => 1 + 0.3 * Math.sin(n * by + t * 2.3) + 0.2 * Math.sin(n * by * 2.3 - t * 3.7)
    out.fill(0); into.fill(0)
    for (let i = 0; i < NX; i++) this.ahead[i] = one(i, 0.42)
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0, side = one(j, 0.3); i < NX; i++, k++) {
      if (i) {
        const a = k - 1, fall = d[a] - d[k]
        const v = u[k] = Math.max(-fastX, Math.min(fastX, (u[k] + (PULL * fall / dx - FEEL * this.felt.x * side) * dt) * slow))
        const q = qx[k] = v * (v > 0 ? d[a] : d[k]) * dt / dx + slump(fall, dx)
        if (q > 0) { out[a] += q; into[k] += q } else { out[k] -= q; into[a] -= q }
      }
      if (j) {
        const a = k - NX, fall = d[a] - d[k]
        const v = w[k] = Math.max(-fastZ, Math.min(fastZ, (w[k] + (PULL * fall / dz - FEEL * this.felt.z * this.ahead[i]) * dt) * slow))
        const q = qz[k] = v * (v > 0 ? d[a] : d[k]) * dt / dz + slump(fall, dz)
        if (q > 0) { out[a] += q; into[k] += q } else { out[k] -= q; into[a] -= q }
      }
    }
    // No column gives more than it has, or takes more than it has room for.
    for (let k = 0; k < N; k++) { out[k] = Math.min(1, d[k] / (out[k] || 1)); into[k] = Math.min(1, Math.max(0, BRIM - d[k]) / (into[k] || 1)) }
    const move = (a: number, k: number, q: number) => { q *= q > 0 ? Math.min(out[a], into[k]) : Math.min(out[k], into[a]); d[a] -= q; d[k] += q; return q }
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      // Where it runs into itself, or into a wall, it goes white. The white goes with it.
      const inX = i ? move(k - 1, k, qx[k]) : 0, inZ = j ? move(k - NX, k, qz[k]) : 0
      if (i) this.carry(k - 1, k, inX)
      if (j) this.carry(k - NX, k, inZ)
      const east = i < NX - 1 ? u[k + 1] : 0, south = j < NZ - 1 ? w[k + NX] : 0, crush = ((i ? u[k] : 0) - east) / dx + ((j ? w[k] : 0) - south) / dz
      froth[k] = Math.min(1, froth[k] * (1 - dt * 1.5) + Math.max(0, crush - 1.6) * dt * 1.5 * Math.min(1, d[k] * 8))
    }
  }
  private carry(a: number, k: number, q: number) {
    const f = this.froth, [from, to] = q > 0 ? [a, k] : [k, a], share = Math.min(0.5, Math.abs(q) / (this.depth[to] + 0.01))
    f[to] += (f[from] - f[to]) * share
  }

  private draw() {
    const g = this.mesh.geometry, at = g.attributes.position.array as Float32Array, normal = g.attributes.normal.array as Float32Array, wet = g.attributes.wet.array as Float32Array, d = this.depth
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
      const l = i ? k - 1 : k, r = i < NX - 1 ? k + 1 : k, b = j ? k - NX : k, f = j < NZ - 1 ? k + NX : k
      const x = (d[l] - d[r]) / (this.dx * (i && i < NX - 1 ? 2 : 1)), z = (d[b] - d[f]) / (this.dz * (j && j < NZ - 1 ? 2 : 1)), size = Math.hypot(x, 1, z)
      at[k * 3 + 1] = d[k]
      normal[k * 3] = x / size; normal[k * 3 + 1] = 1 / size; normal[k * 3 + 2] = z / size
      wet[k * 2] = d[k]; wet[k * 2 + 1] = this.froth[k]
    }
    for (const name of ['position', 'normal', 'wet']) g.attributes[name].needsUpdate = true
  }
}
