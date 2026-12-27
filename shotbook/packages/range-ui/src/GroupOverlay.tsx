/** The values of a group drawn on its target: lines, circles and ellipses under the shots, and texts beside them. No part of it takes a tap. */
import type { Shot } from '@rangefoundry/session-model'
import { type GroupEllipse, type GroupShape, type GroupStats, timesAt } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { View } from '@rangefoundry/svg-drawings/target'
import { Fragment, type ReactElement, type ReactNode, type SVGAttributes, useId } from 'react'
import { aboutText, type Display, forSizes, shown } from './format.ts'
import { around, type Label, linesOf, type Mark, placed, textBox } from './label-places.ts'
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

/** On until the user chooses. */
export const defaultOverlays: readonly OverlayKey[] = ['numbers', 'aim', 'offset', 'extremeSpread']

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

/** The lines of `show`, under the shots. `shots` are those on the target: the group counts a shot of another bull too, which is drawn pale where it counts. */
export function GroupLines(props: GroupOverlayProps & { shots: readonly Shot[] }): ReactElement | null {
  const { stats, show, bull, view, shots } = props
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
  const elsewhere = s.shots.filter((p) => !shots.some((o) => Math.hypot(o.x - p.x - bull.x, o.y - p.y - bull.y) < 1e-6))
  const circles = (['meanRadius', 'cep'] as const).flatMap((key) => {
    const size = stats[key]
    return size && has(key) ? [{ key, r: size.length * 1000 }] : []
  })
  return (
    <g aria-hidden="true" pointerEvents="none" data-group-lines>
      {e && has('density') && <Density {...e} />}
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

/** Up to so many shots have a number; more would fill the target. */
const mostNumbers = 30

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

/** How much larger than its letters the frame of a number is. */
const framed = 1.4

/** Behind the number and the score of the shot that is picked out. */
const Frame = ({ at, box: { w, h } }: { at: Drawn; box: { w: number; h: number } }): ReactElement => (
  <rect
    data-picked-frame
    x={at.x - w / 2}
    y={at.y - h / 2}
    width={w}
    height={h}
    rx={h / 6}
    fill="#fff"
    stroke="var(--mantine-color-orange-9)"
    strokeWidth={2}
    vectorEffect="non-scaling-stroke"
  />
)

interface GroupTextsProps extends GroupOverlayProps {
  display: Display
  /** The least height of the letters that can be read, mm. */
  leastSize: number
  /** The marks on the target, in the order of the shots: middle and radius, mm, y down. */
  marks: readonly { x: number; y: number; r: number }[]
  /** Where the point of aim is, when it is drawn. */
  aim: { x: number; y: number; r: number } | undefined
  /** What each shot scored, for `values`. */
  values: readonly string[] | undefined
  /** The shot that is picked out: its number stands in a frame, with its score. */
  picked: { index: number; score: string | undefined } | undefined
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

/** `text` of a shot with how many lie on its place, where that is more than itself. */
export const withTimes = (text: string, n = 1): string => {
  if (n < 2) return text
  return text ? `${text} (×${n})` : `×${n}`
}

/** How far from a shot its number may stand, in letter heights. */
const gaps = [0.05, 0.5, 1.2, 2, 3, 4]

/** The numbers of the shots, or what they scored; that of the one picked out first, so that it has the best place, and with room for its frame. Shots on one place have one text that says how many, in any case. */
function numbersOf({ show, view, marks, leastSize, values, picked }: GroupTextsProps): Label[] {
  const isMany = marks.length > mostNumbers
  const few = marks.length <= 10 ? 0.08 : 0.06
  const size = Math.max(view.r * (isMany ? 0.04 : few), leastSize)
  const numberOf = (i: number, text: string, high = size): Label[] => {
    const from = marks[i]
    const spots = from && around(from, { text, size: high }, gaps)
    return spots ? [{ key: `n${i}`, text, size: high, from, spots }] : []
  }
  const times = timesAt(marks)
  const at = picked && marks[picked.index]
  const isPicked = (m: { x: number; y: number }) => m.x === at?.x && m.y === at.y
  const first = picked ? [picked.index + 1, picked.score].filter(Boolean).join(' · ') : ''
  const numbers = show.includes('numbers') ? marks.map((_, i) => `${i + 1}`) : []
  const texts = show.includes('values') && values ? values : numbers
  const others = marks.flatMap((m, i) => {
    const [text, n = 0] = [isMany ? '' : (texts[i] ?? ''), times[i]]
    if (isPicked(m) || n === 0 || (n === 1 && !text)) return []
    return numberOf(i, withTimes(text, n)).map((label) => ({ ...label, always: n > 1 }))
  })
  return [
    ...(picked
      ? numberOf(picked.index, withTimes(first, marks.filter(isPicked).length), size * framed).map((l) => ({
          ...l,
          always: true,
        }))
      : []),
    ...others,
  ]
}

/** The numbers of the shots and the texts of the lines, over all marks: none lies on a hole or on another text. */
export function GroupTexts(props: GroupTextsProps): ReactElement | null {
  const { stats, show, bull, view, display, leastSize, marks, aim, letters: Letters } = props
  const t = useText()
  const numbers = numbersOf(props)
  const texts = textsOf({ stats, show, bull, view }, Math.max(view.r * 0.065, leastSize), display, t)
  const centre = stats?.shape && show.includes('offset') && drawnFrom(bull)(stats.shape.centre)
  // half a line of 2.25 px, where the least letters are 11 px high
  const half = leastSize / 9
  const arm = view.r * 0.08
  const taken = [
    ...marks,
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
  const area = { x: view.cx - view.w / 2, y: -view.cy - view.h / 2, w: view.w, h: view.h }
  const all = placed([...numbers, ...texts], taken, area)
  if (all.length === 0) return null
  const line = { vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g aria-hidden="true" pointerEvents="none">
      {all.map(
        ({ key, line: l }) =>
          l && (
            <g key={key}>
              <line x1={l.x} y1={l.y} x2={l.to.x} y2={l.to.y} stroke="#fff" strokeWidth={3.5} {...line} />
              <line x1={l.x} y1={l.y} x2={l.to.x} y2={l.to.y} stroke="#212529" strokeWidth={1.25} {...line} />
            </g>
          ),
      )}
      {[true, false].map((isNumber) => (
        <g key={`${isNumber}`} {...(isNumber ? { 'data-numbers': true } : { 'data-values': true })}>
          {all
            .filter((l) => (l.from !== undefined) === isNumber)
            .map(({ key, text, at, size: high, colour }) => {
              const isPicked = key === `n${props.picked?.index}`
              const letters = isPicked ? high / framed : high
              return (
                <Fragment key={key}>
                  {isPicked && <Frame at={at} box={textBox(text, high)} />}
                  {/* the letters stand on their base line, about a third of their height under the middle */}
                  <Letters anchor="middle" x={at.x} y={at.y + letters * 0.36} size={letters} colour={colour}>
                    {text}
                  </Letters>
                </Fragment>
              )
            })}
        </g>
      ))}
    </g>
  )
}
