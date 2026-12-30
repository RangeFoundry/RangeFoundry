/** The values of a group drawn on its target: lines, circles and ellipses under the shots, and texts beside them. No part of it takes a tap. */
import type { Shot } from '@rangefoundry/session-model'
import type { GroupEllipse, GroupShape, GroupStats } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { View } from '@rangefoundry/svg-drawings/target'
import { type ReactElement, type ReactNode, type SVGAttributes, useId } from 'react'
import { aboutText, type Display, forSizes, shown } from './format.ts'
import { around, type Label, linesOf, type Mark, placed, textBox } from './label-places.ts'
import { badgesOf, Digits, markOfBadge, type Plate, Times } from './Plates.tsx'
import { useText } from './text.ts'

/** What can be shown on the target, in the order of the switches. */
export const overlayKeys = [
  'extremeSpread',
  'offset',
  'cep',
  'meanRadius',
  'size',
  'sd1',
  'sd2',
  'sd3',
  'density',
  'numbers',
  'values',
  'aim',
] as const
export type OverlayKey = (typeof overlayKeys)[number]

/** On until the user chooses; a shot without a score shows its number. */
export const defaultOverlays: readonly OverlayKey[] = ['values', 'aim', 'offset', 'extremeSpread']

type LineKey = Exclude<OverlayKey, 'density' | 'numbers' | 'values' | 'aim'>
/** Each line has a colour and a pattern of its own, so that the colour is never needed; at least 4.5:1 on its white edge. */
export const overlayLines: Record<LineKey, { colour: string; dash?: string }> = {
  extremeSpread: { colour: '#c2410c' },
  offset: { colour: '#a61e4d', dash: '2 3' },
  cep: { colour: '#5f3dc4' },
  meanRadius: { colour: '#8a5a00', dash: '2 4' },
  size: { colour: '#0b7285', dash: '10 3 2 3' },
  sd1: { colour: '#2b6e35', dash: '9 4' },
  sd2: { colour: '#2b6e35', dash: '9 4' },
  sd3: { colour: '#2b6e35', dash: '9 4' },
}

const sds = [
  ['sd1', 1],
  ['sd2', 2],
  ['sd3', 3],
] as const

/** The half axes of `e`, `k` times as long, mm; shots in one row have a line, where a browser would draw nothing for an ellipse without height. */
const axes = (e: GroupEllipse, k: number, least: number) => ({
  rx: Math.max(e.semiMajor * 1000 * k, least),
  ry: Math.max(e.semiMinor * 1000 * k, least),
})

/** A point of the target as the drawing has it: mm, y down, from the bull with its centre at `bull`. */
const drawnFrom = (bull: { x: number; y: number }) => (p: { x: number; y: number }) => ({
  x: (p.x + bull.x) * 1000,
  y: -(p.y + bull.y) * 1000,
})

type LineStyle = Pick<
  SVGAttributes<SVGElement>,
  'fill' | 'vectorEffect' | 'stroke' | 'strokeWidth' | 'strokeOpacity' | 'strokeDasharray'
>

/** What `of` draws, first with a white edge, which keeps it readable on black and on a photo. */
export function Cased(props: { of: LineKey; children: (line: LineStyle) => ReactNode }): ReactElement {
  const style = overlayLines[props.of]
  const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <>
      {props.children({ ...line, stroke: '#fff', strokeWidth: 5, strokeOpacity: 0.85 })}
      {props.children({ ...line, stroke: style.colour, strokeWidth: 2.25, strokeDasharray: style.dash })}
    </>
  )
}

export interface GroupOverlayProps {
  /** Without them nothing but the numbers is drawn. */
  stats:
    | Pick<
        GroupStats,
        'shape' | 'cep' | 'meanRadius' | 'extremeSpread' | 'width' | 'height' | 'aimOffset' | 'measured' | 'estimated'
      >
    | undefined
  show: readonly OverlayKey[]
  /** The centre of the bull that is shown, m; the middle of the target on a face with one. */
  bull: { x: number; y: number }
  view: View
}

type Drawn = { x: number; y: number }

interface EllipseProps {
  e: GroupEllipse
  turned: string
  /** The least half axis, mm. */
  least: number
}

