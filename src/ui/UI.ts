import { STATION, streetAt, streetOf, TILE } from '../world/County'
import { drawChart } from '../world/Chart'
import { tileAt } from '../world/World'
import { icons } from '../game/icons'
import type { Control, Input } from '../game/Input'
import { BILLS, MOST, SHIFTS } from '../game/Shift'
import type { Bill, Call, Shift } from '../game/Shift'
import { loadBest, loadSteering, saveSteering } from '../game/Storage'
import type { Best, Steering } from '../game/Storage'
import { LOGO } from './logo'

export const clockTime = (s: number) => { const t = Math.floor(s * 10 + 1e-6); return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}` }
const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
export const billed = (b: Bill) => `${BILLS[b].why}: −${pounds(BILLS[b].cost)}`
/** ?unlock opens every shift. Never saved. */
export const unlocked = (i: number) => i === 0 || new URLSearchParams(globalThis.location?.search).has('unlock') || !!loadBest(SHIFTS[i - 1].id)
const BREAKS = ['Put the kettle on', 'Toasting marshmallows', 'Cat’s tea break', 'Sparklers down', 'Mince pie']
export interface Actions { start(i: number): void; resume(): void; restart(): void; menu(): void; pause(): void; mute(): void; preview(i: number): void; map(): void }

function chart(canvas: HTMLCanvasElement, t: number, names: boolean, shift: Shift) {
  const v = shift.vehicle
  drawChart(canvas, t, names, { x: v.position.x, z: v.position.z, yaw: v.yaw }, shift.open.map(c => ({ x: c.x, z: c.z, name: c.name, cat: c.cat })))
}
const starRow = (stars: boolean[]) => `<span class="stars" aria-label="${stars.filter(Boolean).length} of 3 stars">${stars.map(s => `<i class="${s ? 'on' : ''}">${icons.star}</i>`).join('')}</span>`
const pad = (control: Control, label: string, icon: string, text = '') => `<button class="pad ${control}" data-control="${control}" aria-label="${label}">${icon}${text && `<span>${text}</span>`}</button>`

export class UI {
  readonly root = document.createElement('div')
  private $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!
  private street = ''
  private toastTimer = 0
  private drawn = 0
  private steering: Steering = loadSteering()

  private actions: Actions
  constructor(parent: HTMLElement, input: Input, actions: Actions) {
    this.actions = actions
    this.root.className = 'ui'
    this.root.innerHTML = `
      <section class="title" aria-label="Title screen">
        <div class="lockup">${LOGO}</div>
        <div class="levels"></div>
        <p class="keys"><span><kbd>← → ↑ ↓</kbd> or <kbd>WASD</kbd> Drive</span><span><kbd>Space</kbd> Handbrake</span><span><kbd>H</kbd> Horn</span><span><kbd>L</kbd> Lights</span><span><kbd>R</kbd> Reset</span><span><kbd>E</kbd> Spray</span><span><kbd>F</kbd> Siren</span><span><kbd>N</kbd> Map</span></p>
      </section>
      <section class="hud" aria-label="Shift">
        <div class="card time"><b>0:00.0</b><span class="bill"></span></div>
        <div class="order">
          <div class="card water"><span>${icons.water}</span><i class="meter"><i></i></i><b></b></div>
          <ul class="calls"></ul>
        </div>
        <button class="sign" aria-label="Open the map"></button>
        <button class="mini" aria-label="Open the map"><canvas width="248" height="168"></canvas></button>
        <div class="toast" role="status" aria-live="polite"></div>
      </section>
      <nav class="tools" aria-label="Game controls"><button class="map" aria-label="Map">${icons.map}</button><button class="mute"></button><button class="pause" aria-label="Pause">${icons.pause}</button></nav>
      <div class="touch-controls">
        <div class="steer">${pad('left', 'Steer left', icons.left)}${pad('right', 'Steer right', icons.right)}</div>
        <div class="stick" aria-label="Thumbstick: push the way you want to go"><i></i></div>
        <div class="pedals">${pad('handbrake', 'Handbrake', icons.handbrake)}${pad('brake', 'Brake and reverse', icons.down, 'Brake')}${pad('throttle', 'Drive', icons.up, 'Drive')}</div>
        ${pad('spray', 'Spray water', icons.water, 'Spray')}
        ${pad('siren', 'Siren on or off', icons.siren, 'Siren')}
        ${pad('reset', 'Reset the truck', icons.reset)}
      </div>
      <section class="sheet paused" aria-label="Paused" hidden><div>
        <h2></h2>
        <button class="big resume">${icons.play} Carry on</button>
        <button class="big plain restart">${icons.reset} Restart shift</button>
        <fieldset class="steering"><legend>Steering</legend>${(['buttons', 'stick'] as const).map(s => `<label><input type="radio" name="steering" value="${s}"><span>${s === 'stick' ? 'Thumbstick' : 'Buttons'}</span></label>`).join('')}</fieldset>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet chart" aria-label="Map of the county" hidden><div>
        <div class="scroll"><canvas></canvas></div>
        <p class="legend"><span class="fire">Fire</span><span class="cat">Cat</span><span class="tap">H Hydrant</span><span class="station">F Fire station</span></p>
        <button class="big closemap">${icons.play} Back to the road</button>
      </div></section>
      <section class="sheet results" aria-label="Results" hidden><div>
        <h2></h2>
        <p class="why"></p>
        <ol class="won"></ol>
        <dl></dl>
        <button class="big next"></button>
        <button class="big plain restart">${icons.reset} Work it again</button>
        <button class="link menu">Clock off</button>
      </div></section>`
    parent.append(this.root)
    this.root.querySelectorAll<HTMLElement>('[data-control]').forEach(el => input.bind(el, el.dataset.control as Control))
    input.bindStick(this.$('.stick'))
    const on = (s: string, f: () => void) => this.root.querySelectorAll(s).forEach(el => el.addEventListener('click', f))
    on('.resume', actions.resume); on('.map', actions.map); on('.closemap', actions.map); on('.sign', actions.map); on('.mini', actions.map)
    on('.restart', actions.restart); on('.menu', actions.menu); on('.pause', actions.pause); on('.mute', actions.mute)
    this.root.querySelectorAll<HTMLInputElement>('[name=steering]').forEach(el => { el.checked = el.value === this.steering; el.addEventListener('change', () => { this.steering = el.value as Steering; saveSteering(this.steering); this.applySteering() }) })
    this.applySteering()
    const touch = () => document.body.classList.add('touch')
    if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1') touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    this.root.addEventListener('contextmenu', e => e.preventDefault())
  }
  private applySteering() { document.body.classList.toggle('sticks', this.steering === 'stick') }

  private screen(name: 'title' | 'playing' | 'paused' | 'chart' | 'results') {
    document.body.dataset.screen = name
    this.$('.paused').hidden = name !== 'paused'; this.$('.results').hidden = name !== 'results'; this.$('.sheet.chart').hidden = name !== 'chart'
    this.$('.title').inert = name !== 'title'
  }
  title() {
    this.screen('title')
    const list = this.$('.levels')
    list.innerHTML = SHIFTS.map((s, i) => {
      const best = loadBest(s.id), free = unlocked(i)
      return `<button class="level ${s.id}" ${free ? '' : 'disabled'}><b>${s.name}</b><small>${free ? best ? `best ${clockTime(best.time)}` : `beat ${clockTime(s.par)}` : `Finish ${SHIFTS[i - 1].name} first`}</small>${free ? starRow(best?.stars ?? [false, false, false]) : `<span class="lock">${icons.lock}</span>`}</button>`
    }).join('')
    list.querySelectorAll('button').forEach((el, i) => {
      el.addEventListener('click', () => this.actions.start(i))
      if (!el.disabled) for (const type of ['pointerenter', 'focus']) el.addEventListener(type, () => this.actions.preview(i))
    })
  }
  play(shift: Shift) { this.street = ''; this.drawn = 0; this.update(shift); this.screen('playing'); if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
  /** A new shift: nothing left over from the last. */
  fresh() { this.toast(''); this.$('.calls').innerHTML = '' }
  pause(index: number) { this.$('.paused h2').textContent = BREAKS[index]; this.screen('paused'); this.$('.resume').focus({ preventScroll: true }) }
  chart(shift: Shift) {
    this.screen('chart')
    const scroll = this.$('.chart .scroll'), canvas = scroll.querySelector('canvas')!, ratio = Math.min(2, devicePixelRatio)
    const t = Math.max(18, Math.floor(Math.min(scroll.clientWidth / 31, (innerHeight - 190) / 21))), v = shift.vehicle
    canvas.width = 31 * t * ratio; canvas.height = 21 * t * ratio; canvas.style.width = `${31 * t}px`
    chart(canvas, t * ratio, true, shift)
    scroll.scrollTo(v.position.x * t / TILE - scroll.clientWidth / 2, v.position.z * t / TILE - scroll.clientHeight / 2)
    this.$('.closemap').focus({ preventScroll: true })
  }
  results(index: number, shift: Shift, stars: boolean[], best: Best | null, record: boolean, onStar: (i: number) => void) {
    this.screen('results')
    const def = shift.def, failed = !!shift.failed, next = !failed && index + 1 < SHIFTS.length, el = this.$('.results')
    el.querySelector('h2')!.textContent = failed ? 'Shift over' : shift.unspoilt ? 'All out!' : 'Mostly toast'
    el.querySelector('.why')!.textContent = shift.failed
    el.querySelector('.won')!.innerHTML = ['All out', `Under ${clockTime(def.par)}`, 'Nothing spoilt'].map((t, i) => `<li class="${stars[i] ? 'on' : ''}" style="--i:${i}"><i>${icons.star}</i>${t}</li>`).join('')
    const done = shift.calls.filter(c => c.done && !c.lost), fires = done.filter(c => !c.cat).length, cats = done.length - fires
    el.querySelector('dl')!.innerHTML = [
      ['Time', `${clockTime(shift.time)}${record ? ' <mark>New best</mark>' : ''}`], ...(!best || record || best.time === shift.time ? [] : [['Best', clockTime(best.time)]]),
      ['Fires put out', fires], ...cats ? [['Cats got down', cats]] : [],
      ['Water used', `${Math.round(shift.poured)} litres`],
      ...shift.spoiled ? [['Hedges and trees alight', shift.spoiled]] : [],
      ...shift.lost ? [['Burnt right down', shift.lost]] : [],
      ...(Object.keys(BILLS) as Bill[]).filter(b => shift.hits[b]).map(b => [BILLS[b].why, `${shift.hits[b]} hit${shift.hits[b] > 1 ? 's' : ''} · ${pounds(shift.hits[b] * BILLS[b].cost)}`]),
      ['The bill', pounds(shift.owed)],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    const button = el.querySelector<HTMLButtonElement>('.next')!
    button.hidden = !next
    button.innerHTML = next ? `${icons.play} ${SHIFTS[index + 1].name}` : ''
    button.onclick = () => this.actions.start(index + 1)
    stars.forEach((s, i) => { if (s) setTimeout(() => { if (document.body.dataset.screen === 'results') onStar(i) }, 350 + i * 260) })
    el.querySelector<HTMLElement>(next ? '.next' : '.restart')!.focus({ preventScroll: true })
  }
  muted(on: boolean) { const b = this.$('.mute'); b.innerHTML = on ? icons.muted : icons.sound; b.setAttribute('aria-label', on ? 'Unmute' : 'Mute') }
  toast(text: string, warn = false) {
    const el = this.$('.toast')
    clearTimeout(this.toastTimer)
    el.className = 'toast'; void el.offsetWidth
    el.textContent = text; if (!text) return
    el.classList.add('show'); el.classList.toggle('warn', warn)
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), 1800 + text.length * 30)
  }
  private text(selector: string, text: string) { const el = this.$(selector); if (el.textContent !== text) el.textContent = text }
  /** What a call is doing, for its card. */
  private calling(c: Call) {
    const where = streetOf(c.site)
    if (c.def.kind === 'cat') return { title: 'Cat up a tree', where: c.ladder > 0 ? 'Ladder going up. Hold still' : where, bar: c.ladder, state: 'cat' }
    return { title: c.name, where: c.spread ? `Spreading! ${where}` : where, bar: c.heat / MOST, state: c.spread ? 'spread' : c.heat > c.start * 1.35 ? 'hot' : 'fire' }
  }
  /** Called every frame; only touches the page when something has changed. */
  update(shift: Shift) {
    this.text('.time b', clockTime(shift.time))
    this.text('.bill', shift.owed ? `−${pounds(shift.owed)}` : '')
    const v = shift.vehicle, level = Math.round(shift.tank.level), water = this.$('.card.water')
    this.text('.water b', shift.filling ? `Filling ${level}%` : `${level}%`)
    water.style.setProperty('--left', `${level}%`); water.classList.toggle('low', level < 20)
    this.$('.touch-controls .siren').classList.toggle('on', shift.siren); document.body.classList.toggle('wailing', shift.siren)
    const list = this.$('.calls'), open = shift.open
    while (list.children.length > open.length) list.lastChild!.remove()
    while (list.children.length < open.length) list.insertAdjacentHTML('beforeend', '<li class="card call"><b></b><span></span><i class="meter"><i></i></i></li>')
    open.forEach((c, i) => {
      const li = list.children[i] as HTMLElement, { title, where, bar, state } = this.calling(c), [b, span] = li.children
      if (b.textContent !== title) b.textContent = title
      if (span.textContent !== where) span.textContent = where
      if (li.dataset.state !== state) li.dataset.state = state
      li.style.setProperty('--left', `${Math.round(bar * 100)}%`)
    })
    const [c, r] = tileAt(v.position.x, v.position.z), street = c === STATION.col && r === STATION.row + 1 ? 'Fire station' : streetAt(c, r)
    if (street !== this.street) { this.street = street; this.$('.sign').innerHTML = street && `<b>${street}</b>` }
    // The little map, a few times a second.
    const now = performance.now()
    if (now - this.drawn < 90) return
    this.drawn = now
    chart(this.$<HTMLButtonElement>('.mini').querySelector('canvas')!, 8, false, shift)
  }
}
