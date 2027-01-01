import { bayOf, HYDRANTS, PLOTS, spotOn, STATION, TILE } from '../world/County'
import type { Site } from '../world/County'
import { angle, apart } from '../world/Ground'
import { Traffic } from '../world/Traffic'
import { exits, headingOf, tileAt, World } from '../world/World'
import type { Point, Thing } from '../world/World'
import { FULL, Tank } from './Tank'
import { Vehicle } from './Vehicle'
import type { DriveInput } from './Vehicle'

export type Blaze = 'bin' | 'barbecue' | 'campfire' | 'bonfire' | 'pudding' | 'tree' | 'brazier'
/** A fire on a plot, or a cat up the tree there, which has another tree it prefers to a siren. */
export type CallDef = { kind: Blaze; at: Site } | { kind: 'cat'; at: Site; alt: Site }
export type Kind = CallDef['kind']
export type ShiftId = 'bins' | 'camp' | 'cats' | 'bonfire' | 'christmas'
/** Calls come in stages: the next lot rings in when this lot are done. tank: how much water there is to start with. */
export interface ShiftDef { id: ShiftId; name: string; stages: CallDef[][]; traffic: number; seed: number; tank: number; par: number }

/** water: litres to put it out when it starts. fuse: seconds before it takes what is next to it. */
export const FIRES: Record<Blaze, { name: string; water: number; fuse: number; takes: string }> = {
  bin: { name: 'Bin', water: 18, fuse: 125, takes: 'hedge' },
  barbecue: { name: 'Barbecue', water: 28, fuse: 135, takes: 'hedge' },
  campfire: { name: 'Campfire', water: 34, fuse: 145, takes: 'tree' },
  bonfire: { name: 'Bonfire', water: 50, fuse: 165, takes: 'hedge' },
  pudding: { name: 'Pudding', water: 22, fuse: 125, takes: 'hedge' },
  tree: { name: 'Christmas tree', water: 44, fuse: 150, takes: 'hedge' },
  brazier: { name: 'Brazier', water: 30, fuse: 135, takes: 'hedge' },
}
/** A fire left alone grows by this much of itself before it spreads. Spreading adds SPREAD litres, and none ever needs more than MOST. */
export const GROWS = 0.6, SPREAD = 22, MOST = 85

const fire = (kind: Blaze, at: Site): CallDef => ({ kind, at })
const cat = (at: Site, alt: Site): CallDef => ({ kind: 'cat', at, alt })

/** par: the bot's time (s), with a little to spare, and checked by the tests. Beat it for the second star. */
export const SHIFTS: ShiftDef[] = [
  { id: 'bins', name: 'Bin Day', traffic: 2, seed: 3, tank: 60, par: 120, stages: [[fire('bin', 'chippy')], [fire('barbecue', 'vicarage'), fire('bin', 'bakery')], [fire('barbecue', 'dentist')]] },
  { id: 'camp', name: 'Campfires', traffic: 3, seed: 5, tank: 100, par: 220, stages: [[fire('campfire', 'scouts')], [fire('campfire', 'beeches'), fire('bin', 'corner')], [fire('campfire', 'owls')]] },
  { id: 'cats', name: 'Up a Tree', traffic: 4, seed: 7, tank: 70, par: 200, stages: [[cat('nan', 'clerk')], [fire('campfire', 'pines'), cat('baths', 'vicarage')], [cat('scouts', 'hollow'), fire('barbecue', 'dentist')]] },
  { id: 'bonfire', name: 'Bonfires', traffic: 5, seed: 9, tank: 100, par: 320, stages: [[fire('bonfire', 'chippy'), fire('campfire', 'beeches')], [fire('bonfire', 'hollow'), cat('corner', 'bakery')], [fire('bin', 'allotment'), fire('bonfire', 'badgers')]] },
  { id: 'christmas', name: 'Christmas', traffic: 5, seed: 11, tank: 100, par: 255, stages: [[fire('pudding', 'nan'), fire('brazier', 'vicarage')], [fire('tree', 'dentist'), cat('scouts', 'ranger')], [fire('brazier', 'hollow'), fire('tree', 'pines')]] },
]

