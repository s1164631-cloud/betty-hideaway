import { useEffect, useRef } from 'react'

type Drop = {
  x: number
  y: number
  len: number
  speed: number
  drift: number
  alpha: number
}

/** Soft drizzle — short, faint streaks. Does not block garden clicks. */
export function RainOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let w = 0
    let h = 0
    let drops: Drop[] = []

    const spawn = (anywhere: boolean): Drop => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -20 * devicePixelRatio,
      len: (7 + Math.random() * 9) * devicePixelRatio,
      speed: (1.1 + Math.random() * 1.4) * devicePixelRatio,
      drift: (0.25 + Math.random() * 0.35) * devicePixelRatio,
      alpha: 0.16 + Math.random() * 0.22,
    })

    const resize = () => {
      w = canvas.width = window.innerWidth * devicePixelRatio
      h = canvas.height = window.innerHeight * devicePixelRatio
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      const count = Math.round(Math.min(110, Math.max(56, window.innerWidth / 12)))
      drops = Array.from({ length: count }, () => spawn(true))
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.max(1, 1.05 * devicePixelRatio)
      for (const drop of drops) {
        ctx.beginPath()
        ctx.strokeStyle = `rgba(214, 228, 232, ${drop.alpha})`
        ctx.moveTo(drop.x, drop.y)
        ctx.lineTo(drop.x + drop.drift * 2.2, drop.y + drop.len)
        ctx.stroke()
      }
    }

    if (reduceMotion) {
      draw()
      return () => window.removeEventListener('resize', resize)
    }

    const tick = () => {
      for (const drop of drops) {
        drop.y += drop.speed
        drop.x += drop.drift
        if (drop.y > h + drop.len || drop.x > w + 20) {
          Object.assign(drop, spawn(false))
        }
      }
      draw()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={canvasRef} className="rain-overlay" aria-hidden />
}
