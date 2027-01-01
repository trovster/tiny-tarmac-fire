import { BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, ShaderMaterial, SRGBColorSpace, Vector3 } from 'three'
import type { InstancedMesh, Material, Object3D } from 'three'
import { hydrant } from '../cargo'
import { at, COLS, HYDRANTS, PLOTS, ROWS, spotOn, STATION, STREETS, TILE, WOODS } from './County'
import type { Plot, Site } from './County'
import type { Mood } from './Light'
import { Batch, Grid, seeded, shade, snow, snowy } from './Shapes'
import { pool, Things } from './Things'
import { church, clock, countryside, lots, park, square, stall, street } from './Town'
import type { Town } from './Town'
import { closed, forest, GRASS, OUT, river, STONE, WILD, WOOD } from './Wilds'
import type { Kit, Moving } from './Wilds'
import { centre, hydrantAt, open, PROPS } from './World'
import type { Tile, World } from './World'

const PAVING = 0xa39a90, RED = 0xdf3b30, CREAM = 0xf3ead6
const WALLS = [0xf2ead8, 0xf0c9b8, 0xbfd9dc, 0xf3dc9c, 0xd9e2c2, 0xe9b9a4, 0xdcd3e6], ROOFS = [0x8a6d60, 0x6d6670, 0x5d6472, 0x9a5f4c, 0x56657a]
const FACE = [Math.PI / 2, 0, -Math.PI / 2, Math.PI] // the turn that points a model's +z at a plot's road

/** What the weather is doing: `falling` 0 to 1. */
export interface Weather { falling: number; kind: 'none' | 'rain' | 'snow'; festive?: boolean }

/** Everything that isn't a vehicle, a fire or a cat. Colours are neutral: the light sets the mood. */
export class Scenery {
  readonly root = new Group()
  private snowed = snowy()
  private glass = new MeshLambertMaterial({ vertexColors: true })
  private signs: MeshLambertMaterial[] = []
  private moving: Moving[] = []
  private pools: Mesh[] = []
  private things: Things
  private flakes = flakes()
  private festive = new Group()
  private time = 0

  constructor(world: World) {
    const rand = seeded(4711), pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
    const grid = () => new Grid(40), kit: Kit & Town = { ground: grid(), solid: grid(), glass: grid(), rand, pick, closed }
    const { ground, solid } = kit
    this.floor()
    for (let r = -OUT; r < ROWS + OUT; r++) for (let c = -OUT; c < COLS + OUT; c++) {
      const k = at(c, r), t: Tile = [c, r], p = centre(t)
      if (c >= WOODS) forest(kit, t)
      else if (k === 'X') countryside(kit, c, r)
      else if (k === '.') street(kit, t)
      else if (k === 'm' || k === '*') square(kit, t)
      else ground.at(p.x, p.z).quad(shade(PAVING, 0.9), TILE, TILE, 0, 0, 0.01)
    }
    lots(kit)
    park(kit, 70, 40, 15, 15)
    church(kit, 155, 125)
    river(kit, this.root, this.moving)
    for (const [i, name] of (Object.keys(PLOTS) as Site[]).entries()) (PLOTS[name].col >= WOODS ? clearing : garden)(kit, PLOTS[name], i)
    this.station(kit)
    for (const h of HYDRANTS) hydrant(solid.put(hydrantAt(h)))
    for (const p of PROPS) {
      if (p.kind === 'clock') clock(kit, p)
      else if (p.kind === 'stall') stall(kit, p)
      else WILD[p.kind](kit, p, STONE)
    }
    this.streetNames()
    this.lights()
    this.christmas()
    this.things = new Things(world.things)
    this.root.add(...ground.meshes(this.snowed, false), ...solid.meshes(this.snowed), ...kit.glass.meshes(this.glass, false), this.things.root, this.flakes, this.festive)
  }

