/** The drawings of the guides. Paper, black and holes look the same in light and dark, as on a photo. */
import { overlayLines } from '@rangefoundry/range-ui'
import type { PictureName } from '@rangefoundry/shotbook-guides'
import type { ReactElement, ReactNode } from 'react'
import { centre, farthest, holes, meanRadius, setups, speeds, stats } from './guide-sample.ts'

const blue = 'var(--mantine-color-blue-7)'
const orange = 'var(--mantine-color-orange-9)'
const wall = '#8a9097'
const paperColour = '#f4f1e8'

const drawnHoles = holes.map(({ x, y }) => (
  <circle key={x} cx={x} cy={y} r="2.3" fill="#cfc8b8" stroke="#111" strokeWidth="0.6" />
))

/** The radius of a ring on the sheet: 8 mm wider for each point less, around a 10 of 10.4 mm. */
const ringOf = (points: number) => 2.6 + 4 * (10 - points)
const rings = (points: readonly number[], stroke: string) =>
  points.map((n) => <circle key={n} cx="50" cy="50" r={ringOf(n)} fill="none" stroke={stroke} strokeWidth="0.4" />)

/** A 50 m rifle target at half its size. */
const target = (
  <>
    <rect x="8" y="8" width="84" height="84" fill={paperColour} />
    {rings([1, 2, 3], '#333')}
    <circle cx="50" cy="50" r="28.1" fill="#222" />
    {rings([4, 5, 6, 7, 8, 9, 10], '#ddd')}
  </>
)

/** A drawn target sheet with five holes. */
const sheet = (
  <>
    {target}
    {drawnHoles}
  </>
)

/** A pointing finger with its tip at `x`, `y`: where to tap. */
export const Finger = ({ x, y, size = 1 }: { x: number; y: number; size?: number }): ReactElement => (
  <path
    transform={`translate(${x} ${y}) rotate(-18) scale(${size})`}
    d="M-2.6 2.6a2.6 2.6 0 0 1 5.2 0v8.2a2.3 2.3 0 0 1 4.2.6a2.3 2.3 0 0 1 3.9 1a2.2 2.2 0 0 1 3.5 1.8v5.6a7.8 7.8 0 0 1-7.8 7.8h-1.6a8.4 8.4 0 0 1-7-3.7l-5-7.6a2.3 2.3 0 0 1 3.5-2.9l1.1 1.2z"
    fill="#fff"
    stroke="#111"
    strokeWidth="1.4"
    strokeLinejoin="round"
  />
)

/** The mark of the photo screen: a ring for a hole it found, a dashed one for a spot to check. */
const mark = ({ x, y }: { x: number; y: number }, sure = true) => (
  <g key={x} fill="none">
    <circle cx={x} cy={y} r="3.9" stroke="#fff" strokeWidth="1.9" />
    <circle
      cx={x}
      cy={y}
      r="3.9"
      stroke={sure ? blue : 'var(--mantine-color-orange-8)'}
      strokeWidth="1"
      strokeDasharray={sure ? undefined : '1.6 1.2'}
    />
  </g>
)
const [fourth, last] = farthest
const marked = holes.slice(0, 4).map((hole) => mark(hole))

/** The upper left part of the sheet on `ground`, which shows through its holes: their torn edge is all that stands out where it is dark. */
const onGround = (ground: string) => (
  <>
    <rect width="100" height="100" fill={ground} />
    <g transform="translate(-6 -6) scale(1.5)">
      {target}
      {holes.map(({ x, y }) => (
        <circle key={x} cx={x} cy={y} r="2.3" fill={ground} stroke="#777" strokeWidth="0.4" />
      ))}
    </g>
  </>
)

/** The holes alone, close up. */
const closeUp = (lines: ReactNode) => (
  <>
    <rect width="100" height="100" fill={paperColour} />
    <g transform={`translate(50 50) scale(3) translate(${-centre.x} ${-centre.y})`}>
      {drawnHoles}
      {lines}
    </g>
  </>
)

/** A line of the values on the target in the colour it has there, with its white edge. */
const cased = (colour: string, line: (look: { stroke: string; strokeWidth: number }) => ReactNode) => (
  <g fill="none">
    {line({ stroke: '#fff', strokeWidth: 1.7 })}
    {line({ stroke: colour, strokeWidth: 0.8 })}
  </g>
)
const spreadLine = cased(overlayLines.extremeSpread.colour, (look) => (
  <path d={`M${fourth.x} ${fourth.y}L${last.x} ${last.y}`} {...look} />
))