/** The darker, the more shots land there with normal scatter: the normal curve out to 3 SD. */
function Density({ e, turned, least }: EllipseProps): ReactElement {
  const id = useId()
  return (
    <>
      <radialGradient id={id}>
        {[0, 0.5, 1, 1.5, 2, 2.5, 3].map((k) => (
          <stop key={k} offset={k / 3} stopColor="#e8590c" stopOpacity={0.75 * Math.exp((-k * k) / 2)} />
        ))}
      </radialGradient>
      <ellipse data-overlay="density" {...axes(e, 3, least)} transform={turned} fill={`url(#${id})`} />
    </>
  )
}

/** The ellipses of the SD in `show`. */
const Sds = ({ e, turned, least, show }: EllipseProps & { show: readonly OverlayKey[] }): ReactElement => (
  <>
    {sds
      .filter(([key]) => show.includes(key))
      .map(([key, k]) => (
        <Cased key={key} of={key}>
          {(line) => <ellipse data-overlay={key} {...axes(e, k, least)} transform={turned} {...line} />}
        </Cased>
      ))}
  </>
)

/** Pale rings where the shots `at` count that hit another bull. */
const Elsewhere = ({ at, r }: { at: readonly Drawn[]; r: number }): ReactElement => (
  <>
    {at.map((p, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
      <g key={i} data-elsewhere fill="none" opacity={0.7}>
        <circle cx={p.x} cy={p.y} r={r} stroke="#fff" strokeWidth={4} vectorEffect="non-scaling-stroke" />
        <circle cx={p.x} cy={p.y} r={r} stroke="#495057" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </g>
    ))}
  </>
)

const Line = ({ of, a, b }: { of: LineKey; a: Drawn; b: Drawn }): ReactElement => (
  <Cased of={of}>{(line) => <line data-overlay={of} x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...line} />}</Cased>
)

/** The centre of the group, a cross with arms of `k`. */
const Centre = ({ c, k }: { c: Drawn; k: number }): ReactElement => (
  <Cased of="offset">
    {({ strokeDasharray: _, ...line }) => (
      <path d={`M${c.x - k} ${c.y - k}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`} {...line} />
    )}
  </Cased>
)

/** The box of the shots as the drawing has it. */
function boxOf({ box }: GroupShape, at: (p: Drawn) => Drawn) {
  return (
    box && { ...at({ x: box.left, y: box.top }), w: (box.right - box.left) * 1000, h: (box.top - box.bottom) * 1000 }
  )
}

/** The lines of `show`, under the shots. `shots` are those on the target: the group counts a shot of another bull too, which is drawn pale where it counts; without them all are drawn. With `hasMap` a heat map stands for the density. */
export function GroupLines(
  props: GroupOverlayProps & { shots: readonly Shot[] | undefined; hasMap: boolean },
): ReactElement | null {
  const { stats, show, bull, view, shots, hasMap } = props
  const s = stats?.shape
  if (!s) return null
  const at = drawnFrom(bull)
  const c = at(s.centre)
  const e = s.ellipse && {
    e: s.ellipse,
    least: view.r * 1e-3,
    turned: `translate(${c.x} ${c.y}) rotate(${(-s.ellipse.angle * 180) / Math.PI})`,
  }
  const has = (key: OverlayKey) => show.includes(key)
  const box = has('size') && boxOf(s, at)
  const elsewhere = shots
    ? s.shots.filter((p) => !shots.some((o) => Math.hypot(o.x - p.x - bull.x, o.y - p.y - bull.y) < 1e-6))
    : []
  const circles = (['meanRadius', 'cep'] as const).flatMap((key) => {
    const size = stats[key]
    return size && has(key) ? [{ key, r: size.length * 1000 }] : []
  })
  return (
    <g aria-hidden="true" pointerEvents="none" data-group-lines>
      {e && has('density') && !hasMap && <Density {...e} />}
      <Elsewhere at={elsewhere.map(at)} r={view.r * 0.022} />
      {e && <Sds {...e} show={show} />}
      {box && (
        <Cased of="size">
          {(line) => <rect data-overlay="size" x={box.x} y={box.y} width={box.w} height={box.h} {...line} />}
        </Cased>
      )}
      {circles.map(({ key, r }) => (
        <Cased key={key} of={key}>
          {(line) => <circle data-overlay={key} cx={c.x} cy={c.y} r={r} {...line} />}
        </Cased>
      ))}
      {s.spread && has('extremeSpread') && <Line of="extremeSpread" a={at(s.spread[0])} b={at(s.spread[1])} />}
      {has('offset') && (
        <>
          <Line of="offset" a={at(s.aim)} b={c} />
          <Centre c={c} k={view.r * 0.04} />
        </>
      )}
    </g>
  )
}