/** How far the hose reaches (m) from the nozzle on the cab, and how fast it pours (litres a second). */
export const REACH = 14, FLOW = 10, NOZZLE = 2.1
/** With no fire in reach, the water lands this far ahead. */
export const AHEAD = 9
/** How fast a hydrant fills the tank (litres a second). */
export const FILLS = 24
/** How near the middle of its road tile the truck stops at a hydrant or under a cat (m), and how long the ladder takes (s). */
export const RING = 3.8, LADDER = 3
/** A siren nearer than this to a cat's tree sends it to the other one (m). */
export const EARS = 26
export const BILLS = { cone: { cost: 5, why: 'A cone' }, gnome: { cost: 25, why: 'A gnome' }, lamp: { cost: 250, why: 'A lamppost' } } as const
export type Bill = keyof typeof BILLS
/** Lose this many altogether and the shift is over. */
export const LOSSES = 2

export class Call {
  readonly def: CallDef
  readonly bay: Point
  /** Where the fire or the cat is. */
  x = 0; z = 0
  /** Litres still needed to put it out, and what it started at. */
  heat = 0
  readonly start: number
  /** It has taken the hedge or the tree. */
  spread = false
  /** It has had half its water: it neither grows nor spreads after that, so a job never gets longer again. */
  damped = false
  /** 0 to 1: after spreading, until there is nothing left; and for a cat, how far up the ladder is. */
  burn = 0
  ladder = 0
  /** Which of a cat's two trees it is in. */
  tree = 0
  done = false
  lost = false
  /** Seconds before the cat will move again. */
  settled = 0
  constructor(def: CallDef) {
    this.def = def
    this.start = def.kind === 'cat' ? 0 : FIRES[def.kind].water
    this.heat = this.start
    this.bay = bayOf(PLOTS[def.at])
    this.place()
  }
  get kind() { return this.def.kind }
  get cat() { return this.def.kind === 'cat' }
  get alight() { return !this.cat && !this.done }
  get name() { return this.def.kind === 'cat' ? 'Cat' : FIRES[this.def.kind].name }
  get site() { return PLOTS[this.def.kind === 'cat' && this.tree ? this.def.alt : this.def.at] }
  place() {
    Object.assign(this.bay, bayOf(this.site))
    Object.assign(this, spotOn(this.site, this.cat ? 1.8 : 2.2))
  }
}

export interface ShiftEvent {
  type: 'call' | 'out' | 'spread' | 'lost' | 'bolt' | 'rescued' | 'full' | 'low' | 'dry' | 'wet' | 'bill' | 'bump' | 'honk' | 'fail' | 'done'
  at: Point; power?: number; bill?: Bill; call?: Call; who?: 'person' | 'cat'
}
export interface Goal extends Point { kind: 'fire' | 'cat' | 'hydrant'; call?: Call }
export type Controls = DriveInput & { spray?: number }

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const HYDRANT_BAYS: Point[] = HYDRANTS.map(h => ({ x: h.col * TILE, z: h.row * TILE }))
/** The people of a call: one each side of the fire, or the cat's owner on the lawn. */
export const peopleOf = (c: Call) => c.cat ? [spotOn(c.site, 3, -2.8)] : [spotOn(c.site, 2.8, -3.2), spotOn(c.site, 0.2, -2.9)]
/** What a fire takes next: the hedge or the tree beside it. */
export const nextTo = (c: Call) => spotOn(c.site, 0.8, 3)

/** One shift: the whole game without any drawing. */
export class Shift {
  readonly def: ShiftDef
  readonly world: World
  readonly vehicle = new Vehicle()
  readonly traffic: Traffic
  readonly tank: Tank
  events: ShiftEvent[] = []
  time = 0
  running = false
  done = false
  failed = ''
  /** The lot of calls being dealt with, and the calls themselves. */
  stage = 0
  calls: Call[] = []
  siren = false
  /** Water is coming out, and where it lands. */
  spraying = false
  aim: Point = { x: 0, z: 0 }
  /** The fire the hose is on, if one is in reach. */
  target?: Call
  filling = false
  /** Hedges and trees that caught, and fires that burned right down. */
  spoiled = 0
  lost = 0
  /** Litres poured, for the results. */
  poured = 0
  readonly hits: Record<Bill, number> = { cone: 0, gnome: 0, lamp: 0 }
  private toppled = 0
  private soaked = 0
  private warned = false
  private dried = 0