/** One hole over three rings, the ring that counts in blue; it touches the 10, has its middle in the 9 and lies whole only in the 8. */
const scored = (ring: 10 | 9 | 8, how: ReactNode) => (
  <>
    <rect width="100" height="100" fill={paperColour} />
    <g transform="translate(0 -10)">
      {([7, 8, 9, 10] as const).map((n) => (
        <circle
          key={n}
          cx="50"
          cy="120"
          r={40 + 22 * (10 - n)}
          fill={n === ring ? '#a5d8ff' : paperColour}
          stroke="#333"
        />
      ))}
      {(
        [
          [72, 104, 10],
          [82, 82, 9],
          [82, 57, 8],
        ] as const
      ).map(([x, y, n]) => (
        <text key={n} x={x} y={y} fontSize="11" textAnchor="middle" fill="#222">
          {n}
        </text>
      ))}
      <circle cx="50" cy="69" r="15" fill="#b9a583" fillOpacity="0.75" stroke="#111" />
      {how}
    </g>
  </>
)

/** The shots of both setups about their centres with their CEP, as Compare draws them. */
const [a, b] = setups
const compared = (
  <>
    <path d="M50 0V100M0 50H100" stroke="var(--mantine-color-dimmed)" strokeWidth="0.5" />
    {b.shots.map(({ x, y }) => (
      <rect key={x} x={50 + 2 * x - 1.6} y={50 - 2 * y - 1.6} width="3.2" height="3.2" fill={orange} />
    ))}
    {a.shots.map(({ x, y }) => (
      <circle key={x} cx={50 + 2 * x} cy={50 - 2 * y} r="1.8" fill="var(--mantine-color-blue-6)" />
    ))}
    <g fill="none" strokeWidth="1.2">
      <circle cx="50" cy="50" r={2000 * (a.stats.cep?.length ?? 0)} stroke="var(--mantine-color-blue-6)" />
      <circle cx="50" cy="50" r={2000 * (b.stats.cep?.length ?? 0)} stroke={orange} strokeDasharray="4 2" />
    </g>
  </>
)

/** The velocities one after the other, about their mean: the band is one SD to each side, the bracket the ES. */
const speedY = (v: number) => 50 - 5.5 * (v - 813)
const sd = 5.5 * (stats.velocity?.standardDeviation ?? 0)
const evenness = (
  <>
    <rect x="8" y={50 - sd} width="70" height={2 * sd} fill={blue} fillOpacity="0.22" />
    <path d="M8 50H78" stroke={blue} strokeWidth="1.2" />
    {speeds.map((v, i) => (
      <circle key={v} cx={15 + 14 * i} cy={speedY(v)} r="2.6" fill="var(--mantine-color-text)" />
    ))}
    <path d={`M84 ${speedY(818)}h5V${speedY(809)}h-5`} fill="none" stroke={orange} strokeWidth="1.8" />
  </>
)

/** From one device through a file to another. */
const transfer = (
  <g fill="none" stroke="var(--mantine-color-text)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
    <rect x="6" y="30" width="22" height="40" rx="3.5" />
    <path d="M15 65h4" />
    <path d="M62 33h32v24H62zM58 65h40" />
    <g stroke={blue}>
      <path d="M38 38h9l5 5v19H38zM47 38v5h5" fill="var(--mantine-primary-color-light)" />
      <path d="M31 77c8 6 22 6 30 0M61 77l-1 5M61 77l-5-.5" />
    </g>
  </g>
)

interface Drawing {
  /** The part of its 100 × 100 that a step shows. */
  box?: string
  draw: ReactNode
  /** Drawn on the page, not on a wall. */
  plain?: boolean
}

