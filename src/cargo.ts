import { LatheGeometry, Vector2 } from 'three'
import type { Batch, Place } from './world/Shapes'

/** A teardrop, 1 high and 1 across the middle: one lick of flame. */
const TONGUE = new LatheGeometry([[0, 0], [0.75, 0.08], [1, 0.28], [0.72, 0.58], [0.26, 0.86], [0, 1]].map(([x, y]) => new Vector2(x, y)), 7).toNonIndexed()

const STEEL = 0x8f949c, DARK = 0x26272d, YELLOW = 0xffbe3d, WHITE = 0xf5f7f8, BLUE = 0x3f8fd0, RED = 0xdf3b30, GINGER = 0xe9862e, STRIPE = 0xb85f1c

/** A tank of water lying along the bed, with a ladder on top and a hose at the back. */
export function tank(b: Batch) {
  b.box(DARK, 2.5, 0.3, 4.9, { y: 1.12, z: -1.15 }).cylinder(BLUE, 1.28, 4.7, { y: 2.3, z: -3.5, rx: Math.PI / 2 }, 16)
  for (const z of [-3.52, -1.4, 0.95]) b.cylinder(WHITE, 1.32, 0.3, { y: 2.3, z, rx: Math.PI / 2 }, 16)
  b.cylinder(STEEL, 0.34, 0.2, { x: 0.72, y: 3.4, z: -0.4 }, 10).cylinder(RED, 0.26, 0.12, { x: 0.72, y: 3.6, z: -0.4 }, 10)
  for (const s of [-1, 1]) b.box(YELLOW, 0.13, 0.16, 6.2, { x: s * 0.42 - 0.35, y: 3.72, z: -1.3 })
  for (let i = 0; i < 9; i++) b.box(YELLOW, 0.84, 0.1, 0.12, { x: -0.35, y: 3.74, z: -4.1 + i * 0.7 })
  for (const z of [-3.2, 0.6]) b.box(DARK, 1.3, 0.2, 0.14, { x: -0.35, y: 3.54, z })
  return b
}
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
