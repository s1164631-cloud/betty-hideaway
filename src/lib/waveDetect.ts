type Sample = { t: number; x: number; y: number }

/**
 * Detects a left-to-right or right-to-left hand wave.
 * Coordinates are garden percentages (0–100).
 */
export class WaveDetector {
  private samples: Sample[] = []
  private lastTrigger = Number.NEGATIVE_INFINITY
  private windowMs: number
  private minTravel: number
  private cooldownMs: number

  constructor(windowMs = 700, minTravel = 28, cooldownMs = 3500) {
    this.windowMs = windowMs
    this.minTravel = minTravel
    this.cooldownMs = cooldownMs
  }

  reset() {
    this.samples = []
  }

  push(active: boolean, x: number, y: number, now = performance.now()): boolean {
    if (!active) {
      this.samples = []
      return false
    }

    this.samples.push({ t: now, x, y })
    this.samples = this.samples.filter((s) => now - s.t <= this.windowMs)

    if (now - this.lastTrigger < this.cooldownMs) return false
    if (this.samples.length < 4) return false

    let minX = this.samples[0].x
    let maxX = this.samples[0].x
    let minY = this.samples[0].y
    let maxY = this.samples[0].y
    for (const s of this.samples) {
      minX = Math.min(minX, s.x)
      maxX = Math.max(maxX, s.x)
      minY = Math.min(minY, s.y)
      maxY = Math.max(maxY, s.y)
    }

    const spanX = maxX - minX
    const spanY = maxY - minY
    const dx = this.samples[this.samples.length - 1].x - this.samples[0].x

    // Mostly horizontal sweep, either direction.
    if (spanX >= this.minTravel && spanX > spanY * 1.25 && Math.abs(dx) >= this.minTravel * 0.65) {
      this.lastTrigger = now
      this.samples = []
      return true
    }
    return false
  }
}