const drawings = {
  good: { draw: sheet },
  shots: { box: '17 29 66 44', draw: sheet },
  cut: { draw: <g transform="translate(-45 -40) scale(1.5)">{sheet}</g> },
  angle: { draw: <g transform="translate(25 18) scale(0.5 0.9) skewY(-16)">{sheet}</g> },
  glare: {
    draw: (
      <>
        {sheet}
        <path d="M0 55L100 82V100H0Z" fill="#000" opacity="0.6" />
        <ellipse cx="56" cy="41" rx="22" ry="13" fill="#fff" opacity="0.92" />
      </>
    ),
  },
  blur: {
    draw: (
      <>
        {/* no CSS blur(): WebKit does not draw it on an SVG group */}
        <filter id="guide-blur">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
        <g filter="url(#guide-blur)">{sheet}</g>
      </>
    ),
  },
  pasters: {
    draw: (
      <>
        {sheet}
        <path d="M40 38l6-4 5 3 7-1 1 7 4 4-5 5 1 6-8-1-5 4-4-6-6-2 3-6z" fill="#b9a583" stroke="#111" />
        <rect x="60" y="30" width="12" height="12" fill="#c9a36a" />
        <rect x="25" y="54" width="12" height="12" fill="#c9a36a" />
      </>
    ),
  },
  light: { draw: onGround('#d9c7a3') },
  dark: { draw: onGround('#1f1d1b') },
  marked: {
    draw: (
      <>
        {sheet}
        {holes.map((hole) => mark(hole))}
      </>
    ),
  },
  missed: {
    box: '17 29 66 44',
    draw: (
      <>
        {sheet}
        {marked}
        <Finger x={last.x} y={last.y + 1} size={0.55} />
      </>
    ),
  },
  unsure: {
    box: '17 29 66 44',
    draw: (
      <>
        {sheet}
        {marked}
        {mark(last, false)}
        <Finger x={last.x + 1} y={last.y + 3} size={0.55} />
      </>
    ),
  },
  camera: {
    draw: (
      <>
        {sheet}
        <g fill="none">
          <rect x="4" y="4" width="92" height="92" rx="2" stroke="#000" strokeWidth="2.4" />
          <rect x="4" y="4" width="92" height="92" rx="2" stroke="#fff" strokeWidth="1.2" />
        </g>
      </>
    ),
  },
  /** The holes on their target, the two farthest apart joined. */
  result: {
    box: '17 29 66 44',
    draw: (
      <>
        {sheet}
        {spreadLine}
        {holes.map(({ x, y }, i) => (
          <text
            key={x}
            x={x + 3}
            y={y - 2}
            fontSize="5"
            fontWeight="700"
            fill="#111"
            stroke="#fff"
            strokeWidth="1.2"
            paintOrder="stroke"
          >
            {i + 1}
          </text>
        ))}
      </>
    ),
  },
  spread: { box: '0 14 100 71', draw: closeUp(spreadLine) },
  radius: {
    box: '0 14 100 71',
    draw: closeUp(
      <>
        {holes.map(({ x, y }) => (
          <path
            key={x}
            d={`M${centre.x} ${centre.y}L${x} ${y}`}
            stroke={overlayLines.meanRadius.colour}
            strokeWidth="0.5"
            strokeDasharray="1.2 0.9"
          />
        ))}
        {cased(overlayLines.meanRadius.colour, (look) => (
          <circle cx={centre.x} cy={centre.y} r={meanRadius} {...look} />
        ))}
      </>,
    ),
  },
  cep: {
    plain: true,
    box: '6 14 88 72',
    draw: (
      <>
        <rect width="100" height="100" fill={paperColour} />
        <circle
          cx="50"
          cy="50"
          r={3400 * (a.stats.cep?.length ?? 0)}
          fill="#e5dbff"
          stroke={overlayLines.cep.colour}
          strokeWidth="1.4"
        />
        {a.shots.map(({ x, y }) => (
          <circle key={x} cx={50 + 3.4 * x} cy={50 - 3.4 * y} r="2.6" fill="#cfc8b8" stroke="#111" strokeWidth="0.8" />
        ))}
      </>
    ),
  },
  compared: { plain: true, box: '4 4 92 92', draw: compared },
  evenness: { plain: true, box: '4 14 90 66', draw: evenness },
  transfer: { plain: true, box: '2 24 98 64', draw: transfer },
  touch: { draw: scored(10, <circle cx="50" cy="82" r="2.5" fill="#c92a2a" />) },
  centre: { draw: scored(9, <circle cx="50" cy="69" r="2.5" fill="#c92a2a" />) },
  outward: { draw: scored(8, <circle cx="50" cy="69" r="15" fill="none" stroke="#c92a2a" strokeWidth="2.5" />) },
} satisfies Partial<Record<PictureName | 'marked' | 'shots', Drawing>>

export type DrawingName = keyof typeof drawings

/** The drawing `name`; the words beside it say what it shows. `square`: all of it, for a small one. */
export function Drawn({ name, square = false }: { name: DrawingName; square?: boolean }): ReactElement {
  const { box = '0 0 100 100', draw, plain }: Drawing = drawings[name]
  return (
    <svg viewBox={square ? '0 0 100 100' : box} width="100%" aria-hidden="true" className="guide-drawing">
      {!plain && <rect width="100" height="100" fill={wall} />}
      {draw}
    </svg>
  )
}
