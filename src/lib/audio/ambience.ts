import type { GardenMood } from './playlist'

type AmbienceHandle = {
  stop: () => void
  setMood: (mood: GardenMood) => void
}

function noiseBuffer(ctx: AudioContext, seconds = 2) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    last = last * 0.96 + white * 0.04
    data[i] = last
  }
  return buffer
}

function loopNoise(
  ctx: AudioContext,
  dest: AudioNode,
  buffer: AudioBuffer,
  filterType: BiquadFilterType,
  frequency: number,
  q: number,
) {
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = filterType
  filter.frequency.value = frequency
  filter.Q.value = q
  const gain = ctx.createGain()
  gain.gain.value = 0.0001
  src.connect(filter)
  filter.connect(gain)
  gain.connect(dest)
  src.start()
  return { src, gain }
}

function chirp(
  ctx: AudioContext,
  dest: AudioNode,
  start: number,
  freq: number,
  night: boolean,
) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = night ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(freq, start)
  osc.frequency.exponentialRampToValueAtTime(freq * (night ? 0.92 : 1.18), start + 0.08)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(night ? 0.018 : 0.03, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + (night ? 0.07 : 0.16))
  osc.connect(gain)
  gain.connect(dest)
  osc.start(start)
  osc.stop(start + 0.2)
}

/** Soft pond, leaves, birds, crickets, and rain under the music. */
export function startGardenAmbience(
  ctx: AudioContext,
  dest: AudioNode,
  initial: GardenMood,
): AmbienceHandle {
  const buffer = noiseBuffer(ctx)
  const water = loopNoise(ctx, dest, buffer, 'lowpass', 420, 0.7)
  const leaves = loopNoise(ctx, dest, buffer, 'bandpass', 1400, 0.6)
  const rain = loopNoise(ctx, dest, buffer, 'highpass', 1800, 0.5)
  const nodes = [water, leaves, rain]
  let mood = initial
  let birdTimer = 0
  let stopped = false

  const apply = (next: GardenMood) => {
    mood = next
    const now = ctx.currentTime
    const night = next.timeOfDay === 'night' || next.timeOfDay === 'dusk'
    water.gain.gain.cancelScheduledValues(now)
    leaves.gain.gain.cancelScheduledValues(now)
    rain.gain.gain.cancelScheduledValues(now)
    water.gain.gain.linearRampToValueAtTime(night ? 0.018 : 0.028, now + 1.2)
    leaves.gain.gain.linearRampToValueAtTime(
      0.01 + next.wind * 0.04,
      now + 0.6,
    )
    rain.gain.gain.linearRampToValueAtTime(next.drizzle ? 0.045 : 0.0001, now + 1.4)
  }

  const scheduleLife = () => {
    if (stopped) return
    const night = mood.timeOfDay === 'night' || mood.timeOfDay === 'dusk'
    const t = ctx.currentTime + 0.02
    if (night) {
      chirp(ctx, dest, t, 4200 + Math.random() * 500, true)
      if (Math.random() > 0.45) chirp(ctx, dest, t + 0.09, 3900 + Math.random() * 400, true)
    } else if (!mood.drizzle || Math.random() > 0.4) {
      const base = mood.timeOfDay === 'dawn' ? 1800 : 2100
      chirp(ctx, dest, t, base + Math.random() * 700, false)
      if (Math.random() > 0.5) {
        chirp(ctx, dest, t + 0.12, base + 200 + Math.random() * 500, false)
      }
    }
    const wait = night ? 700 + Math.random() * 900 : 1400 + Math.random() * 2200
    birdTimer = window.setTimeout(scheduleLife, wait)
  }

  apply(initial)
  birdTimer = window.setTimeout(scheduleLife, 800)

  return {
    setMood: apply,
    stop: () => {
      stopped = true
      window.clearTimeout(birdTimer)
      const now = ctx.currentTime
      nodes.forEach(({ gain }) => {
        gain.gain.cancelScheduledValues(now)
        gain.gain.setValueAtTime(gain.gain.value, now)
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.4)
      })
      window.setTimeout(() => {
        nodes.forEach(({ src }) => {
          try {
            src.stop()
          } catch {
            /* already stopped */
          }
        })
      }, 500)
    },
  }
}
