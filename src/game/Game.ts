import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Scene, SphereGeometry, Vector3, WebGLRenderer } from 'three'
import { CallView, TREE_TOP } from '../Blazes'
import { Haptics } from '../Haptics'
import { catMesh, ladder, Truck } from '../models'
import { PLOTS, spotOn, WOODS } from '../world/County'
import { Light } from '../world/Light'
import { dispose, Scenery } from '../world/Scenery'
import { Batch } from '../world/Shapes'
import { TrafficModel, vehicleMood } from '../world/Vehicles'
import { billed, UI, unlocked } from '../ui/UI'
import { Bot } from './Bot'
import { Overhead } from './Camera'
import { headlights, Puffs, SkidMarks } from './Effects'
import { Input } from './Input'
import { MOODS } from './Mood'
import { HYDRANT_BAYS, nextTo, REACH, RING, Call, SHIFTS, Shift } from './Shift'
import type { ShiftEvent, ShiftId } from './Shift'
import { Sound } from './Sound'
import { loadBest, loadMuted, saveBest, saveMuted } from './Storage'
import { FULL } from './Tank'

const STEP = 1 / 120, WHITE = 0xfff6e4, YELLOW = 0xffbe3d, INK = 0x24262c, DUST = 0xd8cdb8, RED = 0xdf3b30, BLUE = 0x4fb4ff, SPRAY = 0xbfe6ff
/** Milliseconds on, off, on… for a phone that can be felt. */
const FEEL = { hose: [30, 45], fill: [20, 60], bump: [90, 40, 60, 40], crash: [300, 50, 140, 60, 90, 70, 50], happy: [40, 60, 40, 60, 120, 40], glum: [200, 100] }
const PRAISE = ['“Mostly toast.” High praise.', '“That was tea, that was.”', '“I can still eat some of that.”', '“Lovely. Mostly toast.”']
const WET = { person: ['“I had a bath on Sunday.”', '“Do I look alight?”', '“Well, thank you.”'], cat: ['The cat will remember this.', 'The cat is not, and was not, on fire.'] }

/** A dashed ring on the road, with a dark edge so it shows on anything. */
function ring(radius: number, colour: number) {
  const g = new Batch(), n = Math.round(radius * 3) * 2, r = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d]
  for (const [tint, grow, y] of [[INK, 0.1, 0], [colour, 0, 0.012]]) for (let i = 0; i < n; i += 2) {
    const e = grow / radius, a = i / n * Math.PI * 2 - e, b = (i + 1.3) / n * Math.PI * 2 + e
    g.poly(tint, [r(a, radius - 0.42 - grow), r(b, radius - 0.42 - grow), r(b, radius + grow), r(a, radius + grow)], { y })
  }
  return new Mesh(g.geometry(), new MeshBasicMaterial({ vertexColors: true }))
}

const v3 = new Vector3(), ONE = new Vector3(1, 1, 1), FLAT = new Quaternion(), m4 = new Matrix4()
const DROPS = 70