  /** Grass under the forest: the town paves its own. */
  private floor() {
    const x0 = WOODS * TILE - 5, x1 = (COLS + OUT) * TILE, z0 = -OUT * TILE - 5, z1 = (ROWS + OUT) * TILE
    const m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: GRASS }))
    m.position.set((x0 + x1) / 2, -0.01, (z0 + z1) / 2); m.receiveShadow = true; this.root.add(m)
  }

  /** The fire station: two big red doors, a tower for the hoses and its name on the roof, with nothing on top of it. */
  private station(kit: Town) {
    const p = centre([STATION.col, STATION.row]), b = kit.solid.put(p), g = kit.glass.put(p), brick = 0xb8604a
    b.box(brick, 9.2, 3.6, 7.2, { z: -0.6 }).box(0x6b6d75, 9.4, 0.25, 7.4, { y: 3.6, z: -0.6 })
    for (const s of [-1, 1]) {
      b.box(CREAM, 3.6, 3, 0.1, { x: s * 2.2, z: 3.02 }).box(RED, 3.2, 2.7, 0.18, { x: s * 2.2, z: 3.05 })
      for (const y of [0.9, 1.7]) b.box(shade(RED, 0.7), 3.2, 0.08, 0.22, { x: s * 2.2, y, z: 3.05 })
      g.box(0x9cc3cf, 2.6, 0.45, 0.24, { x: s * 2.2, y: 2.05, z: 3.05 })
      b.box(CREAM, 0.35, 0.5, 7.4, { x: s * 4.6, y: 3.6, z: -0.6 })
    }
    // The apron, painted, out to the kerb.
    kit.ground.at(p.x, p.z).quad(0x8f8a84, 9.2, 2, 0, 4, 0.02).quad(0xffbe3d, 0.2, 2, -4.4, 4, 0.025).quad(0xffbe3d, 0.2, 2, 4.4, 4, 0.025)
    b.box(shade(brick, 0.9), 2.4, 7, 2.4, { x: -3.3, z: -3.4 }).box(CREAM, 2.7, 0.3, 2.7, { x: -3.3, y: 7, z: -3.4 }).taper(0x56657a, 2.6, 1.4, 2.6, 0.1, 0.1, { x: -3.3, y: 7.3, z: -3.4 })
    b.cylinder(0xffbe3d, 0.5, 0.4, { x: 3.4, y: 3.85, z: -3 }, 10).blob(0x3f9bff, 0.35, { x: 3.4, y: 4.35, z: -3 })
    const name = lettering('FIRE STATION', '#fff6e4', 7.6, '#a82d24')
    name.position.set(p.x + 0.4, 3.9, p.z + 1.4); this.signs.push(name.material); this.root.add(name)
  }
  /** Each road's name, painted on the tarmac. */
  private streetNames() {
    for (const s of STREETS) {
      const along = s.row !== undefined, spots: number[] = [], length = s.to - s.from
      for (let i = s.from + 1; i < s.to; i++) {
        const c = along ? i : s.col!, r = along ? s.row! : i
        const straight = along ? !open(c, r - 1) && !open(c, r + 1) : !open(c - 1, r) && !open(c + 1, r)
        if (straight && open(c, r) && (!spots.length || i - spots.at(-1)! >= Math.max(3, Math.min(9, length / 3)))) spots.push(i)
      }
      const text = s.name.toUpperCase()
      for (const i of spots) {
        const m = lettering(text, '#f1e9d6', Math.min(14, text.length * 0.62))
        const x = along ? i : s.col!, z = along ? s.row! : i, lane = at(x, z) === '.' ? 1.9 : 0 // beside the line down the middle, where there is one
        m.position.set(x * TILE + (along ? 0 : lane), 0.04, z * TILE + (along ? lane : 0)); if (!along) m.rotation.y = Math.PI / 2
        this.signs.push(m.material); this.root.add(m)
      }
    }
  }
  /** Pools of light spilling from doors and windows. The lamps' own are Things' job. */
  private lights() {
    const add = (x: number, z: number, size: number, colour: number) => { const m = new Mesh(new PlaneGeometry(size, size).rotateX(-Math.PI / 2), pool(colour)); m.position.set(x, 0.12, z); this.pools.push(m); this.root.add(m) }
    add(STATION.col * TILE, STATION.row * TILE + 7, 18, 0xffb060)
    for (const a of Object.values(PLOTS)) { const p = spotOn(a, 0); add(p.x, p.z, 12, 0xffc27a) }
    add(110, 120, 30, 0xffd9a0)
  }
  /** A tree in the square and coloured bulbs round the roofs. */
  private christmas() {
    const b = new Batch(), bulbs = new Batch(), colours = [0xff4a3a, 0xffd23a, 0x4ad06a, 0x4ab0ff]
    for (let i = 0; i < 4; i++) b.cone(shade(0x2f6b45, 1 + i * 0.07), 2.8 - i * 0.55, 2.6, { x: 116, y: 0.6 + i * 1.5, z: 113 }, 9)
    b.cylinder(0x6d4a33, 0.4, 0.8, { x: 116, z: 113 }, 8)
    bulbs.blob(0xffd23a, 0.55, { x: 116, y: 7.9, z: 113 })
    for (let i = 0; i < 40; i++) { const y = 1 + i / 40 * 5.5, a = i * 2.4, r = 2.7 - i / 40 * 2.1; bulbs.blob(colours[i % 4], 0.22, { x: 116 + Math.cos(a) * r, y, z: 113 + Math.sin(a) * r }, 0) }
    for (const [n, a] of Object.values(PLOTS).entries()) {
      if (a.col >= WOODS) continue
      for (let i = 0; i < 9; i++) { const p = spotOn(a, -2.6 + 2.15, -3 + i * 0.75); bulbs.blob(colours[(i + n) & 3], 0.17, { x: p.x, y: 2.75, z: p.z }, 0) }
    }
    const s = centre([STATION.col, STATION.row])
    for (let i = 0; i < 12; i++) bulbs.blob(colours[i & 3], 0.18, { x: s.x - 4.4 + i * 0.8, y: 3.4, z: s.z + 3.2 }, 0)
    this.festive.add(b.mesh(this.snowed), bulbs.mesh(new MeshBasicMaterial({ vertexColors: true }), false))
  }

  mood(m: Mood, weather: Weather) {
    const glow = m.glow
    this.glass.color.set(glow ? 0x6b5a48 : 0xffffff); this.glass.emissive.set(0xffb04a).multiplyScalar(glow)
    for (const s of this.signs) s.emissive.setScalar(glow * 0.6)
    for (const pool of this.pools) { pool.visible = glow > 0; (pool.material as MeshBasicMaterial).opacity = glow ** 2 * 0.6 }
    this.things.mood(glow)
    snow.value = weather.kind === 'snow' ? 0.85 : 0
    const f = this.flakes.material.uniforms; f.level.value = weather.falling; f.rain.value = weather.kind === 'rain' ? 1 : 0
    this.festive.visible = !!weather.festive
  }
  /** focus: what the camera is looking at. */
  update(dt: number, focus: Vector3, reach: number) {
    this.time += dt
    this.things.update(dt)
    for (const f of this.moving) f(this.time, focus, reach)
    const u = this.flakes.material.uniforms; u.time.value = this.time; u.at.value.copy(focus)
  }
}

