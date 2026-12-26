import { startGardenAmbience } from './ambience'
import { SOUND_PATHS, type SfxName } from './paths'
import {
  BGM_TRACKS,
  CAT_MEOW_SRCS,
  CAT_PURR_SRC,
  CAT_WALK_SRC,
  FOREST_WIND_SRC,
  LETTER_BGM_SRC,
  RADIO_STATIC_SRC,
  SOFT_WIND_SRC,
  THUNDERSTORM_SRC,
  WIND_CHIMES_SRC,
  tracksForMood,
  type BgmTrack,
  type GardenMood,
} from './playlist'
import {
  startSynthPad,
  synthClick,
  synthSelect,
  synthSuccess,
} from './synth'

const BGM_VOLUME = 0.35 // 35% — mid of 30–40%
const SFX_VOLUME = 0.55
const STORM_VOLUME = 0.22
const FOREST_VOLUME = 0.16
const WIND_VOLUME = 0.42
const CHIME_VOLUME = 0.38
const STATIC_VOLUME = 0.28
const CAT_MEOW_VOLUME = 0.52
const CAT_PURR_VOLUME = 0.2
const CAT_WALK_VOLUME = 0.26
const LETTER_VOLUME = 0.38
const CROSSFADE_MS = 2200
const LETTER_FADE_MS = 900

export type CatSoundMood = 'sleep' | 'walk' | 'sit' | null

type PadHandle = { stop: () => void }
type AmbienceHandle = { stop: () => void; setMood: (mood: GardenMood) => void }
type TrackListener = (track: BgmTrack | null) => void

const DEFAULT_MOOD: GardenMood = {
  timeOfDay: 'day',
  drizzle: false,
  wind: 0,
}

