import { decimalMark } from '@rangefoundry/locale-format'
import {
  type Arc,
  type Arrowhead,
  arrowheadCorners,
  face,
  type Label,
  type Layout,
  type LineSegment,
  type PartPoint,
  svgPath,
} from '@rangefoundry/svg-drawings'
import type { FigureModel } from '@rangefoundry/svg-drawings/cartridge'
import { type ReactElement, useId } from 'react'
import { shownAngle } from './format.ts'

const n = (x: number) => Number(x.toFixed(2))
/** Drawing units per mm: on screen one unit is one CSS px at full size. */
const unit = face.pxPerMm

/** The ink of each part in the light and the dark theme. */
const ink = {
  outline: 'light-dark(#111111, #ececec)',
  edge: 'light-dark(#777777, #8f8f8f)',
  rule: 'light-dark(#1f3f5f, #9cc4ea)',
  thin: '#808080',
  flag: 'light-dark(#8a4b00, #f0b46a)',
  marked: 'light-dark(#c2410c, #ffb27a)',
}

const segPath = (segs: LineSegment[]) => segs.map((s) => svgPath([s.a, s.b])).join('')

const tipPath = (tips: Arrowhead[]) => tips.map((t) => svgPath(arrowheadCorners(t), true)).join('')

const arcPath = ({ c, r, from, to }: Arc) => {
  const p0: PartPoint = [c[0] + r * Math.cos(from), c[1] + r * Math.sin(from)]
  const p1: PartPoint = [c[0] + r * Math.cos(to), c[1] + r * Math.sin(to)]
  const large = Math.abs(to - from) > Math.PI ? 1 : 0
  return `M${n(p0[0])} ${n(p0[1])}A${n(r)} ${n(r)} 0 ${large} ${to > from ? 1 : 0} ${n(p1[0])} ${n(p1[1])}`
}

/** The text's rotation in the part frame so it reads left to right or bottom to top on the screen, where the part stands upright. */
function rotation({ dir: [ux, uy] }: Label) {
  let a = (Math.atan2(-ux, uy) * 180) / Math.PI
  if (a >= 90 - 1e-9) a -= 180
  if (a < -90 - 1e-9) a += 180
  return n(a + 90)
}

/** The symbol a dimension stands for; not the note flags and lengths the sheet does not give. */
const symbolOf = (owner: string) => (/^(flag|detail) |−|^(axis|outline)$/.test(owner) ? undefined : owner)

interface MarkProps {
  /** The symbol of the dimension drawn in the mark colour. */
  marked?: string | undefined
  /** A dimension was tapped or pointed at. */
  onMark?: ((symbol: string) => void) | undefined
}

/** A label's text; a flag in its ring. */
function Text({ l, em, language, marked, onMark }: { l: Label; em: number; language: string } & MarkProps) {
  const symbol = symbolOf(l.owner)
  const mark = symbol && onMark ? () => onMark(symbol) : undefined
  const own = symbol !== undefined && symbol === marked ? ink.marked : ink.rule
  const text = (
    <text
      x={n(l.c[0])}
      y={n(l.c[1] + 0.25 * em)}
      textAnchor="middle"
      transform={`rotate(${rotation(l)} ${n(l.c[0])} ${n(l.c[1])})`}
      fill={l.ring ? ink.flag : own}
      style={mark && { cursor: 'pointer' }}
      onClick={mark}
      onPointerEnter={mark}
    >
      {/* rounded here, not in the layout: the shorter text stays inside its place */}
      {l.text
        .replace(/ ([\d.]+)°/, (_, degrees) => ` ${shownAngle(Number(degrees), language)}`)
        .replaceAll('.', decimalMark(language))}
    </text>
  )
  if (!l.ring) return text
  return (
    <g>
      <circle cx={n(l.c[0])} cy={n(l.c[1])} r={n(l.w / 2)} fill="none" stroke={ink.flag} strokeWidth={0.06} />
      {text}
    </g>
  )
}

/** The lines, arcs and arrowheads of the dimension `owner`, over its own in the mark colour. */
const Mark = ({ layout, owner }: { layout: Layout; owner: string }) => (
  <g data-marked={owner}>
    <path
      d={
        segPath(layout.segs.filter((x) => x.owner === owner)) +
        layout.arcs
          .filter((x) => x.owner === owner)
          .map(arcPath)
          .join('')
      }
      fill="none"
      stroke={ink.marked}
      strokeWidth={0.1}
    />
    <path d={tipPath(layout.arrowheads.filter((x) => x.owner === owner))} fill={ink.marked} />
  </g>
)

