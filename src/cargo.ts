import { LatheGeometry, Vector2 } from 'three'
import type { Batch, Place } from './world/Shapes'

/** A teardrop, 1 high and 1 across the middle: one lick of flame. */
const TONGUE = new LatheGeometry([[0, 0], [0.75, 0.08], [1, 0.28], [0.72, 0.58], [0.26, 0.86], [0, 1]].map(([x, y]) => new Vector2(x, y)), 7).toNonIndexed()

const STEEL = 0x8f949c, DARK = 0x26272d, WHITE = 0xf5f7f8, RED = 0xdf3b30, GINGER = 0xe9862e, STRIPE = 0xb85f1c

/** On the cab's roof: a blue light at each side, and the nozzle, which turns, so it is a model of its own with its middle at (0, 0). */
export function beacons(b: Batch) { for (const s of [-1, 1]) b.box(0x3f9bff, 0.7, 0.28, 0.36, { x: s * 0.68, y: 2.95, z: 2.1 }); return b.box(DARK, 2.2, 0.1, 0.5, { y: 2.86, z: 2.1 }) }
export function nozzle(b: Batch) { return b.cylinder(DARK, 0.34, 0.3, {}, 10).cylinder(STEEL, 0.17, 1.7, { y: 0.4, rx: 1.25 }, 8).cylinder(RED, 0.24, 0.4, { y: 0.88, z: 1.48, rx: 1.25 }, 8) }

/** A cat, sitting down, looking pleased with the trouble it has caused. It faces +z and is about 1.1 `s` high. */
export function cat(b: Batch, { x = 0, y = 0, z = 0, ry = 0 }: Place = {}, s = 1, fur = GINGER, stripe = STRIPE) {
  const was = b.offset; b.offset = { x, y, z, ry }
  b.blob(fur, 0.36 * s, { y: 0.34 * s, sz: 1.2 }, 2).blob(fur, 0.27 * s, { y: 0.86 * s, z: 0.2 * s }, 2).blob(WHITE, 0.2 * s, { y: 0.4 * s, z: 0.3 * s }, 1).blob(WHITE, 0.1 * s, { y: 0.8 * s, z: 0.44 * s }, 1)
  for (const u of [-1, 1]) b.cone(fur, 0.12 * s, 0.24 * s, { x: u * 0.16 * s, y: 1.04 * s, z: 0.18 * s }, 4).blob(DARK, 0.045 * s, { x: u * 0.11 * s, y: 0.93 * s, z: 0.44 * s }).box(fur, 0.12 * s, 0.4 * s, 0.14 * s, { x: u * 0.14 * s, z: 0.4 * s })
  for (let i = 0; i < 3; i++) b.box(stripe, 0.42 * s, 0.05 * s, 0.09 * s, { y: 0.67 * s - i * 0.07 * s, z: -0.05 * s - i * 0.13 * s })
  for (let i = 0; i < 5; i++) b.blob(i % 2 ? stripe : fur, 0.09 * s, { x: (0.25 + i * 0.11) * s, y: (0.12 + i * i * 0.03) * s, z: -0.4 * s })
  b.offset = was
  return b
}
/** A fire `s` high: three colours of flame, one inside another. `t` makes it flicker. */
export function flames(b: Batch, s: number, { x = 0, y = 0, z = 0 }: Place = {}, t = 0) {
  b.blob(0xe9412a, s * 0.5, { x, y: y + s * 0.12, z, sy: 0.45 }, 1)
  for (let i = 0; i < 12; i++) { // tongues that lean away from the middle, tallest inside
    const ring = i < 7 ? 0 : 1, a = i * (ring ? 1.257 : 0.898) + ring * 0.4, d = (ring ? 0.2 : 0.42) * s, lick = 1 + Math.sin(t * 9 + i * 2) * 0.14
    b.add(TONGUE, [0xff6a1a, 0xffa22a][ring], { x: x + Math.cos(a) * d, y: y + s * 0.1, z: z + Math.sin(a) * d, rx: Math.sin(a) * (0.5 - ring * 0.25), rz: -Math.cos(a) * (0.5 - ring * 0.25), sx: s * 0.27, sy: s * (0.62 + ring * 0.3) * lick, sz: s * 0.27 })
  }
  return b.add(TONGUE, 0xffe98a, { x, y: y + s * 0.15, z, sx: s * 0.24, sy: s * 1.05, sz: s * 0.24 })
}
/** What burns: somebody's lunch, and somebody's rubbish. */
export function barbecue(b: Batch, { x = 0, y = 0, z = 0 }: Place = {}) {
  for (let i = 0; i < 3; i++) b.cylinder(STEEL, 0.05, 1, { x: x + Math.cos(i * 2.1) * 0.42, y, z: z + Math.sin(i * 2.1) * 0.42 }, 5)
  b.cylinder(DARK, 0.5, 0.42, { x, y: y + 0.85, z }, 14, 0.82).cylinder(0x5a5d66, 0.78, 0.05, { x, y: y + 1.27, z }, 14)
  for (let i = 0; i < 4; i++) b.cylinder(0x8f3d22, 0.09, 0.62, { x: x - 0.4 + i * 0.27, y: y + 1.38, z: z - 0.3, rx: Math.PI / 2 }, 6)
  return b
}
export function bin(b: Batch, { x = 0, y = 0, z = 0 }: Place = {}, colour = 0x3f6f4d) { return b.taper(colour, 0.78, 1.25, 0.78, 0.98, 0.98, { x, y, z }).box(DARK, 0.86, 0.05, 0.86, { x, y: y + 1.24, z }).box(colour, 1.02, 0.1, 1.02, { x: x - 0.75, y: y + 0.95, z, rz: 1.15 }) }