/** A house at the back of its garden, facing the road, with a picket fence along the front. */
function garden(kit: Town, a: Plot, n: number) {
  const { solid, ground, glass, rand } = kit, p = centre([a.col, a.row]), b = solid.put(p, FACE[a.face]), g = glass.put(p, FACE[a.face]), floor = ground.put(p, FACE[a.face])
  const wall = WALLS[n % WALLS.length], roof = ROOFS[n % ROOFS.length]
  floor.box(shade(0x87964f, 0.95 + rand() * 0.1), 10, 0.03, 10)
  for (let i = 0; i < 4; i++) floor.box(shade(0x87964f, 1.07), 1.1, 0.035, 6, { x: -3.6 + i * 2.35, z: 2 })
  b.box(wall, 6.4, 2.7, 3, { z: -3.1 }).gable(roof, wall, 6.8, 1.5, 3.5, { y: 2.7, z: -3.1 }).box(shade(wall, 0.7), 0.6, 1.2, 0.6, { x: 2, y: 3.4, z: -3.5 })
  b.box(0x8a5f7a, 0.9, 1.9, 0.1, { z: -1.58 })
  for (const x of [-2, 2]) g.box(0x54707f, 1.1, 1, 0.12, { x, y: 0.9, z: -1.6 })
  // Hedges down the sides, and the fence you can see over, with the gate shut.
  for (const s of [-1, 1]) b.box(shade(0x5f7440, 0.9 + rand() * 0.2), 0.55, 1, 9.4, { x: s * 4.65 })
  for (let x = -4.4; x <= 4.45; x += 0.55) b.box(CREAM, 0.22, 0.85, 0.12, { x, z: 4.65 })
  b.box(CREAM, 9, 0.12, 0.08, { y: 0.55, z: 4.65 })
}
/** A clearing in the woods with a rail along the track, logs and a tent at the back. */
function clearing(kit: Town, a: Plot, n: number) {
  const { solid, ground, rand } = kit, p = centre([a.col, a.row]), b = solid.put(p, FACE[a.face]), floor = ground.put(p, FACE[a.face])
  floor.disc(0x8a7048, 4.4, 0, 0.5, 0.02, 14).disc(0x9c8258, 2.8, 0.3, 1.2, 0.025, 12)
  for (let x = -4.5; x <= 4.5; x += 2.25) b.cylinder(WOOD, 0.18, 1, { x, z: 4.65 }, 6)
  for (const y of [0.45, 0.8]) b.box(0x8a6238, 9.4, 0.12, 0.12, { y, z: 4.65 })
  if (n % 2) b.gable(0xd98f4a, shade(0xd98f4a, 0.75), 3, 1.8, 2.6, { x: -1.8, z: -2.6, ry: 0.4 }).box(0x8a5a30, 3.1, 0.07, 0.18, { x: -1.8, y: 1.76, z: -2.6, ry: 0.4 })
  else for (const [x, y, z] of [[-2.2, 0.35, -3], [-2.2, 0.35, -2.3], [-2.2, 0.95, -2.65]]) b.cylinder(WOOD, 0.35, 3, { x: x - 1.5, y, z, rz: -Math.PI / 2 }, 8).cylinder(0xc79a63, 0.27, 0.05, { x: x + 1.5, y, z, rz: -Math.PI / 2 }, 8)
  for (const [x, z] of [[-4, -4], [4, -3.8], [3.8, 0]]) { const s = 0.8 + rand() * 0.3; b.cylinder(WOOD, 0.25, 1, { x, z }, 6).cone(0x2f6b45, 1.1 * s, 2.4 * s, { x, y: 0.7, z }, 8).cone(0x3f7a3c, 0.7 * s, 1.8 * s, { x, y: 2.1 * s, z }, 8) }
}

