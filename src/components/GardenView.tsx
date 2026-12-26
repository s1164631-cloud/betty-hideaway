import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MYSTERY_PLANT,
  PLANT_LIBRARY,
  type GardenFlower,
  type PlantTemplate,
} from '../data/plants'
import type { BgmTrack } from '../lib/audio/playlist'
import { clampGardenPos, type GestureState } from '../lib/handGesture'
import { GROWTH_LABEL, daysSincePlanted, getGrowthStage } from '../lib/growth'
import { GardenCat } from './GardenCat'
import { GestureCoach, GestureGuide } from './GestureGuide'
import { HandCursor } from './HandCursor'
import { isDrizzleDay } from '../lib/weather'
import { Particles } from './Particles'
import { PlantSprite } from './PlantSprite'
import { RainOverlay } from './RainOverlay'
import { WindOverlay } from './WindOverlay'

type Props = {
  flowers: GardenFlower[]
  timeOfDay: 'dawn' | 'day' | 'dusk' | 'night'
  soundOn: boolean
  onToggleSound: () => void
  bgmMissing?: boolean
  bgmTrack?: BgmTrack | null
  playSfx?: (name: 'click' | 'select' | 'success') => void
  onCapture: () => void
  onSelectFlower: (flower: GardenFlower) => void
  onMoveFlower: (id: string, x: number, y: number) => void
  onDeleteFlower: (id: string) => void
  onRenameFlower: (id: string, plant: PlantTemplate) => void
  highlightId?: string | null
  // Gesture / wind
  handEnabled: boolean
  blowEnabled: boolean
  onToggleHand: () => void
  onToggleBlow: () => void
  gestureState: GestureState
  cursorX: number
  cursorY: number
  handActive: boolean
  hoverId: string | null
  heldId: string | null
  heldPos: { x: number; y: number } | null
  gestureHint: string | null
  handStatus: string
  handError: string | null
  handVideo: HTMLVideoElement | null
  windStrength: number
  windTriggered: boolean
  blowError?: string | null
  blowReady?: boolean
  blowing?: boolean
  onDemoWind?: () => void
}

const TIME_LABEL = {
  dawn: '黎明',
  day: '白晝',
  dusk: '黃昏',
  night: '夜晚',
} as const