const STONE = 0x8d8f8c, WOOD = 0x6d4a33, LEAF = 0x3f7a3c
/** A campfire's stones and logs. */
export function campfire(b: Batch) {
  b.disc(0x3a2c24, 1.5, 0, 0, 0.02, 14)
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; b.blob(STONE, 0.34, { x: Math.cos(a) * 1.35, y: 0.1, z: Math.sin(a) * 1.35, sy: 0.8, ry: a }, 0) }
  for (let i = 0; i < 4; i++) b.cylinder(i % 2 ? WOOD : 0x4a3226, 0.14, 1.5, { x: Math.sin(i * 1.57) * 0.65, y: 0.05, z: Math.cos(i * 1.57) * 0.65, ry: i * 1.57 + Math.PI, rx: 1.05 }, 6)
  return b
}
/** A heap of old furniture and pallets, with a Guy on top who has seen better Novembers. */
export function bonfire(b: Batch) {
  for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 1.6 - i * 0.07; b.box(i % 3 ? WOOD : 0x9a7550, 0.28, 2.6, 0.28, { x: Math.cos(a) * r, z: Math.sin(a) * r, ry: -a, rz: 0.55 }) }
  b.box(0xb8483c, 1.5, 0.3, 0.9, { x: 0.9, y: 0.4, z: 1.3, ry: 0.6 }).box(0x4a78a8, 0.9, 0.18, 1.6, { x: -1.3, y: 0.3, z: 0.8, ry: -0.4 })
  return b
}
export function guy(b: Batch) { return b.box(0x4a78a8, 0.8, 1, 0.5, {}).blob(0xe9d9b0, 0.38, { y: 1.35 }).cylinder(0x26272d, 0.55, 0.1, { y: 1.6 }, 10).cylinder(0x26272d, 0.32, 0.5, { y: 1.65 }, 10).box(0x4a78a8, 1.9, 0.2, 0.2, { y: 0.75 }) }
/** A Christmas pudding on a garden table, with its sauce and its holly. */
export function pudding(b: Batch) {
  b.cylinder(WOOD, 0.14, 0.8, {}, 6).cylinder(0xf5f1e6, 1.25, 0.12, { y: 0.8 }, 14).cylinder(0xd9d4c8, 0.95, 0.08, { y: 0.92 }, 14)
  b.blob(0x4a2418, 0.75, { y: 1.35, sy: 0.85 }, 2).blob(0xfff4dc, 0.52, { y: 1.8, sy: 0.45 }, 2)
  for (const s of [-1, 1]) b.cone(LEAF, 0.22, 0.5, { x: s * 0.18, y: 2, rz: s * 1.2 }, 4)
  return b.blob(0xdf3b30, 0.13, { y: 2.12 }).blob(0xdf3b30, 0.11, { x: 0.18, y: 2.08, z: 0.1 })
}
/** A Christmas tree, baubles and all. */
export function firTree(b: Batch) {
  b.cylinder(WOOD, 0.3, 0.7, {}, 8)
  for (let i = 0; i < 3; i++) b.cone(i % 2 ? 0x347a50 : 0x2f6b45, 1.7 - i * 0.4, 1.6, { y: 0.5 + i * 0.95 }, 9)
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.5 - i * 0.075; b.blob([0xff4a3a, 0xffd23a, 0x4ab0ff, 0xf5f1e6][i % 4], 0.17, { x: Math.cos(a) * r, y: 0.8 + i * 0.17, z: Math.sin(a) * r }, 0) }
  return b.blob(0xffd23a, 0.3, { y: 3.9 })
}
/** Chestnuts on a brazier. */
export function brazier(b: Batch) {
  for (const s of [-1, 1]) for (const u of [-1, 1]) b.box(0x26272d, 0.12, 0.6, 0.12, { x: s * 0.6, z: u * 0.6 })
  b.cylinder(0x3b3c42, 0.75, 0.7, { y: 0.6 }, 10, 0.95)
  for (let i = 0; i < 8; i++) b.blob(0x26272d, 0.16, { y: 0.75 + (i % 2) * 0.1, x: Math.cos(i) * 0.8, z: Math.sin(i) * 0.8 }, 0)
  b.cylinder(0x8f949c, 0.95, 0.06, { y: 1.3 }, 10)
  for (let i = 0; i < 9; i++) b.blob(i % 3 ? 0x8a4a24 : 0xb9734e, 0.17, { x: Math.cos(i * 2.4) * (0.15 + i * 0.07), y: 1.45, z: Math.sin(i * 2.4) * (0.15 + i * 0.07), sy: 0.7 }, 0)
  return b
}
/** The red pillar you fill up at: fat, with a yellow cap, so that it shows from above. */
export function hydrant(b: Batch) {
  b.cylinder(0x3b4048, 0.62, 0.18, {}, 10).cylinder(0xdf3b30, 0.42, 1.25, { y: 0.15 }, 10).cylinder(0xffbe3d, 0.52, 0.22, { y: 1.4 }, 10).blob(0xffbe3d, 0.36, { y: 1.62, sy: 0.7 }).cylinder(0x8f949c, 0.1, 0.22, { y: 1.8 }, 6)
  for (const s of [-1, 1]) b.cylinder(0xffbe3d, 0.2, 0.3, { x: s * 0.42, y: 0.9, rz: -s * Math.PI / 2 }, 8)
  return b
}
