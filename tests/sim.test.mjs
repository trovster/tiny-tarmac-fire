import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'

const { server, result: [C, W, S, { Bot }, T, { Vehicle }, Store, { Traffic }, { Hose, thrown }, P] } = await modules(['world/County', 'world/World', 'game/Shift', 'game/Bot', 'game/Tank', 'game/Vehicle', 'game/Storage', 'world/Traffic', 'game/Hose', 'game/Pool'])
after(() => server.close())
const DT = 1 / 120, idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }, hold = { ...idle, handbrake: 1 }
/** A shift of these calls and nothing else, with nobody about. */
const shift = (...calls) => new S.Shift({ id: 'bins', name: '', stages: [calls], traffic: 0, seed: 1, tank: 100, par: 99 })
const wait = (s, seconds, input = hold) => { s.running = true; for (let t = 0; t < seconds; t += DT) s.step(DT, input) }
const park = (s, p, yaw = Math.PI / 2) => { s.vehicle.reset(p.x, p.z, yaw); s.tank.rest() }
const events = s => s.events.splice(0).map(e => e.type)
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const calls = def => def.stages.flat()

test('map: every call and hydrant can be driven to, and every plot is used by some shift', () => {
  assert(C.MAP.every(r => r.length === C.COLS) && C.MAP.length === C.ROWS)
  const from = C.bayOf(C.STATION), start = W.tileAt(from.x, from.z)
  for (const at of [...Object.values(C.PLOTS), ...C.HYDRANTS, C.STATION]) {
    const p = at === C.STATION || 'face' in at && Object.values(C.PLOTS).includes(at) ? C.bayOf(at) : { x: at.col * C.TILE, z: at.row * C.TILE }
    const to = W.tileAt(p.x, p.z)
    assert(W.open(...to), `${at.col},${at.row} isn't on a road`)
    assert(W.route(start, to, 1), `no way to ${at.col},${at.row}`)
  }
  const used = new Set(S.SHIFTS.flatMap(calls).flatMap(c => [c.at, c.alt]).filter(Boolean))
  assert.deepEqual([...used].sort(), Object.keys(C.PLOTS).sort())
})
test('shifts: five, short names, the jobs introduced one at a time, town and forest, Christmas last', () => {
  assert.equal(S.SHIFTS.length, 5)
  assert(S.SHIFTS.every(s => s.name.length <= 13))
  const kinds = S.SHIFTS.map(s => new Set(calls(s).map(c => c.kind)))
  assert(!kinds[0].has('campfire') && !kinds[0].has('cat'))
  assert(kinds[1].has('campfire') && !kinds[1].has('cat'))
  assert(kinds[2].has('cat'))
  assert(kinds[4].has('pudding') && kinds[4].has('tree') && kinds[4].has('brazier'))
  assert.equal(S.SHIFTS.at(-1).id, 'christmas')
  assert.deepEqual([...new Set(S.SHIFTS.flatMap(calls).map(c => C.regionAt(C.PLOTS[c.at].col)))].sort(), ['forest', 'town'])
})
test('water: no fire ever needs more than the tank holds', () => {
  assert(S.MOST < T.FULL)
  for (const f of Object.values(S.FIRES)) assert(f.water < S.MOST)
})

test('hose: it finds the fire by itself, uses water, and puts it out', () => {
  const s = shift({ kind: 'bin', at: 'chippy' })
  park(s, s.calls[0].bay)
  wait(s, 3, { ...hold, spray: 1 })
  assert(s.calls[0].done && s.done && !s.failed)
  assert(s.tank.level < 85 && s.tank.level > 70)
  assert(events(s).includes('out'))
})
test('hose: an empty tank pours nothing, and the next stop is a hydrant', () => {
  const s = shift({ kind: 'bin', at: 'chippy' })
  park(s, s.calls[0].bay); s.tank.level = 0
  wait(s, 2, { ...hold, spray: 1 })
  assert(!s.calls[0].done && s.goal.kind === 'hydrant' && events(s).includes('dry'))
})
test('fire: left alone it grows, takes what is next to it, and burns right down; two of those end the shift', () => {
  const s = shift({ kind: 'bin', at: 'chippy' }, { kind: 'barbecue', at: 'vicarage' })
  const [a] = s.calls, { fuse } = S.FIRES.bin
  wait(s, fuse * 0.5); assert(a.heat > a.start && !a.spread)
  wait(s, fuse * 0.6); assert(a.spread && !a.lost && s.spoiled >= 1 && events(s).includes('spread'))
  wait(s, fuse * 1.2)
  assert(s.lost === 2 && s.failed && !s.unspoilt)
})
test('fire: one that has had half its water stays beaten, so the job never gets longer again', () => {
  const s = shift({ kind: 'bonfire', at: 'chippy' })
  const [c] = s.calls
  park(s, c.bay); wait(s, c.start / S.FLOW * 0.6, { ...hold, spray: 1 })
  const left = c.heat
  park(s, C.bayOf(C.STATION)); wait(s, S.FIRES.bonfire.fuse * 3)
  assert(c.damped && !c.done && !c.spread && c.heat === left)
})
test('cat: once the ladder is going up, a siren no longer shifts it', () => {
  const s = shift({ kind: 'cat', at: 'nan', alt: 'clerk' })
  const c = s.calls[0]
  park(s, c.bay); wait(s, 1); s.toggleSiren(); wait(s, 0.1)
  assert.equal(c.tree, 0)
})
test('nothing stands in a traffic lane', () => {
  for (const t of W.tiles) for (const d of W.exits(t)) {
    if (!W.exits(t).includes((d + 2) % 4)) continue
    const [dx, dz] = C.DIRS[d]
    for (let u = -4; u <= 5; u++) { const p = { x: t[0] * 10 + dx * u + dz * 1.6, z: t[1] * 10 + dz * u - dx * 1.6 }; assert(W.room(p, p) >= 1.5, `${p.x},${p.z}`) }
  }
})
test('hydrant: it fills while the truck waits, and leaving early keeps what it has', () => {
  const s = shift({ kind: 'bin', at: 'chippy' })
  s.tank.level = 10; park(s, S.HYDRANT_BAYS[0]); wait(s, 2)
  assert(s.filling && s.tank.level > 40 && s.tank.level < 70)
  const had = s.tank.level
  park(s, C.bayOf(C.STATION)); wait(s, 2)
  assert.equal(s.tank.level, had)
})