function Dimensions({ layout, em, language, ...mark }: { layout: Layout; em: number; language: string } & MarkProps) {
  const rules = layout.segs.filter((s) => s.kind === 'rule')
  const thin = layout.segs.filter((s) => s.kind === 'thin')
  return (
    <g fontSize={n(em)}>
      <path d={segPath(thin)} fill="none" stroke={ink.thin} strokeWidth={0.042} />
      <path d={segPath(rules) + layout.arcs.map(arcPath).join('')} fill="none" stroke={ink.rule} strokeWidth={0.06} />
      <path d={tipPath(layout.arrowheads)} fill={ink.rule} />
      {mark.marked && <Mark layout={layout} owner={mark.marked} />}
      {layout.labels.map((l) => (
        <Text key={l.owner} l={l} em={em} language={language} {...mark} />
      ))}
    </g>
  )
}

/** The section: filled, its edge lines, the outline and the axis. */
function Part({ id, model }: { id: string; model: FigureModel }) {
  const { cartridge, axis } = model
  if (!cartridge) return null
  return (
    <>
      <defs>
        <path id={`${id}-c`} d={cartridge.section} />
        <clipPath id={`${id}-cartridge`}>
          <use href={`#${id}-c`} />
        </clipPath>
      </defs>
      <use href={`#${id}-c`} fill="var(--mantine-color-body)" />
      <g clipPath={`url(#${id}-cartridge)`} fill="none">
        <path d={cartridge.edges} stroke={ink.edge} strokeWidth={0.12} />
        {/* drawn twice as wide and cut to the section: its outer edge is the size */}
        <use href={`#${id}-c`} stroke={ink.outline} strokeWidth={0.24} />
      </g>
      {axis.cartridge && (
        <path
          d={`M${n(axis.cartridge[0])} 0H${n(axis.cartridge[1])}`}
          stroke={ink.thin}
          strokeWidth={0.042}
          strokeDasharray={face.axisDash.join(' ')}
        />
      )}
    </>
  )
}

/** The scale bar with its length. */
function Scale({ model: { scale, em }, language }: { model: FigureModel; language: string }) {
  const { x, y, length, label } = scale
  return (
    <g fontSize={n(em)}>
      <path
        d={`M${n(x)} ${n(y - 0.3 * em)}V${n(y)}H${n(x + length)}V${n(y - 0.3 * em)}`}
        fill="none"
        stroke={ink.rule}
        strokeWidth={0.06}
      />
      <text x={n(x + length + 0.4 * em)} y={n(y)} fill={ink.rule}>
        {label.replaceAll('.', decimalMark(language))}
      </text>
    </g>
  )
}

/** The width at which the text of a figure is 11 px high. */
const readableWidth = ({ em, frame: [, , w] }: FigureModel) => `${Math.ceil((w * face.minTextPx) / n(em))}px`

/** A figure upright, head at the bottom, at 8 px per mm, fitted to its column and the height of the window, but no smaller than 11 px text: a narrower column scrolls. */
export function TechnicalDrawing({
  title,
  model,
  tallest = model.frame[3],
  language,
  ...mark
}: {
  title: string
  model: FigureModel
  /** The height in mm the window fits, the tallest figure of a record (one scale). */
  tallest?: number | undefined
  language: string
} & MarkProps): ReactElement {
  const id = useId()
  const { em, frame, layers } = model
  const [x, y, w, h] = frame
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable to scroll by keyboard
    <div role="group" aria-label={title} tabIndex={0} style={{ overflowX: 'auto' }}>
      <svg
        role="img"
        aria-label={title}
        viewBox={[x, y, w, h].map((v) => n(v * unit)).join(' ')}
        style={{
          display: 'block',
          margin: '0 auto',
          // the case stands out in the colour of the page
          background: 'light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-6))',
          borderRadius: 'var(--mantine-radius-md)',
          maxWidth: '100%',
          minWidth: readableWidth(model),
          height: 'auto',
          width: `min(${n(w * unit)}px, max((100svh - 12rem) * ${(w / tallest).toFixed(4)}, ${readableWidth(model)}))`,
          // as wide as the layout reckons with
          fontFamily: 'drawing, sans-serif',
          fontKerning: 'none',
          fontVariantNumeric: 'normal',
          textRendering: 'geometricPrecision',
        }}
      >
        <g transform={`scale(${unit})`}>
          <g transform="rotate(-90)">
            <Part id={id} model={model} />
            {layers.cartridge && <Dimensions layout={layers.cartridge} em={em} language={language} {...mark} />}
          </g>
          <Scale model={model} language={language} />
        </g>
      </svg>
    </div>
  )
}
