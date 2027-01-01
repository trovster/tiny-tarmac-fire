import { Group, Mesh, MeshBasicMaterial } from 'three'
import { barbecue, bin, bonfire, brazier, campfire, firTree, flames, guy, pudding } from './cargo'
import { Batch, shade } from './world/Shapes'
import { solid } from './world/Vehicles'
import { MOST, nextTo, peopleOf } from './game/Shift'
import type { Blaze, Call, CallDef } from './game/Shift'
import type { Puffs } from './game/Effects'
import { person } from './models'

// Everything that belongs to one call: what is alight or up a tree, what is next to it, and who is upset about it.
const BASES: Record<Blaze, (b: Batch) => void> = {
  bin: b => bin(b, {}, 0x3f6f4d), barbecue: b => barbecue(b), campfire, bonfire: b => { bonfire(b); const was = b.offset; b.offset = { y: 2.1 }; guy(b); b.offset = was },
  pudding, tree: firTree, brazier,
}
/** How high up its flames start. */
const HIGH: Record<Blaze, number> = { bin: 1.2, barbecue: 1.25, campfire: 0.1, bonfire: 0.6, pudding: 2, tree: 1.4, brazier: 1.4 }
const fireMesh = () => flames(new Batch(), 1).mesh(new MeshBasicMaterial({ vertexColors: true }), false)
/** How big the flames are for the water still needed: you can tell from above. */
export const size = (heat: number) => 1 + heat / MOST * 3.4

export const TREE_TOP = 4.6
/** A tree a cat can be seen in. */
function catTree() {
  const b = new Batch()
  b.cylinder(0x6b5140, 0.34, 3, {}, 7).blob(0x5f7a3d, 1.9, { y: 3.1, sy: 0.65 }).blob(shade(0x5f7a3d, 1.18), 1.2, { x: -0.9, y: 3.7, z: -0.5, sy: 0.7 }).blob(shade(0x5f7a3d, 0.86), 1.1, { x: 1, y: 3.4, z: -0.4, sy: 0.7 })
  b.box(0x6b5140, 0.3, 0.22, 2.4, { y: TREE_TOP - 0.3, z: 1.2 }) // the branch it sits out on
  return solid(b)
}
/** What a fire takes next: a hedge in town, a young tree in the woods. */
function neighbour(wood: boolean) {
  const b = new Batch()
  if (wood) b.cylinder(0x6d4a33, 0.22, 1, {}, 6).cone(0x3f7a3c, 1.2, 2.2, { y: 0.6 }, 8).cone(0x4f8a46, 0.85, 1.8, { y: 1.8 }, 8)
  else for (let i = 0; i < 5; i++) b.blob(shade(0x5f7440, 0.9 + (i % 3) * 0.12), 0.72, { z: -1.4 + i * 0.7, y: 0.6, sy: 0.95, ry: i }, 1)
  return b.mesh()
}

export class CallView {
  readonly root = new Group()
  private fire?: Mesh
  private extra?: Mesh
  private hedge?: Mesh
  private char?: Mesh
  private people: Mesh[] = []
  readonly trees: Mesh[] = []
  private cheer = 0
  private def: CallDef
  call?: Call
  constructor(def: CallDef, sites: { x: number; z: number; wood: boolean }[]) {
    this.def = def
    // The cat's trees stand there all shift, whether it is in one or not.
    if (def.kind === 'cat') for (const s of sites) { const t = catTree(); t.position.set(s.x, 0, s.z); this.trees.push(t); this.root.add(t) }
  }
  /** The call has come in: put everything out. */
  begin(call: Call, n: number) {
    this.call = call
    const def = this.def
    peopleOf(call).forEach((p, i) => { const who = person(n * 2 + i + 1); who.position.set(p.x, 0, p.z); who.rotation.y = Math.atan2(call.x - p.x, call.z - p.z); this.people.push(who); this.root.add(who) })
    if (def.kind === 'cat') return
    const base = new Batch(); BASES[def.kind](base)
    const m = solid(base); m.position.set(call.x, 0, call.z); this.root.add(m)
    const char = new Batch().disc(0x1d1a1c, 1.7, 0, 0, 0.06, 13).disc(0x2b2628, 1, 0.4, 0.3, 0.065, 9).mesh(undefined, false)
    char.position.set(call.x, 0, call.z); char.visible = false; this.char = char
    const near = nextTo(call)
    this.fire = fireMesh(); this.fire.position.set(call.x, HIGH[def.kind], call.z)
    this.extra = fireMesh(); this.extra.position.set(near.x, 0.9, near.z); this.extra.visible = false
    this.root.add(char, this.fire, this.extra)
  }
  /** Puts the hedge or tree there before the call comes, so that nothing pops out of the ground. */
  ready(x: number, z: number, wood: boolean) { this.hedge = neighbour(wood); this.hedge.position.set(x, 0, z); this.root.add(this.hedge) }
  rejoice() { this.cheer = 3.5 }
  update(dt: number, time: number, puffs: Puffs, near: boolean) {
    const c = this.call
    if (!c) return
    this.cheer -= dt
    this.people.forEach((p, i) => {
      // Flapping while it burns, hopping when it's out.
      p.position.y = this.cheer > 0 ? Math.abs(Math.sin(time * 9 + i * 2)) * 0.8 : 0
      p.rotation.z = !c.done && c.alight ? Math.sin(time * 11 + i * 3) * 0.14 : 0
    })
    if (!this.fire) return
    const flick = 1 + Math.sin(time * 13 + c.x) * 0.1, s = size(c.heat)
    this.fire.visible = !c.done
    this.fire.scale.set(s, s * flick, s); this.fire.rotation.y = time * 1.7
    this.extra!.visible = c.spread && !c.done
    this.extra!.scale.set(2.2, 2.4 * (2 - flick), 2.2); this.extra!.rotation.y = -time * 2.1
    this.char!.visible = c.done
    if (c.spread) (this.hedge!.material as MeshBasicMaterial).color.setScalar(0.22)
    if (!c.done && near && Math.random() < dt * (3 + c.heat / 8)) puffs.add(c.x + (Math.random() - 0.5), 2 + s, c.z + (Math.random() - 0.5), c.spread ? 0x3a3638 : 0x77716e, 0.35 + c.heat / 110, 1.6, 0.8, 2.6, -0.5)
  }
}