test('cat: holding still in the ring brings it down; driving through does not', () => {
  const s = shift({ kind: 'cat', at: 'nan', alt: 'clerk' })
  const c = s.calls[0]
  park(s, c.bay); wait(s, S.LADDER * 0.5); assert(c.ladder > 0.4 && !c.done)
  park(s, { x: c.bay.x + 12, z: c.bay.z }); wait(s, 2); assert.equal(c.ladder, 0)
  park(s, c.bay); wait(s, S.LADDER + 0.3)
  assert(c.done && events(s).includes('rescued'))
})
test('siren: it sends the cat to its other tree, and no ladder goes up while it wails', () => {
  const s = shift({ kind: 'cat', at: 'nan', alt: 'clerk' })
  const c = s.calls[0], first = { x: c.x, z: c.z }
  s.toggleSiren(); park(s, c.bay); wait(s, 0.1)
  assert(far(c, first) > 30 && c.tree === 1 && events(s).includes('bolt'))
  park(s, c.bay); wait(s, 5); assert(!c.done)
})

/** Flat out in a straight line, then everything on the brakes: how far it takes to stop. */
function stopping(level) {
  const s = shift({ kind: 'bin', at: 'chippy' })
  park(s, { x: 20, z: 180 }); s.tank.level = level
  for (let t = 0; s.vehicle.speed < 9 && t < 12; t += DT) s.step(DT, { ...idle, throttle: 1 })
  const p = s.vehicle.position.clone(), speed = s.vehicle.speed
  let t = 0
  for (; s.vehicle.speed > 0.5 && t < 20; t += DT) s.step(DT, { ...idle, brake: 1 })
  return { far: far(p, s.vehicle.position), speed }
}
test('twist: a full tank takes longer to stop than an empty one, and slops about', () => {
  const full = stopping(100), empty = stopping(0)
  assert(Math.abs(empty.speed - full.speed) < 0.2)
  assert(full.far > empty.far * 1.1, `full ${full.far.toFixed(1)}m, empty ${empty.far.toFixed(1)}m`)
  const v = new Vehicle(), tank = new T.Tank(100)
  v.reset(100, 100, 0)
  tank.step(DT, v); v.velocity.z = 8; tank.step(DT, v)
  for (let t = 0; t < 0.3; t += DT) tank.step(DT, v)
  assert(tank.z < -0.05, 'setting off, it goes to the back')
})
test('pool: it piles up at the back, runs to the front, and settles flat, with none of it lost', () => {
  const v = new Vehicle(), pool = new P.Pool(1.14, 3.95), rows = pool.depth.length / 20, FRAME = 1 / 60
  const end = front => { let sum = 0; for (let k = 0; k < 20 * 6; k++) sum += pool.depth[front ? k + 20 * (rows - 6) : k]; return sum / 120 }
  const drive = (seconds, push) => {
    for (let t = 0; t < seconds; t += FRAME) {
      v.velocity.z += push * FRAME; pool.update(0.4, v.velocity, v.rotation, FRAME)
      assert(Math.abs(pool.mean - 0.4 * P.DEEP) < 1e-3, `${pool.mean} deep`)
      assert(pool.depth.every(d => d >= -1e-5 && d <= P.BRIM + 1e-4), 'over the top, or less than nothing')
    }
  }
  v.reset(100, 100, 0); drive(0.6, 6)
  assert(end(false) > end(true) * 1.5, `setting off: ${end(false)} at the back, ${end(true)} at the front`)
  drive(0.8, -9)
  assert(end(true) > end(false) * 1.5, `braking: ${end(true)} at the front, ${end(false)} at the back`)
  v.velocity.set(0, 0, 0); drive(12, 0)
  assert(Math.max(...pool.depth) - Math.min(...pool.depth) < 0.03, 'still going')
  pool.update(0, v.velocity, v.rotation, FRAME); assert(pool.mean < 1e-6)
})
test('twist: a full tank runs wider in the same bend', () => {
  const turn = level => {
    const s = shift({ kind: 'bin', at: 'chippy' })
    park(s, { x: 40, z: 180 }); s.tank.level = level
    wait(s, 2.5, { ...idle, throttle: 1 })
    const yaw = s.vehicle.yaw
    wait(s, 1, { ...idle, throttle: 0.5, steer: 1 })
    return Math.abs(Math.atan2(Math.sin(s.vehicle.yaw - yaw), Math.cos(s.vehicle.yaw - yaw)))
  }
  assert(turn(0) > turn(100) * 1.05, `${turn(0)} vs ${turn(100)}`)
})

