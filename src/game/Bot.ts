import { DIRS, TILE } from '../world/County'
import { angle, apart, clamp } from '../world/Ground'
import { byRoad, centre, dirOf, exits, LANE, lane, route, tileAt } from '../world/World'
import type { Point, Tile } from '../world/World'
import { FIRES, HYDRANT_BAYS } from './Shift'
import type { Call, Controls, Goal, Shift } from './Shift'
import { FULL } from './Tank'

/** Drives a shift smoothly, sprays whatever is in reach and never touches the siren. It proves every shift can be finished, sets the par times and drives behind the title screen. */
export class Bot {
  private line: Point[] = []
  private corners: Point[] = []
  private goal = ''
  private i = 0
  private slow = 0
  private back = 0
  private steer = 0
  private filling = false
  private call?: Call
  private shift: Shift
  constructor(shift: Shift) { this.shift = shift }

  /** The call it has chosen, or a hydrant if there isn't the water for it. */
  private aim(): Goal | undefined {
    const s = this.shift, p = s.vehicle.position, open = s.open
    if (s.done || !open.length) return
    if (!this.call || this.call.done) this.call = open.map(c => ({ c, d: byRoad(p, c.bay) + (c.cat ? 60 : 0) })).sort((a, b) => a.d - b.d)[0].c
    const call = this.call, level = s.tank.level
    if (call.kind !== 'cat') {
      // Enough for this one, or for everything that is going, up to a tankful.
      const all = open.reduce((n, c) => n + c.heat, 0)
      if (level < Math.min(FULL - 5, call.heat + 5) && s.target !== call) this.filling = true
      if (this.filling && level >= Math.min(FULL - 1, Math.max(all + 15, FIRES[call.kind].water + 20))) this.filling = false
      if (level <= 0) this.filling = true
    } else this.filling = false
    if (this.filling) return { ...HYDRANT_BAYS.map(h => ({ h, d: byRoad(p, h) })).sort((a, b) => a.d - b.d)[0].h, kind: 'hydrant' }
    return { ...call.bay, kind: call.cat ? 'cat' : 'fire', call }
  }

  private drive(goal: Goal) {
    const { vehicle: v } = this.shift
    let from = tileAt(v.position.x, v.position.z)
    const facing = dirOf(v.yaw), to = tileAt(goal.x, goal.z)
    // From the next tile if it is too late to turn in this one.
    const step = [[1, 0], [0, 1], [-1, 0], [0, -1]][facing]
    for (let d = 5 - v.speed * 0.9; d < 0 && exits(from).includes(facing); d += TILE) from = [from[0] + step[0], from[1] + step[1]]
    const states: [Tile, number][] = route(from, to, facing) ?? route(from, to, exits(from)[0] ?? 0) ?? []
    this.line = lane(states, LANE); this.i = 0
    // Swing wide on its way round a left turn.
    states.forEach(([, into], i) => {
      const out = states[i + 1]?.[1]
      if (out === undefined || out !== (into + 3) % 4) return
      for (let k = -2; k < 8; k++) { const p = this.line[i * 6 + k], w = 1.2 * Math.sin(Math.PI * (k + 2.5) / 10); if (p) { p.x += (DIRS[into][0] - DIRS[out][0]) * w; p.z += (DIRS[into][1] - DIRS[out][1]) * w } }
    })
    // Stop on its own side of the road, clear of whatever is coming.
    const [u, w] = DIRS[states.at(-1)?.[1] ?? 0]
    this.line = [...this.line.filter(p => Math.hypot(p.x - goal.x, p.z - goal.z) > 6), { x: goal.x + w * 1.5, z: goal.z - u * 1.5 }]
    this.corners = states.flatMap(([t, into], i) => (i < states.length - 1 ? states[i + 1][1] !== into : !exits(t).includes(into)) ? [centre(t)] : []) // or a wall
  }

