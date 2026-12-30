/** What is drawn over the shots of a comparison: the centre and CEP of each subject, and rings around the stray shots. No part of it takes a tap. */
import type { Point } from '@rangefoundry/session-model'
import type { View } from '@rangefoundry/svg-drawings/target'
import { si } from '@rangefoundry/units'
import type { ReactElement, ReactNode } from 'react'
import { aboutText, type Display, forSizes, shown } from './format.ts'
import { around, type Label, linesOf, placed } from './label-places.ts'
import { useText } from './text.ts'

/** One subject of a comparison, its shots about its centre. */
export interface Overlay {
  label: string
  shots: readonly Point[]
  /** Those that stand out: the others are pale. */
  lit?: readonly Point[] | undefined
  /** Its letter on the target, beside its CEP and its stray shots. */
  letter?: string | undefined
  /** The radius of its CEP, m. */
  cep?: number | undefined
  /** So many of the shots have an estimated place. */
  estimated?: number | undefined
  /** The shots to ring, by their number in their group. */
  strays?: readonly { number: number; at: Point }[]
}

/** Each at least 4.5:1 on white, for the texts, and 3:1 on the dark page, for the markers. On paper `--overlay` is the one ink of all: a printer in black and white draws a colour as dots. */
export const overlayColours: readonly string[] = [
  'var(--overlay, var(--mantine-color-blue-filled))',
  'var(--overlay, #c9430c)',
  'var(--overlay, var(--mantine-color-teal-9))',
  'var(--overlay, var(--mantine-color-grape-7))',
]
/** `colour` for letters, lighter on the dark page: at least 4.5:1. */
const letterColour = (colour: string) => `light-dark(${colour}, color-mix(in srgb, ${colour} 50%, #fff))`
/** So that the circles differ by more than colour. */
const dashes = [undefined, '9 4', '2 4', '10 3 2 3']

const drawn = (p: Point) => ({ x: p.x * 1000, y: p.y * -1000 })

/** The points the circles reach, m, so that the view holds them. */
export const reachOf = (overlays: readonly Overlay[]): Point[] =>
  overlays.flatMap(({ cep }) =>
    cep === undefined ? [] : [si<'length'>(cep), si<'length'>(-cep)].map((v) => ({ x: v, y: v })),
  )

const cepsOf = (overlays: readonly Overlay[]) =>
  overlays.flatMap(({ cep, estimated, letter = '' }, i) => (cep === undefined ? [] : [{ cep, estimated, letter, i }]))

/** Points around the centre, close enough that the lines between them are the circle. */
const circleOf = (r: number) =>
  Array.from({ length: 49 }, (_, i) => ({ x: r * Math.cos((i * Math.PI) / 24), y: r * Math.sin((i * Math.PI) / 24) }))

const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
/** The page shows through the drawing, dark in the dark theme; on paper it is white. */
const ground = 'var(--mantine-color-body)'
const ink = 'var(--mantine-color-text)'
const edge = { ...line, stroke: ground, strokeWidth: 5, strokeOpacity: 0.85 }

/** The CEP of each of `overlays`, under their shots. The edges come first, so that one circle shows through the gaps of another as large. */
export function OverlayCircles({ overlays }: { overlays: readonly Overlay[] }): ReactElement {
  const ceps = cepsOf(overlays)
  return (
    <g aria-hidden="true" pointerEvents="none">
      {ceps.map(({ cep, letter }) => (
        <circle key={letter} r={cep * 1000} {...edge} />
      ))}
      {ceps.map(({ cep, letter, i }) => (
        <circle
          key={letter}
          data-cep={letter}
          r={cep * 1000}
          {...line}
          stroke={overlayColours[i % 4]}
          strokeWidth={2.25}
          strokeDasharray={dashes[i % 4]}
        />
      ))}
    </g>
  )
}

interface OverlayValuesProps {
  overlays: readonly Overlay[]
  view: View
  display: Display
  /** Every length is as large as its angle is at this distance, m. */
  angleAt?: number | undefined
  /** The least height of the letters that can be read, mm. */
  leastSize: number
  /** A text in the drawing. */
  letters: (props: {
    x: number
    y: number
    size: number
    anchor: 'middle'
    colour: string | undefined
    edge: string
    children: ReactNode
  }) => ReactElement
}

/** The centre, the rings and the texts of `overlays`, over their shots. */
export function OverlayValues(props: OverlayValuesProps): ReactElement | null {
  const { overlays, view, display, angleAt, leastSize, letters: Letters } = props
  const t = useText()
  const ceps = cepsOf(overlays)
  const strays = overlays.flatMap(({ strays: own = [], letter = '' }) =>
    own.map(({ number, at }) => ({ ...drawn(at), text: `${t('shot.title', { n: number })} (${letter})` })),
  )
  if (ceps.length + strays.length === 0) return null
  const size = Math.max(view.r * 0.065, leastSize)
  const ring = view.r * 0.055
  const sizeText = (length: number) =>
    angleAt === undefined ? shown('length', forSizes(display), length) : shown('correction', display, length / angleAt)
  const labels: Label[] = [
    ...strays.map(({ text, x, y }, i) => ({
      key: `s${i}`,
      text,
      size,
      spots: around({ x, y, r: ring }, { text, size }, [0.1, 0.35, 0.6, 0.9, 1.2]),
    })),
    ...ceps.map(({ cep, estimated, letter, i }) => {
      const text = `${t('stat.cep')} ${letter} ${aboutText(sizeText(cep), estimated)}`
      const gaps = [0.15, 0.6, 1.2, 1.6, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 12]
      const spots = around({ x: 0, y: 0, r: cep * 1000 }, { text, size }, gaps)
      return { key: letter, text, size, colour: letterColour(overlayColours[i % 4] ?? ink), spots }
    }),
  ]
  const marks = [
    ...overlays.flatMap((o) => o.shots.map((p) => ({ ...drawn(p), r: view.r * 0.03 }))),
    ...strays.map(({ x, y }) => ({ x, y, r: ring })),
    // half a line of 2.25 px, where the least letters are 11 px high
    ...ceps.flatMap(({ cep }) => linesOf(circleOf(cep * 1000), leastSize / 9)),
  ]
  const area = { x: view.cx - view.w / 2, y: -view.cy - view.h / 2, w: view.w, h: view.h }
  const k = view.r * 0.04
  return (
    <g aria-hidden="true" pointerEvents="none" data-overlay-values>
      {/* the centre of every subject */}
      <path d={`M${-k} 0H${k}M0 ${-k}V${k}`} {...edge} />
      <path d={`M${-k} 0H${k}M0 ${-k}V${k}`} {...line} stroke={ink} strokeWidth={2} />
      {strays.map(({ text, x, y }) => (
        <g key={text}>
          <circle cx={x} cy={y} r={ring} {...edge} />
          <circle data-stray cx={x} cy={y} r={ring} {...line} stroke={ink} strokeWidth={2.5} />
        </g>
      ))}
      {placed(labels, marks, area).map(({ key, text, at, colour }) => (
        // the letters stand on their base line, about a third of their height under the middle
        <Letters
          key={key}
          anchor="middle"
          x={at.x}
          y={at.y + size * 0.36}
          size={size}
          colour={colour ?? ink}
          edge={ground}
        >
          {text}
        </Letters>
      ))}
    </g>
  )
}