  constructor(def: ShiftDef) {
    this.def = def
    this.world = new World(def.id === 'christmas')
    const start = bayOf(STATION)
    this.vehicle.reset(start.x, start.z, -Math.PI / 2)
    this.tank = new Tank(def.tank)
    this.vehicle.setLoad(def.tank / FULL)
    this.traffic = new Traffic(def.traffic, start.x, start.z)
    this.calls = def.stages[0].map(c => new Call(c))
  }
  get index() { return SHIFTS.indexOf(this.def) }
  get total() { return this.def.stages.reduce((n, s) => n + s.length, 0) }
  get owed() { return (Object.keys(BILLS) as Bill[]).reduce((sum, b) => sum + this.hits[b] * BILLS[b].cost, 0) }
  /** Nothing caught, nothing burnt away, nothing knocked over: the third star. */
  get unspoilt() { return !this.spoiled && !this.lost && !this.owed }
  get open() { return this.calls.filter(c => !c.done) }
  get nozzle(): Point { const v = this.vehicle, f = v.forward; return { x: v.position.x + f.x * NOZZLE, z: v.position.z + f.z * NOZZLE } }
  nearestHydrant(from: Point = this.vehicle.position) { return HYDRANT_BAYS.reduce((a, b) => far(b, from) < far(a, from) ? b : a) }
  /** Where to go next: the nearest call, or water if the tank is all but dry. Undefined only when the shift is over. */
  get goal(): Goal | undefined {
    if (this.done) return
    const p = this.vehicle.position
    const call = this.open.reduce<Call | undefined>((a, c) => !a || far(c.bay, p) < far(a.bay, p) ? c : a, undefined)
    if (!call) return
    if (this.tank.level < 8 && !call.cat) return { ...this.nearestHydrant(), kind: 'hydrant' }
    return { ...call.bay, kind: call.cat ? 'cat' : 'fire', call }
  }
  private emit(type: ShiftEvent['type'], more: Partial<ShiftEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }
  toggleSiren() { if (!this.done) this.siren = !this.siren }

  step(dt: number, input: Controls) {
    const v = this.vehicle, { world, traffic } = this
    if (this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake || input.spray) this.running = true
    if (this.running && !this.done) this.time += dt
    world.movers = traffic.movers.map(m => m.wall)
    this.tank.step(dt, v)
    v.step(dt, input, world)
    traffic.step(dt, v, this.siren && !this.done)
    for (const m of traffic.honks) this.emit('honk', { at: { x: m.x, z: m.z } })
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    if (this.done) { this.spraying = this.filling = false; this.target = undefined; return }

    const { wall, bump, post } = v.events, felled = v.events.felled as Thing[]
    for (const p of felled) { this.hits[p.kind]++; this.emit('bill', { bill: p.kind, at: { x: p.x, z: p.z } }) }
    if (wall > 1) { this.emit('bump', { power: wall }); for (const m of traffic.movers) if (far(m, v.position) < 8) m.leanSpeed += wall * 0.12 }
    else if (post > 1 && !felled.length) this.emit('bump', { power: post })
    else if (bump > 0.8) this.emit('bump', { power: bump * 0.5 })

    this.spray(dt, !!input.spray)
    this.burn(dt)
    this.serve(dt)
    this.advance()
  }

  /** The hose: it finds the nearest fire in reach by itself, and otherwise squirts straight ahead. */
  private spray(dt: number, on: boolean) {
    const from = this.nozzle
    this.target = this.calls.filter(c => c.alight && far(c, from) <= REACH).sort((a, b) => far(a, from) - far(b, from))[0]
    const f = this.vehicle.forward
    this.aim = this.target ? { x: this.target.x, z: this.target.z } : { x: from.x + f.x * AHEAD, z: from.z + f.z * AHEAD }
    this.spraying = on && this.tank.level > 0
    this.soaked -= dt; this.dried -= dt
    if (on && !this.spraying && this.dried < 0) { this.dried = 4; this.emit('dry') }
    if (!this.spraying) return
    const out = Math.min(this.tank.level, FLOW * dt)
    this.tank.level -= out; this.poured += out
    if (this.tank.level < 20 && !this.warned) { this.warned = true; this.emit('low') }
    if (this.tank.level <= 0) this.tank.level = 0
    if (this.target) {
      this.target.heat -= out
      if (this.target.heat <= this.target.start / 2) this.target.damped = true
      if (this.target.heat <= 0) { this.target.heat = 0; this.target.done = true; this.emit('out', { call: this.target, at: { x: this.target.x, z: this.target.z } }) }
    } else if (this.soaked < 0) { // whoever is where it lands gets it
      const who = this.calls.flatMap(c => [...peopleOf(c).map(p => ({ p, who: 'person' as const })), ...c.cat && !c.done ? [{ p: c as Point, who: 'cat' as const }] : []]).find(o => far(o.p, this.aim) < 3)
      if (who) { this.soaked = 4; this.emit('wet', { who: who.who, at: who.p }) }
    }
  }