/** Lettering lying flat: painted on the road, or on a board if it has a `back`. */
export function lettering(text: string, colour: string, width: number, back?: string) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 120px Barlow, sans-serif'
  ctx.font = font; canvas.width = Math.ceil(ctx.measureText(text).width * 1.04) + 70; canvas.height = 150
  const map = new CanvasTexture(canvas), draw = () => {
    ctx.clearRect(0, 0, canvas.width, 150)
    if (back) { ctx.fillStyle = back; ctx.fillRect(0, 0, canvas.width, 150) }
    ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(text, canvas.width / 2, 80, canvas.width - 40)
    map.needsUpdate = true
  }
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  draw(); void document.fonts.load(font).then(draw) // again once the font has arrived, if it hadn't
  const material = new MeshLambertMaterial({ map, transparent: !back, emissive: 0, emissiveMap: map })
  return new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width).rotateX(-Math.PI / 2), material)
}

/** Falling snow or rain: a box of dots that goes wherever the camera does, and wraps round so that nobody can tell. */
function flakes() {
  const n = 1100, rand = seeded(91), g = new BufferGeometry(), box = 90
  g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => rand() * box), 3))
  g.setAttribute('kind', new BufferAttribute(Float32Array.from({ length: n }, () => rand()), 1))
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, level: { value: 0 }, rain: { value: 0 }, at: { value: new Vector3() } },
    vertexShader: `uniform float time, level, rain; uniform vec3 at; attribute float kind; varying float a, wet;
      void main() {
        vec3 p = position + mix(vec3(time * 1.6 + sin(time * 0.9 + kind * 40.0) * 0.9, -time * (3.0 + kind * 2.5), time * 0.7), vec3(time * 3.0, -time * (24.0 + kind * 6.0), time * 1.2), rain);
        p.xz = mod(p.xz - at.xz, ${box}.0) - ${box / 2}.0 + at.xz; p.y = at.y + mod(p.y, 34.0);
        a = kind < level ? mix(0.85, 0.5, rain) : 0.0; wet = rain;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = projectionMatrix[1][1] * mix(90.0 + 90.0 * kind, 300.0, rain) / gl_Position.w;
      }`,
    fragmentShader: `varying float a, wet; void main() {
        if (a == 0.0) discard;
        vec2 c = gl_PointCoord - 0.5;
        float d = wet > 0.5 ? max(abs(c.x - c.y * 0.12) * 18.0, abs(c.y) * 2.0) : length(c) * 2.0;
        gl_FragColor = vec4(mix(vec3(0.95, 0.97, 1.0), vec3(0.7, 0.8, 1.0), wet), a * smoothstep(1.0, 0.45, d)); }`,
  })
  const p = new Points(g, m)
  p.frustumCulled = false; p.renderOrder = 6
  return p
}

export function dispose(o: Object3D) {
  o.traverse(c => { const m = c as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); for (const x of [m.material ?? []].flat() as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() } })
}