export function GardenView({
  flowers,
  timeOfDay,
  soundOn,
  onToggleSound,
  bgmMissing = false,
  bgmTrack = null,
  playSfx,
  onCapture,
  onSelectFlower,
  onMoveFlower,
  onDeleteFlower,
  onRenameFlower,
  highlightId,
  handEnabled,
  blowEnabled,
  onToggleHand,
  onToggleBlow,
  gestureState,
  cursorX,
  cursorY,
  handActive,
  hoverId,
  heldId,
  heldPos,
  gestureHint,
  handStatus,
  handError,
  handVideo,
  windStrength,
  windTriggered,
  blowError = null,
  blowReady = false,
  blowing = false,
  onDemoWind,
}: Props) {
  const [listOpen, setListOpen] = useState(false)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const renameChoices = [...PLANT_LIBRARY, MYSTERY_PLANT]
  const [guideMode, setGuideMode] = useState<'hand' | 'blow' | null>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    id: string
    pointerId: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    moved: boolean
    x: number
    y: number
  } | null>(null)
  const suppressClick = useRef(false)
  const [dragPos, setDragPos] = useState<{
    id: string
    x: number
    y: number
  } | null>(null)

  // Auto-open guided walkthrough the first time each mode is enabled
  useEffect(() => {
    if (!handEnabled) return
    const seen = localStorage.getItem('cmg-guide-hand')
    if (!seen) setGuideMode('hand')
  }, [handEnabled])

  useEffect(() => {
    if (!blowEnabled) return
    const seen = localStorage.getItem('cmg-guide-wave')
    if (!seen) setGuideMode('blow')
  }, [blowEnabled])

  const closeGuide = () => {
    if (guideMode === 'hand') localStorage.setItem('cmg-guide-hand', '1')
    if (guideMode === 'blow') localStorage.setItem('cmg-guide-wave', '1')
    setGuideMode(null)
  }

  const openFlower = (flower: GardenFlower) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    setListOpen(false)
    onSelectFlower(flower)
  }

  const gardenPoint = (clientX: number, clientY: number) => {
    const rect = viewRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return null
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    }
  }

  const beginDrag = (
    event: React.PointerEvent<HTMLButtonElement>,
    flower: GardenFlower,
  ) => {
    if (event.button !== 0 || heldId) return
    const point = gardenPoint(event.clientX, event.clientY)
    if (!point) return
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      /* capture can fail for synthetic pointers; window listeners still track the drag */
    }
    dragRef.current = {
      id: flower.id,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: flower.x - point.x,
      offsetY: flower.y - point.y,
      moved: false,
      x: flower.x,
      y: flower.y,
    }
  }

  const moveDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const distance = Math.hypot(
      event.clientX - drag.startX,
      event.clientY - drag.startY,
    )
    if (!drag.moved && distance < 6) return
    drag.moved = true
    const point = gardenPoint(event.clientX, event.clientY)
    if (!point) return
    const next = clampGardenPos(point.x + drag.offsetX, point.y + drag.offsetY)
    drag.x = next.x
    drag.y = next.y
    setDragPos({ id: drag.id, x: next.x, y: next.y })
  }

  const endDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (drag.moved) {
      suppressClick.current = true
      onMoveFlower(drag.id, drag.x, drag.y)
    }
    dragRef.current = null
    setDragPos(null)
  }
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      const distance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      )
      if (!drag.moved && distance < 6) return
      drag.moved = true
      const point = gardenPoint(event.clientX, event.clientY)
      if (!point) return
      const next = clampGardenPos(point.x + drag.offsetX, point.y + drag.offsetY)
      drag.x = next.x
      drag.y = next.y
      setDragPos({ id: drag.id, x: next.x, y: next.y })
    }
    const onUp = (event: PointerEvent) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      if (drag.moved) {
        suppressClick.current = true
        onMoveFlower(drag.id, drag.x, drag.y)
      }
      dragRef.current = null
      setDragPos(null)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [onMoveFlower])

  const dateLabel = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
  const clock = now.toLocaleTimeString('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const drizzle = isDrizzleDay(now)
  const cameraVideo =
    (handEnabled || blowEnabled) && handStatus === 'ready' ? handVideo : null

  const ordered = useMemo(
    () => [...flowers].sort((a, b) => a.y - b.y),
    [flowers],
  )

  return (
    <div
      ref={viewRef}
      className={`garden-view tod-${timeOfDay}${drizzle ? ' is-drizzle' : ''}${
        cameraVideo ? ' has-camera-bg' : ''
      }`}
      style={{ ['--wind' as string]: windStrength }}
    >
      {cameraVideo && (
        <div className="hand-camera-bg" aria-hidden>
          <video
            ref={(el) => {
              if (el && el.srcObject !== cameraVideo.srcObject) {
                el.srcObject = cameraVideo.srcObject
                void el.play().catch(() => undefined)
              }
            }}
            muted
            playsInline
            autoPlay
          />
        </div>
      )}
      <div className="sky" />
      <div className="mist" style={{ ['--wind' as string]: windStrength }} />
      <div className={`water ${windStrength > 0.08 ? 'is-windy' : ''}`}>
        <div className="water-sheen" />
        <div className="water-ripples" />
      </div>
      <div className="shore" />
      <Particles timeOfDay={timeOfDay} />
      {drizzle && <div className="drizzle-veil" />}
      {drizzle && <RainOverlay />}
      <WindOverlay windStrength={windStrength} showBanner={windTriggered} />
      <GardenCat flowers={flowers} windStrength={windStrength} />

      <header className="top-bar">
        <span className="clock">
          <span className="clock-date">{dateLabel}</span>
          <span className="clock-time">
            {clock} · {TIME_LABEL[timeOfDay]}
            {drizzle ? ' · 細雨' : ''}
          </span>
        </span>
        <div className="brand">
          <h1>Betty's Hideaway</h1>
          <p className="brand-zh">Betty 的祕密基地</p>
        </div>
        <button
          className="icon-btn"
          onClick={onToggleSound}
          aria-label={soundOn ? '關閉背景音樂' : '開啟背景音樂'}
          title="背景音樂"
        >
          {soundOn ? '♪' : '🔇'}
        </button>
      </header>

      <p className="slogan">每一朵花，都是一次深呼吸。</p>
      {soundOn && bgmMissing && (
        <p className="bgm-missing-hint">
          未找到 bgm.mp3，已使用柔和合成背景音（可放到 public/sounds/bgm.mp3）
        </p>
      )}
      {soundOn && !bgmMissing && (
        <p className="bgm-credit">
          {bgmTrack
            ? `BGM: ${bgmTrack.credit}`
            : 'BGM: 花園曲目輪播'}
        </p>
      )}

      <div className="flower-field">
        {ordered.map((flower) => {
          const stage = getGrowthStage(flower.plantedAt)
          const days = daysSincePlanted(flower.plantedAt)
          const isDragged = dragPos?.id === flower.id
          const isHeld = heldId === flower.id || isDragged
          const isHover = hoverId === flower.id && !isHeld
          const x = isDragged
            ? dragPos.x
            : isHeld && heldPos
              ? heldPos.x
              : flower.x
          const y = isDragged
            ? dragPos.y
            : isHeld && heldPos
              ? heldPos.y
              : flower.y

          return (
            <button
              key={flower.id}
              type="button"
              className={[
                'garden-flower',
                `stage-${stage}`,
                flower.arrangement === 'bouquet' ? 'is-bouquet' : '',
                highlightId === flower.id ? 'is-new' : '',
                isHover ? 'is-hover' : '',
                isHeld ? 'is-held' : '',
                isDragged ? 'is-dragging' : '',
                windStrength > 0.05 ? 'is-windy' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                zIndex: isHeld ? 90 : Math.round(y),
                ['--scale' as string]: flower.scale,
                ['--c0' as string]: flower.palette[0],
                ['--c1' as string]: flower.palette[1],
                ['--c2' as string]: flower.palette[2],
                ['--wind' as string]: windStrength,
                animationDelay: `${((flower.x + flower.y) % 7) * 0.15}s`,
              }}
              onPointerDown={(event) => beginDrag(event, flower)}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onClick={() => openFlower(flower)}
              onContextMenu={(e) => {
                e.preventDefault()
                if (confirm(`將「${flower.name}」移出花園？`)) {
                  onDeleteFlower(flower.id)
                }
              }}
              aria-label={`${flower.name}，${GROWTH_LABEL[stage]}，種植 ${days} 天，拖曳可移動，點擊查看療癒卡片`}
            >
              <PlantSprite flower={flower} showLabel={false} />
              <span className="flower-tip">
                {flower.name} · {GROWTH_LABEL[stage]}
                <small>第 {days} 天</small>
              </span>
            </button>
          )
        })}
      </div>

      {(handEnabled || blowEnabled) && (
        <HandCursor
          x={cursorX}
          y={cursorY}
          state={gestureState}
          active={handEnabled && (handActive || gestureState === 'move')}
        />
      )}

      <GestureCoach
        handEnabled={handEnabled}
        handReady={handStatus === 'ready'}
        gestureState={gestureState}
        handActive={handActive}
        onOpenGuide={() => setGuideMode('hand')}
      />

      {(gestureHint || handError || blowError) && (
        <p className="gesture-hint">
          {gestureHint || handError || blowError}
        </p>
      )}

      <div className="interact-toggles">
        <button
          type="button"
          className={`toggle-chip ${handEnabled ? 'on' : ''}`}
          onClick={onToggleHand}
        >
          ✋ 手勢取放 {handEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          className={`toggle-chip ${blowEnabled ? 'on' : ''}`}
          onClick={onToggleBlow}
        >
          💨 揮手風動 {blowEnabled ? 'ON' : 'OFF'}
        </button>
        {blowEnabled && (
          <div className={`mic-meter ${blowing ? 'is-blowing' : ''}`}>
            <small>
              {handError
                ? '需要攝影機權限'
                : !blowReady
                  ? '啟動攝影機…'
                  : blowing
                    ? '偵測到揮手'
                    : handActive
                      ? '左右揮手，風就來'
                      : '把手伸進畫面，左右揮動'}
            </small>
            {onDemoWind && (
              <button
                type="button"
                className="mic-demo"
                onClick={() => {
                  playSfx?.('click')
                  onDemoWind()
                }}
              >
                試看風效
              </button>
            )}
          </div>
        )}
        {(handEnabled || blowEnabled) && (
          <button
            type="button"
            className="toggle-chip"
            onClick={() => setGuideMode(handEnabled ? 'hand' : 'blow')}
          >
            ？ 操作說明
          </button>
        )}
      </div>

      {guideMode && (
        <GestureGuide
          key={guideMode}
          open
          mode={guideMode}
          onClose={closeGuide}
        />
      )}

      <nav className="bottom-nav">
        <button type="button" className="nav-action primary" onClick={onCapture}>
          <span className="nav-ico">📷</span>
          <span>
            <strong>拍攝</strong>
            <small>識別新植物</small>
          </span>
        </button>
        <button
          type="button"
          className="nav-action"
          onClick={() => {
            setListOpen((v) => !v)
            setRenamingId(null)
            setRemovingId(null)
          }}
        >
          <span className="nav-ico">🌿</span>
          <span>
            <strong>我的花園</strong>
            <small>{flowers.length} 株已種植</small>
          </span>
        </button>
        <button type="button" className="nav-action" onClick={onToggleSound}>
          <span className="nav-ico">🎵</span>
          <span>
            <strong>音樂</strong>
            <small>
              {soundOn
                ? bgmTrack
                  ? bgmTrack.title
                  : '背景音樂開啟'
                : '背景音樂關閉'}
            </small>
          </span>
        </button>
      </nav>

      <p className="footer-hint">
        {handEnabled
          ? '捏合摘花或用滑鼠拖曳移動 · 左右揮手讓風來'
          : '拖曳花束可移動位置 · 輕觸花朵查看卡片'}
      </p>

      {listOpen && (
        <aside className="garden-list">
          <header>
            <h3>已種植的花</h3>
            <button
              type="button"
              onClick={() => {
                setListOpen(false)
                setRenamingId(null)
                setRemovingId(null)
              }}
            >
              關閉
            </button>
          </header>
          <p className="garden-list-hint">種錯了可以改名，或把花移出花園。</p>
          {flowers.length === 0 ? (
            <p className="garden-list-empty">花園裡還沒有花</p>
          ) : (
            <ul>
              {flowers.map((f) => {
                const stage = getGrowthStage(f.plantedAt)
                const days = daysSincePlanted(f.plantedAt)
                return (
                  <li key={f.id}>
                    <div className="list-row">
                      <button type="button" onClick={() => openFlower(f)}>
                        <span className="list-plant">
                          <PlantSprite flower={f} showLabel={false} />
                        </span>
                        <span>
                          <strong>{f.name}</strong>
                          <small>
                            {GROWTH_LABEL[stage]} · 第 {days} 天
                          </small>
                        </span>
                      </button>
                      <div className="list-actions">
                        <button
                          type="button"
                          onClick={() => {
                            setRemovingId(null)
                            setRenamingId((id) => (id === f.id ? null : f.id))
                          }}
                        >
                          改名
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(null)
                            setRemovingId((id) => (id === f.id ? null : f.id))
                          }}
                        >
                          移出
                        </button>
                      </div>
                    </div>
                    {renamingId === f.id && (
                      <div className="list-rename">
                        <p>改成哪一種花？位置和照片會保留。</p>
                        <div className="list-rename-grid">
                          {renameChoices.map((plant) => (
                            <button
                              key={plant.id}
                              type="button"
                              className={
                                plant.id === f.plantId ? 'is-current' : ''
                              }
                              onClick={() => {
                                onRenameFlower(f.id, plant)
                                setRenamingId(null)
                              }}
                            >
                              {plant.name}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {removingId === f.id && (
                      <div className="list-remove">
                        <p>將「{f.name}」移出花園？</p>
                        <div className="list-remove-actions">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteFlower(f.id)
                              setRemovingId(null)
                            }}
                          >
                            確定移出
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemovingId(null)}
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      )}
    </div>
  )
}