  /** Fires grow while nobody is pouring on them, and then they take what is next to them, and then there is nothing left. */
  private burn(dt: number) {
    for (const c of this.calls) {
      if (!c.alight || c.kind === 'cat' || c.damped || this.spraying && c === this.target || !this.running) continue
      const { fuse } = FIRES[c.kind]
      if (!c.spread) {
        c.heat += c.start * GROWS / fuse * dt
        if (c.heat >= c.start * (1 + GROWS)) { c.spread = true; c.heat = Math.min(MOST, c.heat + SPREAD); this.spoiled++; this.emit('spread', { call: c, at: nextTo(c) }) }
      } else if ((c.burn += dt / fuse) >= 1) {
        c.done = c.lost = true; c.heat = 0; this.lost++; this.emit('lost', { call: c, at: { x: c.x, z: c.z } })
        if (this.lost >= LOSSES) this.fail('That’s the second thing to burn right down. They’ve rung a proper brigade.')
      }
    }
  }

  private fill(level: number) { this.tank.level = Math.min(FULL, level); if (this.tank.level > 25) this.warned = false }
  /** Whatever happens where the truck has pulled up: water, or a ladder. */
  private serve(dt: number) {
    const v = this.vehicle, here = (p: Point, speed: number) => far(v.position, p) < RING && v.speed < speed
    this.filling = this.tank.level < FULL && HYDRANT_BAYS.some(p => here(p, 1.2))
    if (this.filling) {
      this.fill(this.tank.level + FILLS * dt)
      if (this.tank.level >= FULL) this.emit('full')
    }
    for (const c of this.calls) {
      if (!c.cat || c.done) continue
      c.settled -= dt
      // It can't abide the noise.
      if (this.siren && c.settled <= 0 && !c.ladder && far(v.position, c) < EARS) {
        c.tree ^= 1; c.place(); c.ladder = 0; c.settled = 6
        this.emit('bolt', { call: c, at: { x: c.x, z: c.z } })
        continue
      }
      if (here(c.bay, 0.6) && !this.siren) {
        c.ladder += dt / LADDER
        if (c.ladder >= 1) { c.ladder = 1; c.done = true; this.emit('rescued', { call: c, at: { x: c.x, z: c.z } }) }
      } else c.ladder = Math.max(0, c.ladder - dt * 1.5)
    }
  }
  private advance() {
    if (this.done || this.open.length) return
    if (++this.stage < this.def.stages.length) { const next = this.def.stages[this.stage].map(c => new Call(c)); this.calls.push(...next); this.emit('call', { call: next[0] }) }
    else { this.done = true; this.emit('done') }
  }
  private fail(why: string) { this.done = true; this.failed = why; this.spraying = this.filling = false; this.emit('fail') }
  /** Puts the truck back in the middle of the nearest clear spot, facing a way it can go. */
  recover(yaw = this.vehicle.yaw || 0) {
    const v = this.vehicle, ok = Number.isFinite(v.position.x), start = bayOf(STATION)
    const p = this.world.clearNear(ok ? v.position.x : start.x, ok ? v.position.z : start.z, 0, q => this.traffic.movers.every(m => apart(q.x, q.z, q.x, q.z, m.wall) > 4.2))
    const turn = (a: number) => Math.abs(angle(a - yaw)), ways = exits(tileAt(p.x, p.z)).map(headingOf)
    v.reset(p.x, p.z, ways.reduce((a, b) => turn(b) < turn(a) ? b : a, ways[0] ?? 0))
    this.tank.rest(); this.toppled = 0
  }
}