test('traffic: the siren makes it pull over, and it carries on even if the siren never stops', () => {
  const traffic = new Traffic(1, 300, 200), [car] = traffic.movers
  const behind = () => ({ position: car.path.at(car.s - 10), yaw: car.yaw, speed: 5 })
  for (let t = 0; t < 2; t += DT) traffic.step(DT, behind())
  const truck = behind()
  let stopped = false, most = 0
  for (let t = 0; t < 6; t += DT) { traffic.step(DT, truck, true); stopped ||= car.v < 0.2; most = Math.max(most, car.over, Math.abs(car.skew)) }
  assert(stopped && most > 0.4, 'it got out of the way, or froze where it was')
  const away = { position: { x: 300, z: 200 }, yaw: 0, speed: 0 }
  let moved = false
  for (let t = 0; t < 12; t += DT) { traffic.step(DT, away, true); moved ||= car.v > 3 }
  assert(moved, 'and set off again')
})
test('traffic: a car met nose to nose backs off, however long the truck stands there', () => {
  const traffic = new Traffic(1, 300, 200), [car] = traffic.movers
  const facing = car.path.at(car.s + 12), truck = { position: { x: facing.x, z: facing.z }, yaw: car.yaw + Math.PI, speed: 0 }
  const gap = () => Math.hypot(car.x - facing.x, car.z - facing.z)
  let nearest = Infinity, after = 0
  for (let t = 0; t < 14 * 120; t++) { traffic.step(DT, truck); if (gap() < nearest) { nearest = gap(); after = 0 } after = Math.max(after, gap()) }
  assert(nearest < 10, 'it came up to the truck'); assert(after > nearest + 8, 'and went back')
})

test('storage: the best time and every star earned are kept, under this game’s own keys', () => {
  const kept = new Map()
  globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }
  Store.saveBest('bins', 100, [true, true, false])
  const { best, record } = Store.saveBest('bins', 90, [true, false, true])
  assert(record); assert.equal(best.time, 90); assert.deepEqual(best.stars, [true, true, true])
  assert([...kept.keys()].every(k => k.startsWith('tt-fire:')))
  delete globalThis.localStorage
})

for (const def of S.SHIFTS) test(`bot: ${def.name}, inside par with nothing spoilt`, () => {
  const s = new S.Shift(def), bot = new Bot(s)
  for (let t = 0; t < 600 && !s.done; t += DT) { s.step(DT, bot.input(DT)); s.events.length = 0 }
  assert(s.done && !s.failed, s.failed || 'unfinished')
  assert(s.unspoilt, `spoiled ${s.spoiled}, owed ${s.owed}`)
  assert(s.time <= def.par, `${s.time.toFixed(1)}s over ${def.par}`)
})

test('hose: the water lands where it is pointed, and the last of it falls when it is turned off', () => {
  const from = { x: 3, y: 4, z: -2 }
  for (const to of [{ x: 12, y: 1.6, z: 6 }, { x: 3, y: 0.1, z: -3 }, { x: -10, y: 0.1, z: 2 }]) {
    const v = thrown(from, to), at = { x: from.x + v.x * v.time, z: from.z + v.z * v.time }
    assert(far(at, to) < 1e-9 && Math.abs(from.y + v.y * v.time - 21 * v.time ** 2 / 2 - to.y) < 1e-9)
  }
  const hose = new Hose(), to = { x: 15, y: 0.1, z: -2 }
  for (let t = 0; t < 3; t += 1 / 60) hose.update(from, to, true, true, 1 / 60)
  assert(hose.flying && far(hose.aim, to) < 0.01)
  hose.update(from, to, true, true, 0.5) // a slow frame
  for (let t = 0; t < 1.2; t += 1 / 60) hose.update(from, to, false, true, 1 / 60)
  assert(!hose.flying)
})
