import type { GestureState } from '../lib/handGesture'

type Props = {
  x: number
  y: number
  state: GestureState
  active: boolean
}

export function HandCursor({ x, y, state, active }: Props) {
  const pinching = state === 'grab' || state === 'move'

  if (!active) return null

  return (
    <div
      className={`hand-cursor state-${state} ${pinching ? 'is-pinch' : ''}`}
      style={{ left: `${x}%`, top: `${y}%` }}
      aria-hidden
    >
      <span className="hand-core" />
      <span className="hand-ring" />
      {pinching && <span className="hand-trail" />}
    </div>
  )
}