/** The jet: a string of drops in an arc from the nozzle to where it lands. */
class Jet {
  readonly mesh = new InstancedMesh(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: SPRAY }), DROPS)
  constructor() { this.mesh.frustumCulled = false; this.mesh.count = 0 }
  update(from: Vector3, x: number, z: number, y: number, time: number, on: boolean) {
    this.mesh.count = on ? DROPS : 0
    if (!on) return
    const high = 1.5 + Math.hypot(x - from.x, z - from.z) * 0.16
    for (let i = 0; i < DROPS; i++) {
      const t = (i / DROPS + time * 1.9) % 1, spread = t * 0.55
      v3.set(from.x + (x - from.x) * t + Math.sin(i * 7.3) * spread, from.y + (y - from.y) * t + Math.sin(Math.PI * t) * high + Math.cos(i * 3.1) * spread * 0.5, from.z + (z - from.z) * t + Math.cos(i * 5.7) * spread)
      this.mesh.setMatrixAt(i, m4.compose(v3, FLAT, ONE.clone().multiplyScalar(0.16 + t * 0.2)))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** The arrow round the truck, the marker over where to go, the rings to stop in and how far the hose will reach. */
class Pointers {
  readonly root = new Group()
  private arrow = new Group()
  private marker = new Group()
  private hydrants = HYDRANT_BAYS.map(p => { const r = ring(RING, BLUE); r.position.set(p.x, 0.16, p.z); return r })
  private cats: Mesh[] = []
  private reach = ring(REACH, SPRAY)
  private mark = ring(2.6, YELLOW)
  private ladder = ring(RING - 0.7, YELLOW)
  private tint = new MeshBasicMaterial({ color: WHITE, depthTest: false, transparent: true })
  constructor() {
    const arrow = (grow: number): [number, number][] => [[0, 1.5 + grow * 1.5], [1.25 + grow * 1.3, -0.35 - grow * 0.4], [0.5 + grow, -0.35 - grow * 0.4], [0.5 + grow, -1.2 - grow], [-0.5 - grow, -1.2 - grow], [-0.5 - grow, -0.35 - grow * 0.4], [-1.25 - grow * 1.3, -0.35 - grow * 0.4]]
    const dark = new MeshBasicMaterial({ color: INK, depthTest: false, transparent: true })
    const outlined = new Mesh(new Batch().poly(INK, arrow(0.24)).geometry(), dark), face = new Mesh(new Batch().poly(WHITE, arrow(0)).geometry(), this.tint)
    outlined.renderOrder = 20; face.renderOrder = 21
    this.arrow.add(outlined, face)
    const cone = new Mesh(new Batch().cone(WHITE, 1, 1.5, { y: 1.5, rx: Math.PI }, 4).geometry(), this.tint), shell = new Mesh(new Batch().cone(INK, 1.32, 1.95, { y: 1.72, rx: Math.PI }, 4).geometry(), dark)
    shell.renderOrder = 18; cone.renderOrder = 19
    this.marker.add(shell, cone)
    const thin = this.reach.material as MeshBasicMaterial
    thin.transparent = true; thin.opacity = 0.35; thin.depthWrite = false
    this.root.add(this.arrow, this.marker, ...this.hydrants, this.reach, this.mark, this.ladder)
  }
  update(run: Shift, truck: Vector3, time: number, visible: boolean) {
    const t = run.goal, show = visible && !!t, pulse = 1 + Math.sin(time * 5) * 0.03
    const away = t ? Math.hypot(t.x - truck.x, t.z - truck.z) : 0
    this.marker.visible = show && away > 14
    this.arrow.visible = show && away > 20
    if (t) {
      const dx = (t.x - truck.x) / (away || 1), dz = (t.z - truck.z) / (away || 1), call = t.call
      this.tint.color.set(t.kind === 'hydrant' ? BLUE : t.kind === 'cat' ? WHITE : YELLOW)
      this.arrow.position.set(truck.x + dx * 7, 5.5, truck.z + dz * 7)
      this.arrow.rotation.y = Math.atan2(dx, dz); this.arrow.scale.setScalar(1.05 + Math.sin(time * 6) * 0.06)
      // Over the fire or the cat itself, not over the road.
      this.marker.position.set(call ? call.x : t.x, (call ? 8 : 5) + Math.abs(Math.sin(time * 4)) * 0.9, call ? call.z : t.z); this.marker.rotation.y = time * 2
    }
    for (const r of this.hydrants) { r.visible = visible; r.rotation.y = -time * 0.4; r.scale.setScalar(run.tank.level < 20 ? 1 + Math.sin(time * 7) * 0.08 : 1) }
    const cats = run.open.filter(c => c.cat)
    while (this.cats.length < cats.length) { const r = ring(RING, WHITE); this.cats.push(r); this.root.add(r) }
    this.cats.forEach((r, i) => { const c = cats[i]; r.visible = visible && !!c; if (c) { r.position.set(c.bay.x, 0.17, c.bay.z); r.rotation.y = -time * 0.4; r.scale.setScalar(pulse) } })
    const up = cats.find(c => c.ladder > 0)
    this.ladder.visible = visible && !!up
    if (up) { this.ladder.position.set(up.bay.x, 0.19, up.bay.z); this.ladder.scale.setScalar(1 - up.ladder * 0.6); this.ladder.rotation.y = time * 3 }
    const nozzle = run.nozzle
    this.reach.visible = visible && (run.spraying || run.calls.some(c => c.alight && Math.hypot(c.x - nozzle.x, c.z - nozzle.z) < REACH + 12))
    this.reach.position.set(nozzle.x, 0.13, nozzle.z)
    this.mark.visible = visible && !!run.target
    if (run.target) { this.mark.position.set(run.target.x, 0.2, run.target.z); this.mark.rotation.y = time * 2; this.mark.scale.setScalar(pulse) }
  }
}

type Mode = 'title' | 'playing' | 'paused' | 'chart' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  run!: Shift
  mode: Mode = 'title'
  private scene = new Scene()
  private view = new Overhead()
  private light: Light
  private scenery?: Scenery
  private truck = new Truck()
  private beams = headlights()
  private pointers = new Pointers()
  private skids = new SkidMarks()
  private puffs = new Puffs()
  private jet = new Jet()
  private cats: ReturnType<typeof catMesh>[] = []
  private rescue = ladder(1)
  /** One for each call of the shift, in order. */
  private views: CallView[] = []
  private traffic: TrafficModel[] = []
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private bot?: Bot
  private index = 0
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private praised = 0
  private wet = 0
  private told = new Set<string>()
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    this.scene.add(this.truck.root, this.pointers.root, this.beams, this.skids.mesh, this.puffs.mesh, this.jet.mesh, this.rescue)
    const { signal } = this.controller
    this.ui = new UI(parent, this.input, {
      start: i => this.start(i), resume: () => this.pause(), restart: () => this.start(this.index), menu: () => this.title(), pause: () => this.pause(), mute: () => this.mute(), preview: i => this.mood(SHIFTS[i].id),
      map: () => this.map(),
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(...this.ui.root.querySelectorAll<HTMLElement>('.pad, .stick'))
    this.ui.root.querySelectorAll<HTMLElement>('.big, .tools button').forEach(b => this.haptics.button(b))
    const sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Tapping the road sounds the horn.
    canvas.addEventListener('pointerdown', e => { if (this.mode === 'playing') this.input.press('horn', 'tap' + e.pointerId) }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) canvas.addEventListener(type, e => this.input.release('horn', 'tap' + e.pointerId), { signal })
    // Sound needs a tap or key press first, which ?shift= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
    this.draw()
  }
  private get aside() { return this.mode === 'title' ? this.canvas.clientWidth > this.canvas.clientHeight ? 0.2 : 0.0001 : 0 }
  private wake() {
    try { this.sound ??= new Sound(this.muted); this.sound.setActive(true) } catch { /* sound is optional */ }
  }
  /** The truck's headlamps. They come on by themselves after dark, and L switches them. */
  private lights(on: boolean) { this.beams.visible = on; this.truck.lights(on) }
  private mood(id: ShiftId) {
    const { light, weather } = MOODS[id]
    this.light.set(light); this.scenery?.mood(light, weather); vehicleMood(light.glow * 0.7)
    document.body.dataset.mood = id
    this.lights(light.glow > 0.3)
    this.beams.material.opacity = id === 'christmas' ? 0.4 : 0.85 // snow is bright already
  }
  private load(run: Shift) {
    this.run = run
    if (this.scenery) { this.scenery.root.removeFromParent(); dispose(this.scenery.root) }
    this.scenery = new Scenery(run.world)
    for (const t of this.traffic) t.root.removeFromParent()
    this.traffic = []
    for (const v of this.views) { v.root.removeFromParent(); dispose(v.root) }
    this.views = run.def.stages.flat().map(def => {
      const site = (name: keyof typeof PLOTS) => ({ ...spotOn(PLOTS[name], 1.8), wood: PLOTS[name].col >= WOODS })
      const view = new CallView(def, def.kind === 'cat' ? [site(def.at), site(def.alt)] : [])
      if (def.kind !== 'cat') { const p = nextTo(new Call(def)); view.ready(p.x, p.z, PLOTS[def.at].col >= WOODS) }
      return view
    })
    for (const c of this.cats) c.removeFromParent(); this.cats = []
    this.scene.add(this.scenery.root, ...this.views.map(v => v.root))
    this.skids.clear(); this.ui.fresh(); this.told.clear()
    this.accumulator = 0; this.ending = 0; this.last = performance.now()
    this.input.clear(); this.haptics.stop()
    this.mood(run.def.id)
    this.calls()
  }
  /** Sets out any calls that have come in. */
  private calls() { this.run.calls.forEach((c, i) => { if (!this.views[i].call) this.views[i].begin(c, i + this.index) }) }
  title() { this.mode = 'title'; this.sound?.setActive(false); this.demo(); this.ui.title() }
  /** The bot works the latest shift behind the title, over and over, but never Christmas: the pictures of this screen aren't. `i` picks one. */
  demo(i = Math.max(0, SHIFTS.findLastIndex((s, i) => unlocked(i) && s.id !== 'christmas'))) {
    this.load(new Shift(SHIFTS[i])); this.bot = new Bot(this.run)
    // Skip to somewhere with something alight.
    for (let t = 0; t < 40 && !(this.run.target && this.run.vehicle.speed > 2); t += STEP) this.run.step(STEP, this.bot.input(STEP))
    this.run.events = []
    this.calls()
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
  }
  start(i: number) {
    this.mode = 'playing'; this.index = i; this.bot = undefined
    this.wake(); this.sound?.play('tap')
    this.load(new Shift(SHIFTS[i])); this.ui.play(this.run)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true)
    this.later(0.5)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(this.index); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'paused' || this.mode === 'chart') this.resume()
    this.input.clear()
  }
  private resume() { this.mode = 'playing'; this.ui.play(this.run); this.sound?.setActive(true); this.last = performance.now() }
  /** The map of the county. The clocks stop while you look. */
  map() {
    if (this.mode === 'playing') { this.mode = 'chart'; this.ui.chart(this.run); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'chart') this.resume()
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says what has just come in, with how to do it the first time. */
  private brief() {
    const s = this.run, calls = s.open, touch = document.body.classList.contains('touch')
    const first = (id: string) => !this.told.has(id) && !!this.told.add(id)
    const cat = calls.find(c => c.cat), hose = touch ? 'Hold Spray' : 'Hold Space'
    if (cat && first('cat')) this.ui.toast('Cat up a tree. Stop in the ring and hold still. No siren: it hates it')
    else if (s.index === 0 && first('hose')) this.ui.toast(`A bin’s alight. Drive near it. ${hose} to spray`)
    else if (s.def.id === 'camp' && first('siren')) this.ui.toast(`${touch ? 'The siren button' : 'E for the siren'}. Traffic pulls over. Somewhere`)
    else this.ui.toast(calls.length > 1 ? `${calls.length} calls: ${calls.map(c => c.name.toLowerCase()).join(' and ')}` : `${calls[0].name} ${calls[0].cat ? 'up a tree' : 'alight'}`)
  }
  /** Gives the last thing that was said time to be read before the next. */
  private later(seconds: number) { const s = this.run, stage = s.stage; setTimeout(() => { if (this.run === s && s.stage === stage && this.mode === 'playing' && !s.done) this.brief() }, seconds * 1000) }
  private finish() {
    const s = this.run, { def, time } = s, ok = !s.failed
    const stars = [ok, ok && time <= def.par, ok && s.unspoilt]
    const saved = ok ? saveBest(def.id, time, stars) : { best: loadBest(def.id), record: false }
    this.mode = 'results'
    this.ui.results(this.index, s, stars, saved.best, saved.record, i => this.sound?.play('star', i))
    this.input.clear(); this.haptics.stop()
  }

  private react(e: ShiftEvent) {
    const s = this.run, quiet = this.mode === 'title', { x, z } = e.at, near = Math.max(0, 1 - Math.hypot(x - s.vehicle.position.x, z - s.vehicle.position.z) / 70)
    const say = (text: string, warn = false) => { if (!quiet) this.ui.toast(text, warn) }, sound = (...a: Parameters<Sound['play']>) => { if (!quiet) this.sound?.play(...a) }
    const feel = (p: number[]) => { if (!quiet) this.haptics.play(p) }, shake = (n: number) => { if (!quiet) this.view.shake(n) }
    const view = e.call && this.views[s.calls.indexOf(e.call)]
    switch (e.type) {
      case 'call': this.calls(); this.later(2.8); break
      case 'out':
        view!.rejoice(); this.puffs.burst(x, 2, z, [0xf2f4f6, 0xd8dde2, YELLOW], 30, 0.5, 6, 3); sound('sizzle'); sound('happy'); feel(FEEL.happy)
        say(e.call!.spread ? '“Toast. Mostly.”' : PRAISE[this.praised++ % PRAISE.length]); break
      case 'spread': this.puffs.burst(x, 1.5, z, [0xff6a1a, YELLOW, 0x3a3638], 26, 0.45, 6); sound('warn'); feel(FEEL.glum); shake(0.5); say(`The ${e.call!.name.toLowerCase()} has taken the ${e.call!.site.col >= WOODS ? 'tree' : 'hedge'}!`, true); break
      case 'lost': this.puffs.burst(x, 1.5, z, [0x3a3638, 0x77716e], 30, 0.6, 5); sound('glum'); feel(FEEL.glum); say(`Too late for the ${e.call!.name.toLowerCase()}. All toast`, true); break
      case 'bolt': this.puffs.burst(x, 4, z, [0x5f7a3d, 0x7f9a4c, WHITE], 16, 0.3, 5); sound('miaow'); say('The cat has moved tree. It didn’t care for the siren', true); break
      case 'rescued': view!.rejoice(); sound('miaow'); sound('happy'); feel(FEEL.happy); this.puffs.burst(x, 3, z, [YELLOW, WHITE, RED], 20, 0.22, 6); say('Cat down. Not one word of thanks'); break
      case 'full': sound('load', 6); say('Tank full. Mind how it sloshes'); break
      case 'low': sound('warn'); say('Nearly dry. Fill up in a blue ring', true); break
      case 'dry': sound('tap'); say('Empty. Fill up in a blue ring', true); break
      case 'wet':
        this.puffs.burst(x, 1.6, z, [SPRAY, WHITE], 14, 0.25, 4)
        if (e.who === 'cat') sound('miaow'); say(WET[e.who!][this.wet++ % WET[e.who!].length]); break
      case 'bill':
        this.puffs.burst(x, 1, z, e.bill === 'lamp' ? [0x8f949c, 0xffe3a6] : e.bill === 'gnome' ? [RED, 0x3f7fc1, WHITE] : [0xf07a22, WHITE], e.bill === 'cone' ? 6 : 16, 0.22, 6)
        sound(e.bill === 'lamp' ? 'felled' : 'knock'); feel(FEEL.bump); shake(e.bill === 'cone' ? 0.15 : 0.5)
        say(billed(e.bill!), true); break
      case 'bump': sound('bump', e.power, near); if (e.power! > 2) { feel(e.power! > 5 ? FEEL.crash : FEEL.bump); shake(e.power! * 0.09) } break
      case 'honk': sound('honk', 1, near); break
      case 'done': this.puffs.burst(x, 2, z, [YELLOW, WHITE, 0x4fb0c9, RED], 40, 0.28, 11); sound('done'); this.ending = 3.4; break
      case 'fail': say(s.failed, true); sound('fail'); this.ending = 2.8; break
    }
  }
  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('map')) this.map()
    if (this.input.consume('pause')) this.pause()
    if (this.mode === 'paused' || this.mode === 'chart' || document.hidden) return
    if (this.input.consume('lights') && this.mode === 'playing') { this.lights(!this.beams.visible); this.sound?.play('tap') }
    if (this.input.consume('siren') && this.mode === 'playing') { this.run.toggleSiren(); this.sound?.play('tap') }
    if (this.input.consume('reset') && this.mode === 'playing') { this.run.recover(); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true) }
    const s = this.run, v = s.vehicle
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) {
      this.input.update(STEP, v.yaw)
      s.step(STEP, this.bot ? this.bot.input(STEP) : this.input)
      this.accumulator -= STEP
    }
    for (const e of s.events.splice(0)) this.react(e)
    this.calls()

    const at = this.truck.root.position
    this.truck.update(v, this.accumulator / STEP, dt, s.tank.level / FULL, s.siren, this.time)
    // The hose turns to where it is pointing.
    this.truck.nozzle.rotation.y = Math.atan2(s.aim.x - s.nozzle.x, s.aim.z - s.nozzle.z) - v.yaw
    this.truck.root.updateMatrixWorld()
    const from = this.truck.nozzle.getWorldPosition(new Vector3())
    this.jet.update(from, s.aim.x, s.aim.z, s.target ? 1.6 : 0.2, this.time, s.spraying)
    if (s.spraying && Math.random() < dt * 30) this.puffs.add(s.aim.x + (Math.random() - 0.5) * 2, s.target ? 1.6 : 0.3, s.aim.z + (Math.random() - 0.5) * 2, SPRAY, 0.2 + Math.random() * 0.2, 0.4, 0, 1.2, 0)
    this.beams.position.set(at.x, 0, at.z); this.beams.rotation.y = v.yaw
    this.scenery!.update(dt, this.view.focus, this.view.reach)
    for (const view of this.views) view.update(dt, this.time, this.puffs, !!view.call && Math.hypot(view.call.x - this.view.focus.x, view.call.z - this.view.focus.z) < this.view.reach + 20)
    s.traffic.movers.forEach((m, i) => {
      if (!this.traffic[i]) this.scene.add((this.traffic[i] = new TrafficModel(m)).root)
      this.traffic[i].update(m, dt)
    })
    this.moggies(from)
    this.skids.update(v)
    this.smoke(dt)
    this.puffs.update(dt)
    this.view.update(v, at, dt, this.aside)
    this.pointers.update(s, at, this.time, this.mode === 'playing')
    if (this.mode === 'playing') {
      this.sound?.update(v, this.input.throttle, this.input.isHeld('horn'), Math.hypot(v.slop.x, v.slop.z) * s.tank.level / FULL, s.siren, s.spraying)
      this.haptics.loop(s.spraying ? FEEL.hose : s.filling ? FEEL.fill : undefined)
      this.ui.update(s)
      if (s.done && (this.ending -= dt) <= 0) this.finish()
    } else this.sound?.update(v, 0, false, 0)
    if (this.mode === 'title' && s.done && (this.ending -= dt) <= 0) this.demo()
    this.draw()
    this.adapt(raw)
  }
  /** Each cat: up its tree, on the ladder, or down with its owner. And the ladder that goes up to it. */
  private moggies(truck: Vector3) {
    const s = this.run
    let n = 0
    this.rescue.visible = false; this.truck.stowed.visible = true
    for (const c of s.calls) {
      if (!c.cat) continue
      let cat = this.cats[n]
      if (!cat) this.scene.add(cat = this.cats[n] = catMesh())
      n++
      cat.visible = true
      const top = new Vector3(c.x, TREE_TOP, c.z + 1.7)
      if (c.done) { const p = spotOn(c.site, 3.4, -1.4); cat.position.set(p.x, 0, p.z); cat.rotation.y = 0; continue }
      cat.position.copy(top); cat.position.y += Math.sin(this.time * 2 + n) * 0.05
      cat.rotation.y = Math.atan2(truck.x - c.x, truck.z - c.z)
      if (c.ladder <= 0) continue
      // Up goes the ladder, and down comes the cat.
      this.truck.stowed.visible = false; this.rescue.visible = true
      const foot = new Vector3(truck.x, 2.6, truck.z), out = Math.min(1, c.ladder / 0.6)
      this.rescue.position.copy(foot); this.rescue.lookAt(top); this.rescue.scale.set(1.5, 1.5, foot.distanceTo(top) * out)
      if (c.ladder > 0.65) cat.position.lerpVectors(top, foot, (c.ladder - 0.65) / 0.35 * 0.85)
    }
    for (; n < this.cats.length; n++) this.cats[n].visible = false
  }
  private smoke(dt: number) {
    const v = this.run.vehicle, f = v.forward, { x, z } = v.position
    v.wheels.forEach((w, i) => {
      const side = i % 2 ? 1 : -1, grass = w.surface.drag > 1
      if ((w.skid > 0.25 || grass && v.speed > 3) && w.grounded && Math.random() < dt * 20) this.puffs.add(w.point.x, 0.2, w.point.z, grass ? 0x7d6a42 : DUST, 0.25 + Math.random() * 0.3, 0.6, v.velocity.x * 0.18 + side * f.z * 0.6, 0.7, v.velocity.z * 0.18 - side * f.x * 0.6)
    })
    if (this.input.throttle && this.mode === 'playing' && Math.random() < dt * 8) this.puffs.add(x - f.x * 3.9, 0.9, z - f.z * 3.9, 0x8d8a88, 0.18 + Math.random() * 0.14, 0.7, 0, 1.2, 0)
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() } // not resize(), which makes the camera jump
  }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); if (this.scenery) dispose(this.scenery.root); this.renderer.dispose(); this.ui.root.remove() }
}
