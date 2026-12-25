/** What to say before the shot, from a small copy of the camera's picture and how the phone is held; and the outline to line the target up in. */
import type { PrintedFace } from './target-face.ts'

export type Hint = 'dark' | 'glare' | 'moving' | 'tilted'

// shortcut: limits set on made-up pictures, not on phones at a range; tune them when users get wrong or missing hints
/** The brightest tenth of the picture, the paper, is darker than this. */
const darkPaper = 90
const blown = 250
const blownShare = 0.08
/** Mean change of a pixel between two looks. */
const movingChange = 14
/** Degrees off upright or flat. */
const tiltLimit = 12

/** The brightness of each pixel of RGBA data, 0 to 255. */
export function brightness(rgba: Uint8ClampedArray): Uint8Array {
  const out = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < out.length; i++)
    out[i] = Math.round(0.299 * (rgba[4 * i] ?? 0) + 0.587 * (rgba[4 * i + 1] ?? 0) + 0.114 * (rgba[4 * i + 2] ?? 0))
  return out
}

/** Degrees between the phone and the nearer of upright and flat, the ways a target hangs or lies; from a deviceorientation event. */
export function tiltOf(beta: number, gamma: number): number {
  const rad = Math.PI / 180
  // how much the screen faces up or down: 0 upright, 1 flat
  const up = Math.min(1, Math.abs(Math.cos(beta * rad) * Math.cos(gamma * rad)))
  return Math.min(Math.asin(up), Math.acos(up)) / rad
}

/** The one hint that matters most now; undefined when the picture is good. `before` is the brightness one look ago. */
export function hintFor(now: Uint8Array, before: Uint8Array | undefined, tilt: number | undefined): Hint | undefined {
  const sorted = now.toSorted()
  if ((sorted[Math.floor(sorted.length * 0.9)] ?? 0) < darkPaper) return 'dark'
  if (now.filter((v) => v >= blown).length > blownShare * now.length) return 'glare'
  if (before) {
    const change = now.reduce((sum, v, i) => sum + Math.abs(v - (before[i] ?? 0)), 0) / now.length
    if (change > movingChange) return 'moving'
  }
  return tilt !== undefined && tilt > tiltLimit ? 'tilted' : undefined
}

export interface Outline {
  /** Any unit: only the ratio counts. */
  width: number
  height: number
  round: boolean
}

const ringShape = ({ diameter, height, shape = 'circle' }: PrintedFace['rings'][number]) => ({
  width: diameter.value,
  height: height?.value ?? diameter.value,
  round: shape === 'circle',
})

/** The shape of the printed target: its paper, else its rings and black; a square for an unknown face. */
export function outlineOf(
  face: Pick<PrintedFace, 'rings' | 'blackDiameter' | 'blackHeight' | 'bulls' | 'paper'> | undefined,
): Outline {
  if (face?.paper) return { width: face.paper.width.value, height: face.paper.height.value, round: false }
  const outer = face?.rings[0]
  if (!face || !outer) return { width: 1, height: 1, round: false }
  const ring = ringShape(outer)
  const black = face.blackDiameter.value
  const width = Math.max(ring.width, black)
  const height = Math.max(ring.height, face.blackHeight?.value ?? black)
  const reach = (axis: 'x' | 'y') => {
    const at = face.bulls?.map((b) => b[axis].value) ?? [0]
    return Math.max(...at) - Math.min(...at)
  }
  return {
    width: width + reach('x'),
    height: height + reach('y'),
    round: !face.bulls && ring.round,
  }
}
