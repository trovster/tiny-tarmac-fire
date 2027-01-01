import { CircleGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three'
import type { Object3D } from 'three'
import { beacons, cat, nozzle } from './cargo'
import { TUNING } from './game/Vehicle'
import type { Vehicle } from './game/Vehicle'
import { Batch, shade } from './world/Shapes'
import { CREAM, DARK, GLASS, lamps, paint, solid, STEEL, wheel } from './world/Vehicles'

const RED = 0xdf3b30, YELLOW = 0xffbe3d
/** How far the bed and cab stand above the chassis (m), and the underside of the bed in the body's own frame. */
const RAISE = 0.4, UNDER = 0.85, WHEEL = 0.52
/** Inside the tank: its floor, half its width, its length and the middle of it. */
const FLOOR = 1.12, HALF = 1.14, LONG = 3.95, MID = -1.5
/** Where the hose is, on the cab roof, and how far forward of the truck's middle. */
export const NOZZLE = { y: 2.95, z: 2.1 }

export function person(n: number, child = false) {
  const b = new Batch(), gown = [0x8456b8, 0x3b82d6, 0xd8483c, 0x2f8f5b, 0xe98a7a][n % 5], skin = [0xf0c9a8, 0x8a5a3c, 0xd9a47c, 0x6b4430][n % 4], hair = [0x5a3a22, 0xd8d4cc, 0x26272d, 0xc98a3c][(n + 1) % 4]
  b.cylinder(gown, 0.46, 1.2, { y: 0.1 }, 9, 0.3).box(shade(gown, 1.3), 0.12, 1.1, 0.1, { y: 0.15, z: 0.38, rx: -0.12 }).cylinder(CREAM, 0.38, 0.1, { y: 0.72 }, 9).blob(skin, 0.33, { y: 1.62, z: 0.04 }, 2).blob(hair, 0.35, { y: 1.72, z: -0.1, sy: 0.85 }, 1).blob(DARK, 0.05, { x: -0.12, y: 1.68, z: 0.34 }).blob(DARK, 0.05, { x: 0.12, y: 1.68, z: 0.34 })
  for (const s of [-1, 1]) b.box(gown, 0.8, 0.22, 0.24, { x: s * 0.55, y: 1.15, rz: s * (child ? 0.9 : s * 0.35) }).box(0xe98a7a, 0.26, 0.12, 0.44, { x: s * 0.18, y: 0, z: 0.25 })
  if (!child) for (const s of [-1, 1]) b.cylinder(0x4fb0c9, 0.09, 0.3, { x: s * 0.22 - 0.15, y: 1.86, z: -0.06, rz: -Math.PI / 2 }, 7) // curlers
  const m = solid(b), size = child ? 0.95 : 1.3
  m.scale.setScalar(size); return m
}
/** A ladder lying along +z, `long` metres, from its foot at the origin. */
export function ladder(long: number) {
  const b = new Batch(), rungs = Math.round(long / 0.55)
  for (const s of [-1, 1]) b.box(YELLOW, 0.1, 0.12, long, { x: s * 0.3, z: long / 2 })
  for (let i = 0; i < rungs; i++) b.box(0xf3ead6, 0.66, 0.07, 0.1, { y: 0.02, z: (i + 0.5) * long / rungs })
  return solid(b)
}
export function catMesh() { return solid(cat(new Batch(), {}, 1.7)) }

/** Blue light from the roof, one fan each way, that turns while the siren is on. It lies just above the road and fades to nothing. */
function beams() {
  const g = new Group(), m = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  for (const turn of [0, Math.PI]) {
    const fan = new CircleGeometry(13, 14, turn - 0.6, 1.2).rotateX(-Math.PI / 2), n = fan.attributes.position.count
    fan.setAttribute('color', new Float32BufferAttribute(Array.from({ length: n }, (_, i) => [0.16, 0.5, 1, i ? 0 : 0.95]).flat(), 4))
    g.add(new Mesh(fan, m))
  }
  return g
}

/** The big red truck, as a fire engine: an open tank that shows its water, a ladder, and a hose on the roof. */
export class Truck {
  readonly root = new Group()
  private body = new Group()
  private wheels: Object3D[] = []
  private beacons: Mesh
  private beams = beams()
  private head: Mesh
  private tail: Mesh
  private water = new Group()
  private foam: Mesh
  readonly nozzle = new Group()
  /** The ladder as it travels: gone while it is up a tree. */
  readonly stowed = ladder(5.4)
  private spin = 0
  constructor() {
    const base = new Batch(), b = new Batch(), head = new Batch(), tail = new Batch(), lift = -0.92
    // Chassis: stays with the wheels while the body sways above it.
    base.box(DARK, 0.3, 0.16, 0.7, { y: 0.45, z: -3.8 }).box(DARK, 1.5, 0.3, 7, { y: 0.45 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 }).box(STEEL, 0.5, 0.45, 1.2, { x: 1.1, y: 0.35, z: 0.2 }).box(STEEL, 0.5, 0.45, 1.2, { x: -1.1, y: 0.35, z: 0.2 })
    // The bed, and on it the tank: a pale floor so the water shows, and a white rim round the top.
    b.box(0x9b3029, 2.9, 0.22, 5.3, { y: 0.85, z: -1.1 }).box(0xdfe6ea, HALF * 2, 0.04, LONG, { y: FLOOR - 0.06, z: MID })
    for (let i = 1; i < 4; i++) b.box(0xb9c4cc, HALF * 2, 0.02, 0.06, { y: FLOOR - 0.02, z: MID - LONG / 2 + i * LONG / 4 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.22, 0.85, LONG + 0.44, { x: s * (HALF + 0.11), y: 1, z: MID }).box(CREAM, 0.26, 0.1, LONG + 0.48, { x: s * (HALF + 0.11), y: 1.85, z: MID })
      b.box(RED, HALF * 2, 0.85, 0.22, { y: 1, z: MID + s * (LONG / 2 + 0.11) }).box(CREAM, HALF * 2, 0.1, 0.26, { y: 1.85, z: MID + s * (LONG / 2 + 0.11) })
      for (let i = 0; i < 4; i++) b.box(YELLOW, 0.05, 0.16, 0.7, { x: s * (HALF + 0.23), y: 1.3, z: MID - 1.4 + i * 0.95 })
    }
    // The pump, and a reel of hose behind the cab.
    b.box(RED, 2.9, 0.95, 0.75, { y: 1.05, z: 1.05 }).cylinder(DARK, 0.52, 0.18, { x: 0.65, y: 2, z: 1.05 }, 14).cylinder(0xd9a441, 0.4, 0.2, { x: 0.65, y: 2.01, z: 1.05 }, 14).cylinder(RED, 0.15, 0.24, { x: 0.65, y: 2.02, z: 1.05 }, 10).cylinder(STEEL, 0.28, 0.22, { x: -0.6, y: 2, z: 1.05 }, 10)
    // Cab: a fat, round-shouldered box with a big windscreen.
    b.taper(RED, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85, z: 2.58 })
    b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93, z: 2.62 }) // sky in the windscreen
    b.taper(RED, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5, z: 2.68 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84, z: 3.52, rx: -0.6 }).box(RED, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84, z: 1.75 })
      b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8, z: 3.3 })
      head.box(0xffffff, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98, z: 3.72 })
      tail.box(0xffffff, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88, z: -3.78 })
    }
    b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88, z: 3.73 }).box(DARK, 2, RAISE, 6.6, { y: UNDER - RAISE, z: -0.2 }) // the frame, never taller than the bed's floor
    this.beacons = beacons(new Batch()).mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.head = head.mesh(lamps.head.clone(), false); this.tail = tail.mesh(lamps.tail.clone(), false)
    // The water: one slab that moves about inside the tank, and the white edge where it piles up.
    const blue = new Batch().box(0xffffff, 1, 1, 1).mesh(new MeshBasicMaterial({ color: 0x2b86d9 }), false)
    const shine = new Batch().box(0xffffff, 0.08, 0.02, 0.5, { x: -0.22, y: 1, z: 0.1 }).box(0xffffff, 0.06, 0.02, 0.28, { x: 0.18, y: 1, z: -0.22 }).mesh(new MeshBasicMaterial({ color: 0x9fd6f5 }), false)
    this.water.add(blue, shine)
    this.foam = new Batch().box(0xffffff, 1, 1, 1).mesh(new MeshBasicMaterial({ color: 0xe6f7ff }), false)
    this.nozzle.add(solid(nozzle(new Batch()))); this.nozzle.position.set(0, NOZZLE.y, NOZZLE.z)
    // The ladder rides along the left-hand rim, clear of the water.
    this.stowed.position.set(HALF + 0.12, 2.05, -3.9)
    this.body.add(solid(b), this.head, this.tail, this.beacons, this.water, this.foam, this.nozzle, this.stowed)
    const chassis = solid(base), g = wheel(WHEEL, 0.44, CREAM)
    this.wheels = [[-1, TUNING.rearAxle], [1, TUNING.rearAxle], [-1, TUNING.frontAxle], [1, TUNING.frontAxle]].map(([s, z]) => {
      const pivot = new Group(), m = new Mesh(g, paint)
      m.castShadow = true; pivot.add(m); pivot.position.set(s * TUNING.wheelX, 0, z); return pivot
    })
    chassis.position.y = lift; this.body.position.y = lift + RAISE
    this.beams.position.set(0, lift + 0.35, 2.1)
    this.root.add(chassis, this.body, this.beams, ...this.wheels)
  }
  /** Headlamps on or off. */
  lights(on: boolean) { (this.head.material as MeshBasicMaterial).color.set(on ? 0xfff2cf : 0x8f8b80) }
  /**
   * The highest a wheel's middle can be drawn: just under the bed as it leans. A hard sway would carry the wheels up through
   * the planks, so past this they sink into the road instead, which can't be seen from above.
   */
  private ceiling(x: number) {
    const a = this.body.rotation.z, low = x - Math.sign(a) * 0.25 // the edge of the tyre that the bed comes down on
    return this.body.position.y + UNDER * Math.cos(a) + (low + UNDER * Math.sin(a)) * Math.tan(a) - WHEEL - 0.02
  }
  /** Draws the water `level` full (0 to 1), slopped x to the left and z to the front. */
  private pour(level: number, x: number, z: number, time: number) {
    this.water.visible = level > 0.005
    const lean = Math.min(1, Math.abs(x) * 1.8), dive = Math.min(1, Math.abs(z) * 1.8)
    const wide = HALF * 2 * (0.45 + 0.55 * level) * (1 - 0.42 * lean), long = LONG * (0.14 + 0.83 * level) * (1 - 0.3 * dive)
    const u = (HALF * 2 - wide) / 2 * Math.max(-1, Math.min(1, x * 3.5)), v = MID + (LONG - long) / 2 * Math.max(-1, Math.min(1, z * 3.5))
    const high = 0.16 + level * 0.42 + Math.max(lean, dive) * 0.16
    this.water.position.set(u, FLOOR - 0.02, v); this.water.scale.set(wide, high + Math.sin(time * 5) * 0.012, long)
    // A white lip along whichever wall it is being thrown against.
    this.foam.visible = this.water.visible && Math.max(lean, dive) > 0.3
    if (lean > dive) { this.foam.position.set(u + Math.sign(x) * (wide / 2 - 0.09), FLOOR - 0.02 + high, v); this.foam.scale.set(0.18, 0.05, long) }
    else { this.foam.position.set(u, FLOOR - 0.02 + high, v + Math.sign(z) * (long / 2 - 0.09)); this.foam.scale.set(wide, 0.05, 0.18) }
  }
  update(v: Vehicle, alpha: number, dt: number, level: number, siren: boolean, time: number) {
    const { position, rotation } = v.interpolated(alpha)
    this.root.position.copy(position); this.root.quaternion.copy(rotation)
    this.body.rotation.z = v.roll - v.lean
    this.pour(level, v.slop.x, v.slop.z, time)
    this.spin += v.signedSpeed * dt / WHEEL
    this.wheels.forEach((w, i) => {
      w.position.y = Math.min(v.wheels[i].mount.y - v.wheels[i].length + 0.09, this.ceiling(w.position.x))
      w.rotation.set(0, i > 1 ? -v.steerAngle : 0, 0); w.children[0].rotation.x = this.spin
    })
    ;(this.tail.material as MeshBasicMaterial).color.set(v.reversing ? 0xffffff : v.braking ? 0xff4a3a : 0x7a1d1a)
    ;(this.beacons.material as MeshBasicMaterial).color.setScalar(siren ? (Math.floor(time * 6) % 2 ? 1.9 : 0.35) : 0.75)
    this.beams.visible = siren; this.beams.rotation.y = time * 5
  }
}