/** Where a text of the size `of` may stand. */
type Spots = (of: { text: string; size: number }) => Label['spots']

/** Width under or over the box, height beside it; both also inside. */
function sizeSpots(box: { x: number; y: number; w: number; h: number }): { width: Spots; height: Spots } {
  const along = [0.5, 0.25, 0.75, 0.1, 0.9]
  const off = [0.3, 1]
  return {
    width: ({ size }) =>
      off.flatMap((gap) =>
        [box.y + box.h + size * (gap + 0.5), box.y - size * (gap + 0.5), box.y + size * (gap + 0.5)].flatMap((y) =>
          along.map((k) => ({ x: box.x + box.w * k, y })),
        ),
      ),
    height: (of) =>
      off.flatMap((gap) => {
        const aside = textBox(of.text, of.size).w / 2 + gap * of.size
        return along.flatMap((k) =>
          [box.x + box.w + aside, box.x - aside, box.x + aside].map((x) => ({ x, y: box.y + box.h * k })),
        )
      }),
  }
}

/** The point of the ellipse `e` around `c`, `k` times as large, at `deg` from its long axis. */
function onEllipse(c: Drawn, e: GroupEllipse, k: number, deg: number): Drawn {
  const v = (deg * Math.PI) / 180
  const [x, y] = [e.semiMajor * 1000 * k * Math.cos(v), e.semiMinor * 1000 * k * Math.sin(v)]
  const [cos, sin] = [Math.cos(e.angle), Math.sin(e.angle)]
  return { x: c.x + x * cos - y * sin, y: c.y - x * sin - y * cos }
}

const circleOf = (r: number): GroupEllipse => ({ semiMajor: r, semiMinor: r, angle: 0 })

/** Beside the ellipse `e` around `c`, as many SD large as `k`: outside, then inside. */
const ellipseSpots =
  (c: Drawn, e: GroupEllipse, k: number): Spots =>
  ({ text, size }) => {
    const { w, h } = textBox(text, size)
    return [0.25, 0.8].flatMap((gap) =>
      [1, -1].flatMap((side) =>
        Array.from({ length: 24 }, (_, i) => {
          // each a third round from the last, so that the first ones are far apart
          const deg = 90 + i * 120 + Math.floor(i / 3) * 15
          const p = onEllipse(c, e, k, deg)
          const q = onEllipse(c, e, k, deg + 1)
          const long = Math.hypot(q.x - p.x, q.y - p.y) || 1
          // square to the line, away from the centre
          const [nx, ny] = [(q.y - p.y) / long, (p.x - q.x) / long]
          const out = nx * (p.x - c.x) + ny * (p.y - c.y) < 0 ? -side : side
          const far = (Math.abs(nx) * w + Math.abs(ny) * h) / 2 + gap * size
          return { x: p.x + nx * out * far, y: p.y + ny * out * far }
        }),
      ),
    )
  }

/** Beside the line from `a` to `b`, first over and under its middle; around a short line further off. */
const lineSpots =
  (a: Drawn, b: Drawn): Spots =>
  (of) => {
    const { w, h } = textBox(of.text, of.size)
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const long = Math.hypot(dx, dy) || 1
    // square to the line, as far as the whole text needs
    const far = (Math.abs(dy) * w + Math.abs(dx) * h) / 2 / long + 0.25 * of.size
    const up = dx < 0 ? 1 : -1
    const beside = [0.5, 0.35, 0.65, 0.2, 0.8].flatMap((k) =>
      [up, -up].map((side) => ({
        x: a.x + dx * k - (side * dy * far) / long,
        y: a.y + dy * k + (side * dx * far) / long,
      })),
    )
    return [
      ...beside,
      ...[0.5, 0, 1].flatMap((k) => around({ x: a.x + dx * k, y: a.y + dy * k, r: 0 }, of, [0.5, 1, 2])),
    ]
  }

/** The strokes of a cross at `c`: through it, as far to each side as each of `arms`. */
const crossOf = (c: Drawn, arms: readonly Drawn[], r: number): Mark[] =>
  arms.map(({ x, y }) => ({ x: c.x - x, y: c.y - y, to: { x: c.x + x, y: c.y + y }, r }))

