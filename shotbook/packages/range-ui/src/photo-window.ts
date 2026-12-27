/** The part of a photo in view: its top left corner and width in photo px; its height follows the photo's shape. */
export interface PhotoWindow {
  x: number
  y: number
  w: number
}

export interface PhotoSize {
  width: number
  height: number
}

/** A point of the photo, px, y down. */
export interface PhotoPoint {
  x: number
  y: number
}

const maxZoom = 16

export const wholePhoto = (size: PhotoSize): PhotoWindow => ({ x: 0, y: 0, w: size.width })

export const windowHeight = (view: PhotoWindow, size: PhotoSize): number => (view.w * size.height) / size.width

const between = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/** `view` kept on the photo, at most `maxZoom` times enlarged. */
function kept(view: PhotoWindow, size: PhotoSize): PhotoWindow {
  const w = between(view.w, size.width / maxZoom, size.width)
  return {
    x: between(view.x, 0, size.width - w),
    y: between(view.y, 0, size.height - (w * size.height) / size.width),
    w,
  }
}

/** `view` enlarged `by` times; photo point `at` keeps its place on the screen. */
export function zoomed(view: PhotoWindow, size: PhotoSize, by: number, at: PhotoPoint): PhotoWindow {
  const k = between(view.w / by, size.width / maxZoom, size.width) / view.w
  return kept({ x: at.x - (at.x - view.x) * k, y: at.y - (at.y - view.y) * k, w: view.w * k }, size)
}

/** `view` moved by photo px. */
export const panned = (view: PhotoWindow, size: PhotoSize, dx: number, dy: number): PhotoWindow =>
  kept({ ...view, x: view.x + dx, y: view.y + dy }, size)

/** `view` after a pinch on a drawing `width` screen px wide: the point that was between the fingers at `from` is at `to`, screen px from the corner of the drawing, and all is `by` times larger, as far as the photo allows. */
export function pinched(
  view: PhotoWindow,
  size: PhotoSize,
  { by, from, to }: { by: number; from: PhotoPoint; to: PhotoPoint },
  width: number,
): PhotoWindow {
  const k = view.w / width
  const near = zoomed(view, size, by, { x: view.x + from.x * k, y: view.y + from.y * k })
  return panned(near, size, ((from.x - to.x) * near.w) / width, ((from.y - to.y) * near.w) / width)
}

export const middleOf = (view: PhotoWindow, size: PhotoSize): PhotoPoint => ({
  x: view.x + view.w / 2,
  y: view.y + windowHeight(view, size) / 2,
})

/** `view` moved so `p` is in its middle, when it is outside; else as it is. */
export function showing(view: PhotoWindow, size: PhotoSize, p: PhotoPoint): PhotoWindow {
  const inside = p.x >= view.x && p.y >= view.y && p.x <= view.x + view.w && p.y <= view.y + windowHeight(view, size)
  if (inside) return view
  const middle = middleOf(view, size)
  return panned(view, size, p.x - middle.x, p.y - middle.y)
}

/** `p` moved onto the photo. */
export const onPhotoArea = (p: PhotoPoint, size: PhotoSize): PhotoPoint => ({
  x: between(p.x, 0, size.width),
  y: between(p.y, 0, size.height),
})

/** `p` moved into the view. */
export const inView = (p: PhotoPoint, view: PhotoWindow, size: PhotoSize): PhotoPoint => ({
  x: between(p.x, view.x, view.x + view.w),
  y: between(p.y, view.y, view.y + windowHeight(view, size)),
})

/** The index of the item nearest to `p` within `reach` px, or undefined. */
export function nearest(items: readonly PhotoPoint[], p: PhotoPoint, reach: number): number | undefined {
  let best: number | undefined
  let bestDistance = reach
  for (const [i, item] of items.entries()) {
    const d = Math.hypot(item.x - p.x, item.y - p.y)
    if (d <= bestDistance) [best, bestDistance] = [i, d]
  }
  return best
}

/** The index of the nearest item when `p` is within its radius. */
export function crossed(items: readonly (PhotoPoint & { r: number })[], p: PhotoPoint): number | undefined {
  const i = nearest(items, p, Number.POSITIVE_INFINITY)
  const item = i === undefined ? undefined : items[i]
  return item && Math.hypot(item.x - p.x, item.y - p.y) <= item.r ? i : undefined
}

/** A pointer that moves less, screen px, taps. */
export const still = 6

/** A box dragged from one corner to the other. */
export interface DragBox {
  from: PhotoPoint
  to: PhotoPoint
}

/** The indexes of the items inside `box`, whichever way it was dragged. */
export const inBox = (items: readonly PhotoPoint[], { from, to }: DragBox): number[] =>
  items.flatMap((p, i) => {
    const inside =
      p.x >= Math.min(from.x, to.x) &&
      p.x <= Math.max(from.x, to.x) &&
      p.y >= Math.min(from.y, to.y) &&
      p.y <= Math.max(from.y, to.y)
    return inside ? [i] : []
  })

/** The photo with room beside it, so that it has the shape of the area it is shown in; `left` and `top`: where the photo lies. The room above and below it is all below, where the buttons are: always some, so that every hole can be moved clear of them. */
export interface PhotoFrame extends PhotoSize {
  left: number
  top: number
  /** The share of the height that the buttons cover at the lower edge. */
  covered: number
}

/** What the buttons on the photo cover at its lower edge, screen px. */
const buttons = 60

/** The frame of `photo` for `area` (screen px); the photo itself while the area has no size. */
export function framed(photo: PhotoSize, area?: PhotoSize): PhotoFrame {
  if (!area || !(area.width > 0 && area.height > 0)) return { ...photo, left: 0, top: 0, covered: 0 }
  const shape = area.width / area.height
  const width = Math.max(photo.width, photo.height * shape * (area.height / Math.max(area.height - buttons, 1)))
  const height = width / shape
  return { width, height, left: (width - photo.width) / 2, top: 0, covered: Math.min(buttons / area.height, 0.5) }
}

/** The view `w` wide with `middle` in its middle, as far as the edges allow. */
export const centred = (middle: PhotoPoint, w: number, size: PhotoSize): PhotoWindow =>
  kept({ x: middle.x - w / 2, y: middle.y - (w * size.height) / size.width / 2, w }, size)

/** The view that shows all `points` with a twentieth of their extent free on each side, clear of the buttons. */
export function around(points: readonly PhotoPoint[], size: PhotoFrame): PhotoWindow {
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)]
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const shape = size.width / size.height
  const w = 1.1 * Math.max(right - left, ((bottom - top) * shape) / (1 - size.covered))
  const under = (size.covered * w) / shape / 2
  return centred({ x: (left + right) / 2, y: (top + bottom) / 2 + under }, w, size)
}