/**
 * Central audio engine: unlocks after first user gesture (autoplay policy),
 * rotates a garden playlist, layers ambience, and plays SFX.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sfxBus: GainNode | null = null
  private bgmBus: GainNode | null = null
  private ambienceBus: GainNode | null = null
  private unlocked = false
  private bgmEl: HTMLAudioElement | null = null
  private fadingEl: HTMLAudioElement | null = null
  private stormEl: HTMLAudioElement | null = null
  private stormAvailable: boolean | null = null
  private forestEl: HTMLAudioElement | null = null
  private forestAvailable: boolean | null = null
  private windEl: HTMLAudioElement | null = null
  private chimeEl: HTMLAudioElement | null = null
  private staticEl: HTMLAudioElement | null = null
  private staticTimer = 0
  private purrEl: HTMLAudioElement | null = null
  private catWalkEl: HTMLAudioElement | null = null
  private catMood: CatSoundMood = null
  private meowEl: HTMLAudioElement | null = null
  private letterEl: HTMLAudioElement | null = null
  private letterWanted = false
  private letterFadeTimer = 0
  private letterFadeRaf = 0
  private lastMeow = -1
  private bgmUsingFile = false
  private pad: PadHandle | null = null
  private ambience: AmbienceHandle | null = null
  private sfxCache = new Map<SfxName, HTMLAudioElement | null>()
  private bgmWanted = false
  private mood: GardenMood = DEFAULT_MOOD
  private currentTrack: BgmTrack | null = null
  private availableIds: Set<string> | null = null
  private fadeTimer = 0
  private listeners = new Set<TrackListener>()
  private bgmStartPromise: Promise<{ playing: boolean; missingFile: boolean }> | null =
    null
  private letterStartPromise: Promise<boolean> | null = null

  get isUnlocked() {
    return this.unlocked
  }

  get isBgmPlaying() {
    if (this.bgmUsingFile && this.bgmEl) return !this.bgmEl.paused
    return !!this.pad
  }

  get isLetterPlaying() {
    return !!this.letterEl && !this.letterEl.paused
  }

  get usingFileBgm() {
    return this.bgmUsingFile
  }

  get nowPlaying() {
    return this.currentTrack
  }

  subscribe(listener: TrackListener) {
    this.listeners.add(listener)
    listener(this.currentTrack)
    return () => {
      this.listeners.delete(listener)
    }
  }

  setMood(mood: GardenMood) {
    const changed =
      mood.timeOfDay !== this.mood.timeOfDay || mood.drizzle !== this.mood.drizzle
    const windStarted = mood.wind > 0.08 && this.mood.wind <= 0.08
    const windEnded = mood.wind <= 0.08 && this.mood.wind > 0.08
    this.mood = mood
    this.ambience?.setMood(mood)
    if (this.bgmWanted) void this.syncStorm()
    if (windStarted) void this.playWindGust()
    if (windEnded) this.stopWindGust()
    if (changed && this.bgmWanted && this.bgmUsingFile) {
      void this.ensureTrackFitsMood()
    }
  }

  /** Call from a click/pointer handler to satisfy browser autoplay rules. */
  async unlock() {
    try {
      const ctx = this.ensureCtx()
      if (ctx.state === 'suspended') await ctx.resume()
      if (!this.unlocked) {
        const g = ctx.createGain()
        g.gain.value = 0.0001
        const o = ctx.createOscillator()
        o.connect(g)
        g.connect(ctx.destination)
        o.start()
        o.stop(ctx.currentTime + 0.01)
        this.unlocked = true
      }
      if (this.letterWanted && !this.isLetterPlaying) await this.playLetterBgm()
      if (this.bgmWanted && !this.isBgmPlaying) await this.playBgm()
      void this.syncCatSounds()
      return true
    } catch {
      return false
    }
  }

  private ensureCtx() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = 1
      this.master.connect(this.ctx.destination)
      this.sfxBus = this.ctx.createGain()
      this.sfxBus.gain.value = SFX_VOLUME
      this.sfxBus.connect(this.master)
      this.bgmBus = this.ctx.createGain()
      this.bgmBus.gain.value = BGM_VOLUME
      this.bgmBus.connect(this.master)
      this.ambienceBus = this.ctx.createGain()
      this.ambienceBus.gain.value = 1
      this.ambienceBus.connect(this.master)
    }
    return this.ctx
  }

  private emitTrack() {
    this.listeners.forEach((listener) => listener(this.currentTrack))
  }

  private canLoadAudio(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const el = new Audio()
      const done = (ok: boolean) => {
        el.removeEventListener('canplaythrough', onOk)
        el.removeEventListener('error', onErr)
        resolve(ok)
      }
      const onOk = () => done(true)
      const onErr = () => done(false)
      el.addEventListener('canplaythrough', onOk, { once: true })
      el.addEventListener('error', onErr, { once: true })
      el.preload = 'auto'
      el.src = url
      el.load()
      window.setTimeout(() => done(el.readyState >= 2), 2000)
    })
  }

  private async resolveAvailable() {
    if (this.availableIds) return this.availableIds
    const found = new Set<string>()
    await Promise.all(
      BGM_TRACKS.map(async (track) => {
        if (await this.canLoadAudio(track.src)) found.add(track.id)
      }),
    )
    if (!found.has('blossom') && (await this.canLoadAudio(SOUND_PATHS.bgmLegacy))) {
      found.add('blossom')
    }
    this.availableIds = found
    return found
  }

  private pickTrack(excludeId?: string) {
    const available = this.availableIds ?? new Set<string>()
    const pool = tracksForMood(this.mood, available).filter(
      (track) => track.id !== excludeId,
    )
    const choices = pool.length > 0 ? pool : tracksForMood(this.mood, available)
    if (choices.length === 0) return null
    return choices[Math.floor(Math.random() * choices.length)]
  }

  private makePlayer(track: BgmTrack) {
    const src =
      track.id === 'blossom' && this.availableIds && !this.availableIds.has('blossom')
        ? SOUND_PATHS.bgmLegacy
        : track.src
    const el = new Audio(src)
    el.loop = false
    el.preload = 'auto'
    el.volume = 0
    el.addEventListener('ended', () => {
      if (this.bgmEl === el && this.bgmWanted) void this.advanceTrack()
    })
    return el
  }

  private fade(el: HTMLAudioElement, to: number, ms: number) {
    const from = el.volume
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      el.volume = from + (to - from) * t
      if (t < 1 && (this.bgmEl === el || this.fadingEl === el)) {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  }

  private async startTrack(track: BgmTrack, fadeIn: boolean) {
    const el = this.makePlayer(track)
    await el.play()
    const previous = this.bgmEl
    this.bgmEl = el
    this.currentTrack = track
    this.bgmUsingFile = true
    this.emitTrack()
    if (fadeIn && previous) {
      this.fadingEl = previous
      this.fade(previous, 0, CROSSFADE_MS)
      this.fade(el, BGM_VOLUME, CROSSFADE_MS)
      window.clearTimeout(this.fadeTimer)
      this.fadeTimer = window.setTimeout(() => {
        previous.pause()
        previous.src = ''
        if (this.fadingEl === previous) this.fadingEl = null
      }, CROSSFADE_MS + 80)
    } else {
      el.volume = BGM_VOLUME
    }
  }

  private async advanceTrack() {
    const next = this.pickTrack(this.currentTrack?.id)
    if (!next) return
    try {
      await this.startTrack(next, true)
    } catch {
      /* keep current silence rather than crashing */
    }
  }

  private async ensureTrackFitsMood() {
    if (!this.currentTrack) return
    const available = this.availableIds ?? new Set<string>()
    const pool = tracksForMood(this.mood, available)
    if (pool.some((track) => track.id === this.currentTrack?.id)) return
    await this.advanceTrack()
  }

  private startAmbience() {
    if (!this.ctx || !this.ambienceBus || this.ambience) return
    this.ambience = startGardenAmbience(this.ctx, this.ambienceBus, this.mood)
  }

  private async syncStorm() {
    if (!this.bgmWanted || !this.mood.drizzle) {
      this.stopStorm()
      return
    }
    if (this.stormAvailable === null) {
      this.stormAvailable = await this.canLoadAudio(THUNDERSTORM_SRC)
    }
    if (!this.stormAvailable || !this.bgmWanted || !this.mood.drizzle) return
    if (this.stormEl && !this.stormEl.paused) return
    const el = this.stormEl ?? new Audio(THUNDERSTORM_SRC)
    el.loop = true
    el.preload = 'auto'
    el.volume = STORM_VOLUME
    this.stormEl = el
    try {
      await el.play()
    } catch {
      this.stopStorm()
    }
  }

  private stopStorm() {
    if (!this.stormEl) return
    this.stormEl.pause()
    this.stormEl.currentTime = 0
  }

  private async syncForest() {
    if (!this.bgmWanted) {
      this.stopForest()
      return
    }
    if (this.forestAvailable === null) {
      this.forestAvailable = await this.canLoadAudio(FOREST_WIND_SRC)
    }
    if (!this.forestAvailable || !this.bgmWanted) return
    if (this.forestEl && !this.forestEl.paused) return
    const el = this.forestEl ?? new Audio(FOREST_WIND_SRC)
    el.loop = true
    el.preload = 'auto'
    el.volume = FOREST_VOLUME
    this.forestEl = el
    try {
      await el.play()
    } catch {
      this.stopForest()
    }
  }

  private stopForest() {
    if (!this.forestEl) return
    this.forestEl.pause()
    this.forestEl.currentTime = 0
  }

  private async playLoopingSfx(
    current: HTMLAudioElement | null,
    src: string,
    volume: number,
  ) {
    if (!this.unlocked) return current
    const el = current ?? new Audio(src)
    el.loop = false
    el.preload = 'auto'
    el.volume = volume
    el.currentTime = 0
    try {
      await el.play()
      return el
    } catch {
      return current
    }
  }

  private async playWindGust() {
    if (!this.unlocked) await this.unlock()
    this.windEl = await this.playLoopingSfx(this.windEl, SOFT_WIND_SRC, WIND_VOLUME)
    this.chimeEl = await this.playLoopingSfx(
      this.chimeEl,
      WIND_CHIMES_SRC,
      CHIME_VOLUME,
    )
  }

  private stopWindGust() {
    for (const el of [this.windEl, this.chimeEl]) {
      if (!el) continue
      el.pause()
      el.currentTime = 0
    }
  }

  setCatMood(mood: CatSoundMood) {
    this.catMood = mood
    void this.syncCatSounds()
  }

  async playCatMeow() {
    if (!this.unlocked) await this.unlock()
    if (!this.unlocked) return
    const choices = CAT_MEOW_SRCS.map((_, index) => index).filter(
      (index) => index !== this.lastMeow,
    )
    const index = choices[Math.floor(Math.random() * choices.length)] ?? 0
    this.lastMeow = index
    if (this.meowEl) {
      this.meowEl.pause()
      this.meowEl.currentTime = 0
    }
    const el = new Audio(CAT_MEOW_SRCS[index])
    el.preload = 'auto'
    el.volume = CAT_MEOW_VOLUME
    this.meowEl = el
    try {
      await el.play()
    } catch {
      /* ignore autoplay blocks */
    }
  }

  private async startLoop(current: HTMLAudioElement | null, src: string, volume: number) {
    const el = current ?? new Audio(src)
    el.loop = true
    el.preload = 'auto'
    el.volume = volume
    try {
      if (el.paused) await el.play()
      return el
    } catch {
      return current
    }
  }

  private stopLoop(el: HTMLAudioElement | null) {
    if (!el) return
    el.pause()
    el.currentTime = 0
  }

  private async syncCatSounds() {
    if (!this.unlocked || this.catMood === null) {
      this.stopLoop(this.purrEl)
      this.stopLoop(this.catWalkEl)
      return
    }
    if (this.catMood === 'sleep') {
      this.stopLoop(this.catWalkEl)
      this.purrEl = await this.startLoop(this.purrEl, CAT_PURR_SRC, CAT_PURR_VOLUME)
      return
    }
    this.stopLoop(this.purrEl)
    if (this.catMood === 'walk') {
      this.catWalkEl = await this.startLoop(
        this.catWalkEl,
        CAT_WALK_SRC,
        CAT_WALK_VOLUME,
      )
      return
    }
    this.stopLoop(this.catWalkEl)
  }

  private async playRadioStatic() {
    if (!this.unlocked) return
    window.clearTimeout(this.staticTimer)
    const el = this.staticEl ?? new Audio(RADIO_STATIC_SRC)
    el.loop = false
    el.preload = 'auto'
    el.volume = STATIC_VOLUME
    el.currentTime = 0
    this.staticEl = el
    try {
      await el.play()
      this.staticTimer = window.setTimeout(() => {
        el.pause()
        el.currentTime = 0
      }, 2200)
    } catch {
      /* ignore autoplay blocks */
    }
  }

  async playBgm() {
    this.bgmWanted = true
    if (!this.unlocked) return { playing: false, missingFile: true }
    this.ensureCtx()
    if (this.ctx?.state === 'suspended') await this.ctx.resume()

    if (this.isBgmPlaying) {
      this.startAmbience()
      void this.syncStorm()
      void this.syncForest()
      return { playing: true, missingFile: !this.bgmUsingFile }
    }

    if (this.bgmStartPromise) return this.bgmStartPromise

    this.bgmStartPromise = this.startBgm()
    try {
      return await this.bgmStartPromise
    } finally {
      this.bgmStartPromise = null
    }
  }

  private async startBgm() {
    this.stopBgmInternal(false)

    const available = await this.resolveAvailable()
    if (!this.bgmWanted) return { playing: false, missingFile: true }

    const track = this.pickTrack()
    if (track && available.size > 0) {
      try {
        await this.startTrack(track, false)
        if (!this.bgmWanted) {
          this.stopBgmInternal(false)
          return { playing: false, missingFile: false }
        }
        this.startAmbience()
        void this.syncStorm()
        void this.syncForest()
        return { playing: true, missingFile: false }
      } catch {
        /* fall through to synth */
      }
    }

    if (this.ctx && this.bgmBus) {
      this.pad = startSynthPad(this.ctx, this.bgmBus)
      this.bgmUsingFile = false
      this.currentTrack = null
      this.emitTrack()
      this.startAmbience()
      void this.syncStorm()
      void this.syncForest()
      return { playing: true, missingFile: true }
    }
    return { playing: false, missingFile: true }
  }

  pauseBgm() {
    this.bgmWanted = false
    this.stopBgmInternal(true)
  }

  /** Loop Santa Lucia while the grandma letter is on screen. */
  async playLetterBgm() {
    this.letterWanted = true
    window.clearTimeout(this.letterFadeTimer)
    if (!this.unlocked) return false
    if (this.letterStartPromise) return this.letterStartPromise

    this.letterStartPromise = this.startLetterBgm()
    try {
      return await this.letterStartPromise
    } finally {
      this.letterStartPromise = null
    }
  }

  private async startLetterBgm() {
    const el = this.letterEl ?? new Audio(LETTER_BGM_SRC)
    el.loop = true
    el.preload = 'auto'
    this.letterEl = el
    if (!el.paused) {
      if (el.volume < LETTER_VOLUME - 0.01) {
        this.fadeLetter(el, LETTER_VOLUME, LETTER_FADE_MS)
      }
      return true
    }

    try {
      el.volume = 0
      await el.play()
      if (!this.letterWanted) {
        el.pause()
        return false
      }
      this.fadeLetter(el, LETTER_VOLUME, LETTER_FADE_MS)
      return true
    } catch {
      return false
    }
  }

  stopLetterBgm() {
    this.letterWanted = false
    const el = this.letterEl
    if (!el) return
    this.fadeLetter(el, 0, LETTER_FADE_MS)
    window.clearTimeout(this.letterFadeTimer)
    this.letterFadeTimer = window.setTimeout(() => {
      if (this.letterWanted || this.letterEl !== el) return
      el.pause()
      el.currentTime = 0
    }, LETTER_FADE_MS + 40)
  }

  private fadeLetter(el: HTMLAudioElement, to: number, ms: number) {
    cancelAnimationFrame(this.letterFadeRaf)
    const from = Math.min(1, Math.max(0, el.volume))
    const target = Math.min(1, Math.max(0, to))
    const start = performance.now()
    const step = (now: number) => {
      if (this.letterEl !== el) return
      const t = Math.min(1, (now - start) / ms)
      el.volume = Math.min(1, Math.max(0, from + (target - from) * t))
      if (t < 1) this.letterFadeRaf = requestAnimationFrame(step)
    }
    this.letterFadeRaf = requestAnimationFrame(step)
  }

  private stopBgmInternal(resetWanted: boolean) {
    if (resetWanted) this.bgmWanted = false
    window.clearTimeout(this.fadeTimer)
    if (this.bgmEl) {
      this.bgmEl.pause()
      this.bgmEl.src = ''
      this.bgmEl = null
    }
    if (this.fadingEl) {
      this.fadingEl.pause()
      this.fadingEl.src = ''
      this.fadingEl = null
    }
    this.pad?.stop()
    this.pad = null
    this.ambience?.stop()
    this.ambience = null
    this.stopStorm()
    this.stopForest()
    this.bgmUsingFile = false
    this.currentTrack = null
    this.emitTrack()
  }

  setBgmVolume(v: number) {
    const vol = Math.min(1, Math.max(0, v))
    if (this.bgmEl) this.bgmEl.volume = vol
    if (this.bgmBus) this.bgmBus.gain.value = vol
  }

  async playSfx(name: SfxName) {
    if (!this.unlocked) return
    const ctx = this.ensureCtx()
    if (ctx.state === 'suspended') await ctx.resume()
    if (!this.sfxBus) return

    if (name === 'static') {
      await this.playRadioStatic()
      return
    }

    const path = SOUND_PATHS[name]
    let el = this.sfxCache.get(name)
    if (el === undefined) {
      const ok = await this.canLoadAudio(path)
      if (ok) {
        el = new Audio(path)
        el.preload = 'auto'
        el.volume = SFX_VOLUME
        this.sfxCache.set(name, el)
      } else {
        this.sfxCache.set(name, null)
        el = null
      }
    }

    if (el) {
      try {
        const node = el.cloneNode(true) as HTMLAudioElement
        node.volume = SFX_VOLUME
        await node.play()
        return
      } catch {
        /* synth fallback */
      }
    }

    switch (name) {
      case 'click':
        synthClick(ctx, this.sfxBus)
        break
      case 'select':
        synthSelect(ctx, this.sfxBus)
        break
      case 'success':
        synthSuccess(ctx, this.sfxBus)
        break
    }
  }
}

export const audioEngine = new AudioEngine()