  input(dt: number): Controls {
    const s = this.shift, { vehicle: v, world } = s, p = v.position, target = this.aim()
    if (!target) return { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    const spray = s.target ? 1 : 0
    const goal = `${target.kind}${target.x},${target.z}`
    const from = (q: Point) => Math.hypot(q.x - p.x, q.z - p.z)
    if (goal !== this.goal || !this.line.length || from(this.line[this.i]) > 9) { this.goal = goal; this.drive(target) }
    while (this.i < this.line.length - 1 && from(this.line[this.i + 1]) <= from(this.line[this.i])) this.i++
    let k = this.i
    const look = 4.4 + v.speed * 0.3
    while (k < this.line.length - 1 && from(this.line[k]) < look) k++
    const aim = this.line[k] ?? target, yaw = v.yaw, error = from(aim) < 1.5 ? 0 : angle(Math.atan2(aim.x - p.x, aim.z - p.z) - yaw) // positive to the left
    const heavy = s.tank.level / FULL
    let want = 11.5 - heavy * 2
    const bend = 4.6 - heavy * 0.9, brakes = 3.2 - heavy
    for (const c of this.corners) {
      const ahead = (c.x - p.x) * Math.sin(yaw) + (c.z - p.z) * Math.cos(yaw)
      if (ahead > -3 && from(c) < 45) want = Math.min(want, Math.sqrt(bend ** 2 + brakes * Math.max(0, from(c) - 7)))
    }
    if (Math.abs(error) > 0.45) want = Math.min(want, bend)
    // Pulled up: at a hydrant or under a cat, or within reach of a fire with the hose going.
    const arrived = from(target) < 2.4 || target.kind === 'fire' && s.target === target.call && from(target) < 7
    if (from(target) < 32) want = Math.min(want, arrived ? 0 : Math.sqrt(brakes * Math.max(0.35, from(target) - 1.8)))
    else if (arrived) want = 0
    // Ease off past anything close ahead, in case it is about to pull across.
    let blocked = false
    for (const m of s.traffic.movers) {
      const dx = m.x - p.x, dz = m.z - p.z, on = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))
      if (on > 0 && on < 26 && side < 6.5) { want = Math.min(want, 5.5 + Math.max(0, on - 14) * 0.5); blocked ||= on < 11 }
    }
    for (let j = this.i, d = 0; j < this.line.length - 1 && d < 8 + v.speed * 2; j++) {
      const q = this.line[j]; d = from(q)
      if (d > 3 && world.movers.some(w => apart(q.x, q.z, q.x, q.z, w) < 1.7)) { want = Math.min(want, Math.sqrt(3 * Math.max(0, d - 7))); blocked = d < 9; break }
    }
    // Stuck against something: back up for a moment with the wheels turned the other way.
    const stopped = arrived || s.filling
    this.slow = v.speed < 0.4 && s.running && !stopped && want > (blocked ? -1 : 0.5) ? this.slow + dt : 0
    if (this.slow > (blocked ? 6 : 1.5)) { this.back = 2; this.slow = 0; this.goal = '' }
    // Too close to turn in to it: back up and have another go.
    if (Math.abs(error) > 1.1 && from(target) < 7 && from(target) > 2.4 && this.back <= 0 && !arrived) this.back = 1.2
    const wheel = clamp(-error * 2.2, -1, 1)
    this.steer += clamp(wheel - this.steer, -5 * dt, 5 * dt)
    if ((this.back -= dt) > 0) return { steer: Math.sign(error), throttle: 0, brake: 0.5, handbrake: 0, spray }
    // Setting off from a standstill: a dab of throttle, or the brake pedal would back it up.
    const speed = v.signedSpeed, still = !want && speed < 0.5
    return { steer: this.steer, throttle: speed < want ? clamp((want - speed) * 0.4, 0.14, 0.7) : 0, brake: !want && !still ? 0.5 : speed > want + 0.4 && speed > 0.8 ? clamp((speed - want) * (blocked ? 0.35 : 0.18), 0.07, blocked ? 0.8 : 0.4) : 0, handbrake: still ? 1 : 0, spray }
  }
}
