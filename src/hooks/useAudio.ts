import { useCallback, useEffect, useRef, useState } from 'react'
import { audioEngine } from '../lib/audio/AudioEngine'
import type { SfxName } from '../lib/audio/paths'
import type { BgmTrack, GardenMood } from '../lib/audio/playlist'

/**
 * Garden audio hook — unlocks on first gesture, manages playlist BGM + SFX.
 */
export function useAudio() {
  const [unlocked, setUnlocked] = useState(false)
  const [bgmOn, setBgmOn] = useState(false)
  const [bgmMissingFile, setBgmMissingFile] = useState(false)
  const [bgmTrack, setBgmTrack] = useState<BgmTrack | null>(null)
  const unlocking = useRef<Promise<void> | null>(null)

  const unlock = useCallback(async () => {
    if (!unlocking.current) {
      unlocking.current = audioEngine
        .unlock()
        .then((ok) => {
          setUnlocked(ok)
        })
        .finally(() => {
          unlocking.current = null
        })
    }
    await unlocking.current
  }, [])

  useEffect(() => {
    const onFirst = () => {
      void unlock()
    }
    window.addEventListener('pointerdown', onFirst)
    window.addEventListener('keydown', onFirst)
    return () => {
      window.removeEventListener('pointerdown', onFirst)
      window.removeEventListener('keydown', onFirst)
    }
  }, [unlock])

  useEffect(() => audioEngine.subscribe(setBgmTrack), [])

  const playSfx = useCallback(
    async (name: SfxName) => {
      if (!audioEngine.isUnlocked) await unlock()
      await audioEngine.playSfx(name)
    },
    [unlock],
  )

  const setGardenMood = useCallback((mood: GardenMood) => {
    audioEngine.setMood(mood)
  }, [])

  const toggleBgm = useCallback(async () => {
    if (!audioEngine.isUnlocked) await unlock()
    if (bgmOn) {
      audioEngine.pauseBgm()
      setBgmOn(false)
      return false
    }
    const result = await audioEngine.playBgm()
    setBgmOn(result.playing)
    setBgmMissingFile(result.missingFile)
    return result.playing
  }, [bgmOn, unlock])

  const setBgmEnabled = useCallback(
    async (on: boolean) => {
      if (!audioEngine.isUnlocked) await unlock()
      if (!on) {
        audioEngine.pauseBgm()
        setBgmOn(false)
        return
      }
      const result = await audioEngine.playBgm()
      setBgmOn(result.playing)
      setBgmMissingFile(result.missingFile)
    },
    [unlock],
  )

  const playLetterBgm = useCallback(async () => {
    const started = audioEngine.playLetterBgm()
    if (!audioEngine.isUnlocked) await unlock()
    return (await started) || audioEngine.playLetterBgm()
  }, [unlock])

  const stopLetterBgm = useCallback(() => {
    audioEngine.stopLetterBgm()
  }, [])

  useEffect(() => {
    return () => {
      audioEngine.pauseBgm()
    }
  }, [])

  return {
    unlocked,
    unlock,
    bgmOn,
    bgmMissingFile,
    bgmTrack,
    setGardenMood,
    toggleBgm,
    setBgmEnabled,
    playLetterBgm,
    stopLetterBgm,
    playSfx,
  }
}