/** All that {@link GroupLines} draws, for the texts to stay clear of; `r` is half a line. */
function lineMarks({ stats, show, bull, view }: GroupOverlayProps, r: number): Mark[] {
  const s = stats?.shape
  if (!s) return []
  const at = drawnFrom(bull)
  const c = at(s.centre)
  const k = view.r * 0.04
  /** `marksOf` a value that is on, as those of its line. */
  const on = <T,>(key: LineKey, value: T | undefined, marksOf: (value: T) => Mark[]): Mark[] =>
    value !== undefined && show.includes(key) ? marksOf(value).map((m) => ({ ...m, of: key })) : []
  const round = (e: GroupEllipse, sd: number) =>
    linesOf(
      Array.from({ length: 49 }, (_, i) => onEllipse(c, e, sd, i * 7.5)),
      r,
    )
  const circle = ({ length }: { length: number }) => round(circleOf(length), 1)
  return [
    ...on('extremeSpread', s.spread, (ends) => linesOf(ends.map(at), r)),
    ...on('offset', s.aim, (aim) => [
      ...linesOf([at(aim), c], r),
      ...crossOf(
        c,
        [
          { x: k, y: k },
          { x: k, y: -k },
        ],
        r,
      ),
    ]),
    ...on('cep', stats.cep, circle),
    ...on('meanRadius', stats.meanRadius, circle),
    ...on('size', boxOf(s, at), ({ x, y, w, h }) =>
      linesOf(
        [
          { x, y },
          { x: x + w, y },
          { x: x + w, y: y + h },
          { x, y: y + h },
          { x, y },
        ],
        r,
      ),
    ),
    ...sds.flatMap(([key, sd]) => on(key, s.ellipse, (e) => round(e, sd))),
    // the pale rings; under a hole they change nothing
    ...s.shots.map((p) => ({ ...at(p), r: view.r * 0.022 })),
  ]
}

/** The texts of the lines in `show`. */
function textsOf({ stats, show, bull, view }: GroupOverlayProps, size: number, d: Display, t: Translate): Label[] {
  const s = stats?.shape
  if (!s) return []
  const at = drawnFrom(bull)
  const c = at(s.centre)
  /** The text of a line, when it is on and has a value; `name` before it. */
  const label = (of: LineKey, value: { length: number } | undefined, spots: Spots, name = '') => {
    if (!value || !show.includes(of)) return []
    const length = shown('length', forSizes(d, stats.measured), value.length)
    const text = `${name}${aboutText(length, of !== 'extremeSpread' && of !== 'size' && stats.estimated)}`
    return [{ key: `${of}${name}`, of, text, size, colour: overlayLines[of].colour, spots: spots({ text, size }) }]
  }
  const ring =
    (value: { length: number } | undefined): Spots =>
    (of) =>
      ellipseSpots(c, circleOf(value?.length ?? 0), 1)(of)
  const [box, e] = [boxOf(s, at), s.ellipse]
  const sides = box && sizeSpots(box)
  return [
    ...(s.spread ? label('extremeSpread', stats.extremeSpread, lineSpots(at(s.spread[0]), at(s.spread[1]))) : []),
    ...label('offset', stats.aimOffset?.distance, (of) => [
      ...around({ ...c, r: view.r * 0.05 }, of, [0.1]),
      ...lineSpots(at(s.aim), c)(of),
      ...around({ ...c, r: view.r * 0.05 }, of, [1, 2]),
    ]),
    ...label('cep', stats.cep, ring(stats.cep), `${t('stat.cep')} `),
    ...label('meanRadius', stats.meanRadius, ring(stats.meanRadius), `${t('stat.meanRadius')} `),
    ...(sides ? label('size', stats.width, sides.width, '↔ ') : []),
    ...(sides ? label('size', stats.height, sides.height, '↕ ') : []),
    ...sds.flatMap(([key, k]) => {
      const text = t('overlay.sd', { n: k })
      return e && show.includes(key)
        ? [
            {
              key,
              text,
              size,
              colour: overlayLines[key].colour,
              of: key,
              spots: ellipseSpots(c, e, k)({ text, size }),
            },
          ]
        : []
    }),
  ]
}

/** The number and the score of the shot that is picked out, in a frame over the ring around it, or under that at the upper edge. */
interface Framed {
  text: string
  x: number
  y: number
  w: number
  h: number
}

function framedAt(text: string, { x, y, r }: { x: number; y: number; r: number }, view: View, px: number): Framed {
  const [w, h] = [textBox(text, 15 * px).w + 10 * px, 24 * px]
  const [left, top] = [view.cx - view.w / 2, -view.cy - view.h / 2]
  const over = y - r - h / 2 - 3 * px
  return {
    text,
    x: Math.min(Math.max(x, left + w / 2 + px), left + view.w - w / 2 - px),
    y: over - h / 2 < top ? y + r + h / 2 + 3 * px : over,
    w,
    h,
  }
}

