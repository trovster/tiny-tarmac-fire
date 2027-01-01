/**
 * The county, cut down from Tiny Tarmac: Moving House: the town, and the forest to the east. One character per 10 m tile,
 * north up, with the truck keeping left. Every edge is built up or wooded, so there is always something to see to stop at.
 *
 * Open (you can drive on it)
 *   .  town road: tarmac, with pavements along closed sides
 *   ;  forest road           ,  grass in the forest
 *   m  the market square     =  bridge over the river    f  ford through it
 *
 * Closed (solid)
 *   #  built up: houses, shops, offices, gardens
 *   T  forest trees          p  a park       c  a churchyard     *  the middle of the square (the clock)
 *   r  river                 X  fields (outside the map only)
 */
export const MAP = [
  '##################TTTTTTrTTTTTT',
  '##################TTTTTTrTTTTTT',
  '#.................TTT;;;=;;;;TT',
  '#.###.ppp.###.###.TTT;TTrTTT;TT',
  '#.###.ppp.###.###.T;T;TTrTTT;TT',
  '#.###.ppp.###.###.T;T;TTrTTT;TT',
  '#.................;;;;;;=;;;;TT',
  '#.###.###.###.###.TTT;TTrTTT;TT',
  '#.###.###.###.###.TTT;,,rTTT;TT',
  '#.###.###.###.###.TTT;TTrTTT;TT',
  '#.................TTT;;;f;;;;TT',
  '#.###.###.mmm.###.TTT;TTrTTT;TT',
  '#.###.###.m*m.#cc.TTT;TTr,,,;TT',
  '#.###.###.mmm.#cc.TTT;TTrTTT;TT',
  '#.................;;;;;;=;;;;TT',
  '#.###.###.###.###.TTT;TTrTTT;TT',
  '#.###.###.###.###.TTT;TTrTTT;TT',
  '#.###.###.###.###.TTT;TTrTTT;TT',
  '#.................;;;;;;=;;;;TT',
  '##################TTTTTTrTTTTTT',
  '##################TTTTTTrTTTTTT',
]
export const TILE = 10
export const COLS = MAP[0].length, ROWS = MAP.length
/** The first column of the forest. */
export const WOODS = 18

export type Region = 'town' | 'forest'
export const regionAt = (col: number): Region => col >= WOODS ? 'forest' : 'town'

/** The letter at a tile. Outside the map the forest carries on as trees and the town gives way to fields. */
export function at(col: number, row: number) {
  return MAP[row]?.[col] ?? (col >= WOODS ? 'T' : 'X')
}
export const isOpen = (k: string) => '.;,m=f'.includes(k)

/** East, south, west, north: turning right adds one. */
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
export type Dir = 0 | 1 | 2 | 3
const E = 0, S = 1, W = 2, N = 3

/** A named road: painted on the ground, on the map and at the top of the screen. It runs along `row` from `from` to `to`, or down `col`. */
export interface Street { name: string; row?: number; col?: number; from: number; to: number }
export const STREETS: Street[] = [
  { name: 'Kettle Lane', row: 2, from: 1, to: 17 },
  { name: 'Crumpet Row', row: 6, from: 1, to: 17 },
  { name: 'High Street', row: 10, from: 1, to: 17 },
  { name: 'Marmalade Parade', row: 14, from: 1, to: 17 },
  { name: 'Dripping Road', row: 18, from: 1, to: 17 },
  { name: 'Butter Lane', col: 1, from: 2, to: 18 },
  { name: 'Jam Street', col: 17, from: 2, to: 18 },
  { name: 'Owl Pass', row: 2, from: 21, to: 28 },
  { name: 'Badger Way', row: 6, from: 18, to: 28 },
  { name: 'Bramble Drive', row: 10, from: 21, to: 28 },
  { name: 'Acorn Trail', row: 14, from: 18, to: 28 },
  { name: 'Moss Path', row: 18, from: 18, to: 28 },
  { name: 'Fern Walk', col: 21, from: 2, to: 18 },
  { name: 'Bracken Rise', col: 28, from: 2, to: 18 },
]
export function streetAt(col: number, row: number) {
  return (STREETS.find(s => s.row === row && col >= s.from && col <= s.to) ?? STREETS.find(s => s.col === col && row >= s.from && row <= s.to))?.name ?? (at(col, row) === '.' ? 'A side street' : '')
}

/** A closed tile with something on it, facing the road on its `face` side. */
export interface Plot { col: number; row: number; face: Dir }
const plot = (col: number, row: number, face: Dir): Plot => ({ col, row, face })
/** Gardens in town and clearings in the woods: where things catch light, and where cats climb. */
export const PLOTS = {
  chippy: plot(4, 9, S), vicarage: plot(11, 5, S), bakery: plot(15, 11, N), dentist: plot(8, 13, S), nan: plot(3, 7, N),
  clerk: plot(3, 15, N), baths: plot(11, 17, S), corner: plot(16, 3, E), allotment: plot(2, 11, W),
  scouts: plot(22, 11, W), beeches: plot(27, 16, E), owls: plot(22, 4, W), badgers: plot(19, 13, S),
  pines: plot(27, 4, E), hollow: plot(23, 15, N), ranger: plot(20, 12, E),
} as const
export type Site = keyof typeof PLOTS

/** The fire station, on the north side of the High Street. */
export const STATION: Plot = plot(7, 9, S)
/** Where the hydrants are: a road tile, and the side of it the hydrant stands on. */
export const HYDRANTS: Plot[] = [plot(3, 10, N), plot(14, 2, N), plot(15, 14, S), plot(5, 16, W), plot(21, 8, W), plot(28, 12, E), plot(26, 6, N)]

/** The road tile in front of a plot: stop there. */
export const bayOf = (a: Plot) => ({ x: (a.col + DIRS[a.face][0]) * TILE, z: (a.row + DIRS[a.face][1]) * TILE })
/** A spot on a plot, `out` metres from its middle towards its road and `across` to the side. */
export const spotOn = (a: Plot, out: number, across = 0) => { const [u, v] = DIRS[a.face]; return { x: a.col * TILE + u * out - v * across, z: a.row * TILE + v * out + u * across } }
/** Where an address is: the name of the road in front of it. */
export const streetOf = (a: Plot) => streetAt(a.col + DIRS[a.face][0], a.row + DIRS[a.face][1])
