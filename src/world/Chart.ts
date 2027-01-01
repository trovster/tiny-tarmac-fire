import { at, COLS, HYDRANTS, regionAt, ROWS, STATION, STREETS, TILE } from './County'
import { open } from './World'

const GROUND = { town: '#d9cfbc', forest: '#9dbd86' }
export interface Spot { x: number; z: number; yaw: number }
/** A fire or a cat, as the map shows it. */
export interface Pin { x: number; z: number; name: string; cat: boolean }

/** The county on a canvas, `t` pixels to a tile. With names: every street, and what each pin is. */
export function drawChart(canvas: HTMLCanvasElement, t: number, names: boolean, truck: Spot, pins: Pin[]) {
  const c = canvas.getContext('2d')!, k = t / TILE
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const key = at(col, row)
    c.fillStyle = open(col, row) ? '#fffaf0' : key === 'r' ? '#7fb6c9' : GROUND[regionAt(col)]
    c.fillRect(col * t, row * t, t + 0.5, t + 0.5)
  }
  c.textAlign = 'center'; c.textBaseline = 'middle'
  if (names) {
    c.font = `italic 900 ${t * 0.64}px Barlow, sans-serif`
    for (const s of STREETS) {
      const along = s.row !== undefined, mid = (s.from + s.to) / 2 + (along ? 0.5 : 0)
      const down = HYDRANTS.some(h => h.col === s.col && Math.abs(h.row - mid - 2) < 3) ? -2 : 2 // clear of a hydrant's pin
      c.save()
      c.translate(((along ? mid : s.col!) + 0.5) * t, ((along ? s.row! : mid + down) + 0.5) * t); if (!along) c.rotate(-Math.PI / 2)
      const wide = c.measureText(s.name).width + 6
      c.fillStyle = '#fffaf0'; c.fillRect(-wide / 2, -t * 0.42, wide, t * 0.84)
      c.fillStyle = '#7a4a2a'; c.fillText(s.name, 0, t * 0.04)
      c.restore()
    }
  }
  const dot = (x: number, z: number, r: number, colour: string, mark = '') => {
    const u = x * k + t / 2, v = z * k + t / 2
    c.fillStyle = colour; c.strokeStyle = '#1d1e23'; c.lineWidth = Math.max(1, r * 0.22)
    c.beginPath(); c.arc(u, v, r, 0, Math.PI * 2); c.fill(); c.stroke()
    if (mark) { c.fillStyle = '#fff'; c.font = `900 ${r * 1.4}px Barlow, sans-serif`; c.fillText(mark, u, v + r * 0.1) }
  }
  /** A name on a white label beside a spot. */
  const label = (x: number, z: number, text: string, colour: string) => {
    c.font = `italic 900 ${t * 0.78}px Barlow, sans-serif`
    const wide = c.measureText(text).width + t * 0.5, u = Math.min(COLS * t - wide / 2, Math.max(wide / 2, x * k + t / 2)), v = z * k + t / 2 - t * 1.15
    c.fillStyle = colour; c.fillRect(u - wide / 2, v - t * 0.5, wide, t); c.fillStyle = '#fff'; c.fillText(text, u, v + t * 0.05)
  }
  const r = names ? t * 0.42 : Math.max(3, t * 0.75)
  for (const h of HYDRANTS) dot(h.col * TILE, h.row * TILE, r, '#2b86d9', names ? 'H' : '')
  dot(STATION.col * TILE, STATION.row * TILE, names ? t * 0.55 : t, '#a82d24', names ? 'F' : '')
  for (const p of pins) dot(p.x, p.z, names ? t * 0.6 : t * 1.2, p.cat ? '#ee8a2c' : '#ff4a2a')
  if (names) {
    for (const p of pins) label(p.x, p.z, p.name, p.cat ? '#b35f12' : '#b3271d')
  }
  c.save()
  c.translate(truck.x * k + t / 2, truck.z * k + t / 2); c.rotate(-truck.yaw)
  const s = Math.max(9, t * 0.8)
  c.fillStyle = '#1d1e23'; c.strokeStyle = '#fff'; c.lineWidth = 2
  c.beginPath(); c.moveTo(0, s); c.lineTo(s * 0.7, -s * 0.7); c.lineTo(0, -s * 0.3); c.lineTo(-s * 0.7, -s * 0.7); c.closePath(); c.fill(); c.stroke()
  c.restore()
}