interface GroupTextsProps extends GroupOverlayProps {
  display: Display
  /** What one px of the screen is on the target, mm. */
  px: number
  /** The least height of the letters that can be read, mm. */
  leastSize: number
  /** The marks on the target, in the order of the shots: middle and radius, mm, y down. */
  marks: readonly { x: number; y: number; r: number }[]
  /** Where the point of aim is, when it is drawn. */
  aim: { x: number; y: number; r: number } | undefined
  /** Those that show, each with its digits, and how many shots lie on one place. */
  plates: readonly { plate: Plate; text: string }[]
  /** The values of the rings, which stand only where nothing else does. */
  rings: readonly Label[]
  /** The shot that is picked out, and the circle around it. */
  picked: { text: string; around: { x: number; y: number; r: number } } | undefined
  /** The text of a line in the drawing. */
  letters: (props: {
    x: number
    y: number
    size: number
    colour?: string | undefined
    anchor: 'middle'
    children: ReactNode
  }) => ReactElement
}

function PickedFrame({
  of: { text, x, y, w, h },
  px,
  letters: Letters,
}: Pick<GroupTextsProps, 'px' | 'letters'> & { of: Framed }): ReactElement {
  return (
    <>
      <rect
        data-picked-frame
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={5 * px}
        fill="#fff"
        stroke="var(--mantine-color-orange-9)"
        strokeWidth={2 * px}
      />
      <Letters anchor="middle" x={x} y={y + 5.4 * px} size={15 * px}>
        {text}
      </Letters>
    </>
  )
}

/** The digits on the plates and the texts of the lines, over all marks: no text of a line lies on a hole, a plate or another text. */
export function GroupTexts(props: GroupTextsProps): ReactElement | null {
  const { stats, show, bull, view, display, px, leastSize, marks, aim, plates, rings, letters: Letters } = props
  const t = useText()
  const texts = textsOf({ stats, show, bull, view }, Math.max(view.r * 0.065, leastSize), display, t)
  const centre = stats?.shape && show.includes('offset') && drawnFrom(bull)(stats.shape.centre)
  const frame = props.picked && framedAt(props.picked.text, props.picked.around, view, px)
  // half a line of 2.25 px, where the least letters are 11 px high
  const half = leastSize / 9
  const arm = view.r * 0.08
  const area = { x: view.cx - view.w / 2, y: -view.cy - view.h / 2, w: view.w, h: view.h }
  const badges = badgesOf(
    plates.map((p) => p.plate),
    marks,
    area,
    px,
  )
  const taken = [
    ...marks,
    ...badges.map(markOfBadge),
    ...plates.flatMap(({ plate: { x, y, r } }) => (r === undefined ? [] : [{ x, y, r: r + px }])),
    ...(frame
      ? [
          {
            x: frame.x - (frame.w - frame.h) / 2,
            y: frame.y,
            r: frame.h / 2,
            to: { x: frame.x + (frame.w - frame.h) / 2, y: frame.y },
          },
        ]
      : []),
    ...(aim
      ? [
          aim,
          ...crossOf(
            aim,
            [
              { x: arm, y: 0 },
              { x: 0, y: arm },
            ],
            half,
          ),
        ]
      : []),
    ...(centre ? [{ ...centre, r: view.r * 0.045 }] : []),
    ...lineMarks(props, half),
  ]
  const all = placed([...texts, ...rings], taken, area)
  // the letters stand on their base line, about a third of their height under the middle
  const lettering = (isRing: boolean) =>
    all
      .filter((l) => rings.some((ring) => ring.key === l.key) === isRing)
      .map(({ key, text, at, size, colour }) => (
        <Letters key={key} anchor="middle" x={at.x} y={at.y + size * 0.36} size={size} colour={colour}>
          {text}
        </Letters>
      ))
  return (
    <g aria-hidden="true" pointerEvents="none">
      <g data-numbers>
        {plates.map(({ plate, text }) => (
          <Digits key={plate.index} of={plate} text={text} />
        ))}
      </g>
      {badges.map((badge) => (
        <Times key={badge.key} of={badge} px={px} />
      ))}
      <g data-rings>{lettering(true)}</g>
      <g data-values>{lettering(false)}</g>
      {frame && <PickedFrame of={frame} px={px} letters={Letters} />}
    </g>
  )
}
