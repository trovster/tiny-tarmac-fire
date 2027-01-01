import type { Mood } from '../world/Light'
import type { Weather } from '../world/Scenery'
import type { ShiftId } from './Shift'

/** The time of day and the weather for each shift. */
export const MOODS: Record<ShiftId, { light: Mood; weather: Weather }> = {
  bins: { light: { sun: 0xffd9a0, power: 2.7, from: [0.85, 0.8, -0.3], sky: 0xc4ccee, earth: 0x8a7468, fill: 1.35, back: 0xd9b58e, glow: 0, haze: 0xf5b870 }, weather: { kind: 'none', falling: 0 } },
  camp: { light: { sun: 0xfff4e0, power: 3, from: [0.25, 1.5, -0.2], sky: 0xbfdcff, earth: 0x9a9468, fill: 1.35, back: 0xb8c890, glow: 0, haze: 0xcfe0a0 }, weather: { kind: 'none', falling: 0 } },
  cats: { light: { sun: 0xc8c8e0, power: 1.5, from: [-0.8, 0.8, -0.4], sky: 0xa8b4d8, earth: 0x6c7480, fill: 2, back: 0x55627a, glow: 0.4, haze: 0x34425e }, weather: { kind: 'rain', falling: 0.6 } },
  bonfire: { light: { sun: 0x9cb0f0, power: 1.15, from: [0.4, 1.2, -0.5], sky: 0x7486c4, earth: 0x3c4266, fill: 1.5, back: 0x1c2648, glow: 1, haze: 0x121a38 }, weather: { kind: 'none', falling: 0 } },
  christmas: { light: { sun: 0xa8c0ff, power: 0.95, from: [0.5, 1.1, -0.5], sky: 0x7c94dc, earth: 0x44507c, fill: 1.35, back: 0x22305e, glow: 1, haze: 0x182450 }, weather: { kind: 'snow', falling: 0.55, festive: true } },
}
