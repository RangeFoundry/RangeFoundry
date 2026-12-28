import { Portal } from '@mantine/core'
import { type ReactElement, type ReactNode, useCallback, useState } from 'react'

/** A point, y down. */
interface Spot {
  x: number
  y: number
}

/** The part of the screen that can be seen, client px. */
interface Screen extends Spot {
  width: number
  height: number
}

/** The window keeps this far from the edges of the screen, px. */
const margin = 8
/** So much around a finger's place it covers itself, px. */
const covers = 36
/** The share of the window's width that a hole takes: its edge shows well, and those around it are in view. */
const holeShare = 0.22
/** A hole on a photo from afar gets no larger than this allows: else each px of the finger would move it by its own width. */
const maxZoom = 8

const corners = ['top left', 'top right', 'bottom left', 'bottom right'] as const
type Corner = (typeof corners)[number]

/** How wide and high the window is: as wide as mostly leaves it room above the hand on a phone. */
export const loupeSide = ({ width, height }: Screen): number => Math.min(240, width * 0.55, height - 2 * margin)

/** Where the window stands in a corner of the screen: its left and top edge. */
export const loupePlace = (corner: Corner, screen: Screen): Spot => {
  const side = loupeSide(screen)
  return {
    x: screen.x + (corner.endsWith('left') ? margin : screen.width - margin - side),
    y: screen.y + (corner.startsWith('top') ? margin : screen.height - margin - side),
  }
}

/** The corner for a finger at `finger`: the one it is in while the finger stays clear of it, else the first that is free, those above the hand before the others. */
export function loupeCorner(finger: Spot, screen: Screen, now: Corner = 'top left'): Corner {
  const side = loupeSide(screen)
  const isFree = (corner: Corner) => {
    const { x, y } = loupePlace(corner, screen)
    const dx = Math.max(x - finger.x, finger.x - x - side, 0)
    const dy = Math.max(y - finger.y, finger.y - y - side, 0)
    return Math.hypot(dx, dy) >= covers
  }
  return [now, ...corners].find(isFree) ?? now
}

/** How many times the window enlarges the drawing, on which a hole is `hole` screen px wide: every hole is as large in it, also where the drawing itself is enlarged further. */
export const loupeZoom = (hole: number, side: number): number => Math.min((holeShare * side) / hole, maxZoom)

/** What can be seen of `area`, which is as large as the screen: of a page that is itself enlarged only a part. */
function seenOf(area: HTMLElement): Screen {
  const { left, top, right, bottom } = area.getBoundingClientRect()
  const view = area.ownerDocument.defaultView?.visualViewport
  const [x, y] = [Math.max(left, view?.offsetLeft ?? left), Math.max(top, view?.offsetTop ?? top)]
  return {
    x,
    y,
    width: Math.min(right, view ? view.offsetLeft + view.width : right) - x,
    height: Math.min(bottom, view ? view.offsetTop + view.height : bottom) - y,
  }
}

/** A window in a corner of the screen with what a finger covers: the drawing again, enlarged around `of`. */
export function Loupe(props: {
  /** Where the finger is, client px. */
  finger: Spot
  /** The point in the middle of the window. */
  of: Spot
  /** Units of the drawing per screen px. */
  k: number
  /** The diameter of a hole, in units of the drawing. */
  hole: number
  /** `unit`: units of the drawing per px of the window. */
  children: (unit: number) => ReactNode
}): ReactElement {
  const { finger, of, k, hole, children } = props
  const [screen, setScreen] = useState<Screen>()
  const [last, setLast] = useState<Corner>()
  const measure = useCallback((e: HTMLDivElement | null) => {
    if (e) setScreen(seenOf(e))
  }, [])
  const corner = screen && loupeCorner(finger, screen, last)
  if (corner !== last) setLast(corner)
  const side = screen ? loupeSide(screen) : 0
  const unit = k / loupeZoom(hole / k, side)
  const seen = side * unit
  const place = screen && corner && loupePlace(corner, screen)
  return (
    <Portal>
      <div
        ref={measure}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset:
            'env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)',
          zIndex: 1000,
          pointerEvents: 'none',
        }}
      >
        {place && (
          <svg
            data-loupe
            width={side}
            height={side}
            viewBox={`${of.x - seen / 2} ${of.y - seen / 2} ${seen} ${seen}`}
            style={{
              position: 'fixed',
              left: place.x,
              top: place.y,
              borderRadius: 12,
              background: 'var(--mantine-color-body)',
              boxShadow: '0 0 0 2px #fff, 0 0 0 3.5px #212529, 0 4px 16px rgb(0 0 0 / 40%)',
            }}
          >
            {children(unit)}
          </svg>
        )}
      </div>
    </Portal>
  )
}
