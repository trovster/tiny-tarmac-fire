import { clamp } from '../world/Ground'
import type { Vehicle } from './Vehicle'

/** Litres, more or less: what the tank holds. */
export const FULL = 100
const SLOSH = 3.2, SETTLE = 24, CALM = 2.6 // how much it feels a push, how quickly it swings back, and how soon it is still

/** The water on the back. x and z: how far it has slopped to the left and to the front, up to 1 long. From Construction's tea. */
export class Tank {
  level: number
  x = 0
  z = 0
  private vx = 0
  private vz = 0
  private last?: { x: number; y: number; z: number }
  constructor(level = FULL) { this.level = level }
  step(dt: number, v: Vehicle) {
    const now = v.velocity, was = this.last ?? now
    const push = now.clone().sub(now.clone().set(was.x, was.y, was.z)).multiplyScalar(1 / dt).applyQuaternion(v.rotation.clone().invert())
    this.last = { x: now.x, y: now.y, z: now.z }
    this.vx += (-clamp(push.x, -20, 20) * SLOSH - this.x * SETTLE - this.vx * CALM) * dt
    this.vz += (-clamp(push.z, -20, 20) * SLOSH - this.z * SETTLE - this.vz * CALM) * dt
    this.x += this.vx * dt; this.z += this.vz * dt
    const far = Math.hypot(this.x, this.z)
    if (far > 1) { this.x /= far; this.z /= far; this.vx *= 0.6; this.vz *= 0.6 }
    v.setLoad(this.level / FULL)
    v.slop.x = this.x; v.slop.z = this.z
  }
  /** After the truck has been put somewhere: no water still swinging. */
  rest() { this.x = this.z = this.vx = this.vz = 0; this.last = undefined }
}
