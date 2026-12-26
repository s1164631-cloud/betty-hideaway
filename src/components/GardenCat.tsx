import { useEffect, useRef, useState } from 'react'
import type { GardenFlower } from '../data/plants'
import { audioEngine } from '../lib/audio/AudioEngine'

type CatMood = 'sleep' | 'walk' | 'sit'

type Props = {
  flowers: GardenFlower[]
  windStrength: number
}

const HOME = { x: 11, y: 74 }

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function walkDuration(from: { x: number; y: number }, to: { x: number; y: number }) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y)
  return Math.max(7000, Math.round(dist * 340))
}

function playSpot(flower: GardenFlower) {
  const side = flower.x > 50 ? -5 : 5
  return {
    x: Math.min(84, Math.max(12, flower.x + side)),
    y: Math.min(76, Math.max(48, flower.y + 3)),
  }
}

function pickFlowers(flowers: GardenFlower[]) {
  const copy = [...flowers]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, Math.min(3, copy.length))
}

export function GardenCat({ flowers, windStrength }: Props) {
  const [mood, setMood] = useState<CatMood>('sleep')
  const [pos, setPos] = useState(HOME)
  const [facing, setFacing] = useState<1 | -1>(1)
  const [walkMs, setWalkMs] = useState(9000)
  const [jumping, setJumping] = useState(false)
  const [splashId, setSplashId] = useState(0)
  const jumpTimer = useRef(0)
  const splashTimer = useRef(0)
  const alive = useRef(true)
  const busy = useRef(false)
  const posRef = useRef(pos)
  const flowersRef = useRef(flowers)
  posRef.current = pos
  flowersRef.current = flowers

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(jumpTimer.current)
      window.clearTimeout(splashTimer.current)
      audioEngine.setCatMood(null)
    }
  }, [])

  useEffect(() => {
    audioEngine.setCatMood(mood)
  }, [mood])

  const jump = () => {
    setJumping(false)
    window.clearTimeout(jumpTimer.current)
    window.clearTimeout(splashTimer.current)
    window.requestAnimationFrame(() => {
      if (!alive.current) return
      setJumping(true)
      setSplashId((id) => id + 1)
      jumpTimer.current = window.setTimeout(() => {
        if (alive.current) setJumping(false)
      }, 560)
      splashTimer.current = window.setTimeout(() => {
        if (alive.current) setSplashId(0)
      }, 780)
    })
  }

  const startTrip = async () => {
    if (busy.current || mood !== 'sleep') return
    busy.current = true

    const go = async (next: { x: number; y: number }) => {
      if (!alive.current) return
      const duration = walkDuration(posRef.current, next)
      setWalkMs(duration)
      setFacing(next.x >= posRef.current.x ? 1 : -1)
      setMood('walk')
      setPos(next)
      await wait(duration)
    }

    const stops = pickFlowers(flowersRef.current)
    for (const flower of stops) {
      await go(playSpot(flower))
      if (!alive.current) return
      setMood('sit')
      await wait(2400)
    }

    await go(HOME)
    if (!alive.current) return
    setMood('sleep')
    setFacing(1)
    busy.current = false
  }

  return (
    <button
      type="button"
      className={[
        'garden-cat',
        `is-${mood}`,
        jumping ? 'is-jumping' : '',
        splashId ? 'is-splashing' : '',
        windStrength > 0.08 ? 'is-windy' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        left: `${pos.x}%`,
        top: `${pos.y}%`,
        ['--face' as string]: facing,
        ['--walk-ms' as string]: `${walkMs}ms`,
      }}
      onClick={() => {
        void audioEngine.playCatMeow()
        if (mood === 'walk') {
          jump()
          return
        }
        void startTrip()
      }}
      aria-label={
        mood === 'sleep'
          ? '銀漸層小貓正在左下角睡覺，點一下叫醒牠去找花玩'
          : mood === 'walk'
            ? '銀漸層小貓正在走路，點一下讓牠跳一下'
            : '銀漸層小貓正在花旁邊玩'
      }
    >
      {splashId > 0 && (
        <span key={splashId} className="cat-splash" aria-hidden="true">
          <span className="cat-splash-ring" />
          <span className="cat-splash-ring cat-splash-ring-late" />
          <span className="cat-splash-drop drop-a" />
          <span className="cat-splash-drop drop-b" />
          <span className="cat-splash-drop drop-c" />
          <span className="cat-splash-drop drop-d" />
          <span className="cat-splash-drop drop-e" />
          <span className="cat-splash-drop drop-f" />
        </span>
      )}
      <svg className="cat-svg" viewBox="0 0 140 100" aria-hidden="true">
        <ellipse className="cat-shadow" cx="70" cy="90" rx="34" ry="5" />

        <g className="cat-sleep-pose">
          <ellipse cx="68" cy="68" rx="38" ry="18" fill="#d5dee6" />
          <ellipse cx="78" cy="64" rx="22" ry="12" fill="#9aa8b3" opacity="0.55" />
          <path
            d="M34 66c-10 2-16 10-12 16 8-2 14-8 16-14z"
            fill="#c5d0d8"
          />
          <circle cx="46" cy="58" r="16" fill="#eef3f6" />
          <path d="M34 48l-4-12 12 8z" fill="#b7c3cc" />
          <path d="M54 46l8-12 2 14z" fill="#8f9da8" />
          <path d="M36 46l-2-7 7 5z" fill="#e7b7b4" />
          <path d="M56 45l4-7 1 8z" fill="#e7b7b4" />
          <path d="M40 58c3 2 7 2 10 0" stroke="#6d7c86" strokeWidth="1.4" fill="none" />
          <path d="M54 58c2 1.6 5 1.6 7 0" stroke="#6d7c86" strokeWidth="1.4" fill="none" />
          <ellipse cx="48" cy="63" rx="2.2" ry="1.5" fill="#d7a0a0" />
          <path
            d="M96 62c14-2 22 8 16 16-8 2-16-4-18-12z"
            fill="#aebbc5"
          />
          <text className="cat-zzz" x="78" y="36">
            z
          </text>
          <text className="cat-zzz cat-zzz-delay" x="90" y="26">
            z
          </text>
        </g>

        <g className="cat-awake-pose">
          <path
            className="cat-tail"
            d="M98 62c16-18 28-8 22 8-8-2-14-4-22-2"
            fill="#9aa8b3"
          />
          <ellipse cx="68" cy="64" rx="30" ry="18" fill="#e7eef2" />
          <ellipse cx="74" cy="58" rx="18" ry="10" fill="#8f9da8" opacity="0.42" />
          <ellipse cx="62" cy="70" rx="16" ry="10" fill="#f7fafb" />
          <g className="cat-legs">
            <rect className="cat-leg leg-a" x="48" y="74" width="7" height="14" rx="3" fill="#d5dee6" />
            <rect className="cat-leg leg-b" x="60" y="74" width="7" height="14" rx="3" fill="#c5d0d8" />
            <rect className="cat-leg leg-b" x="74" y="74" width="7" height="14" rx="3" fill="#d5dee6" />
            <rect className="cat-leg leg-a" x="86" y="74" width="7" height="14" rx="3" fill="#c5d0d8" />
          </g>
          <circle cx="48" cy="46" r="18" fill="#f4f7f9" />
          <path d="M34 36l-5-16 16 10z" fill="#b7c3cc" />
          <path d="M58 34l12-16 2 18z" fill="#8f9da8" />
          <path d="M36 34l-2-9 9 6z" fill="#e7b7b4" />
          <path d="M62 33l6-9 1 10z" fill="#e7b7b4" />
          <ellipse className="cat-eye" cx="42" cy="46" rx="2.4" ry="3.2" fill="#5f7d68" />
          <ellipse className="cat-eye" cx="54" cy="46" rx="2.4" ry="3.2" fill="#5f7d68" />
          <ellipse cx="48" cy="52" rx="2.4" ry="1.6" fill="#d7a0a0" />
          <path d="M48 54c-3 3-7 3-9 1" stroke="#8a969e" strokeWidth="1.1" fill="none" />
          <path d="M48 54c3 3 7 3 9 1" stroke="#8a969e" strokeWidth="1.1" fill="none" />
        </g>
      </svg>
    </button>
  )
}
