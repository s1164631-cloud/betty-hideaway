import { useEffect, useRef, useState } from 'react'
import type { HandSample } from '../lib/handGesture'
import { WaveDetector } from '../lib/waveDetect'

const GUST_MS = 3000
const GUST_STRENGTH = 0.85

/** Camera wave → same 3s wind gust previously triggered by blowing. */
export function useWaveWind(
  enabled: boolean,
  hand: HandSample | null,
  cameraReady: boolean,
) {
  const detectorRef = useRef(new WaveDetector())
  const gustTimer = useRef(0)
  const [windStrength, setWindStrength] = useState(0)
  const [triggered, setTriggered] = useState(false)
  const [waving, setWaving] = useState(false)

  const startGust = () => {
    setWindStrength(GUST_STRENGTH)
    setTriggered(true)
    setWaving(true)
    window.clearTimeout(gustTimer.current)
    gustTimer.current = window.setTimeout(() => {
      setTriggered(false)
      setWindStrength(0)
      setWaving(false)
    }, GUST_MS)
  }

  useEffect(() => {
    if (!enabled) {
      detectorRef.current.reset()
      window.clearTimeout(gustTimer.current)
      setWindStrength(0)
      setTriggered(false)
      setWaving(false)
    }
    return () => window.clearTimeout(gustTimer.current)
  }, [enabled])

  useEffect(() => {
    if (!enabled || !cameraReady || !hand) return
    // Pinching to move a flower is not a wave.
    if (hand.grabbing) {
      detectorRef.current.reset()
      return
    }
    if (detectorRef.current.push(hand.active, hand.x, hand.y)) {
      startGust()
    }
  }, [enabled, cameraReady, hand])

  const triggerDemoWind = () => {
    startGust()
  }

  return {
    windStrength,
    triggered,
    waving,
    triggerDemoWind,
  }
}
