/** The drawings of the guides, each 100 × 100. */
import type { PictureName } from '@rangefoundry/shotbook-guides'
import type { ReactElement, ReactNode } from 'react'

const holes = [
  [44, 40],
  [57, 47],
  [47, 57],
  [66, 36],
  [31, 60],
] as const

const drawnHoles = holes.map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="#b9a583" stroke="#111" />)

/** A drawn target sheet with five holes. */
const sheet = (
  <>
    <rect x="12" y="12" width="76" height="76" fill="#f4f1e8" />
    {[34, 28, 22].map((r) => (
      <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#333" />
    ))}
    <circle cx="50" cy="50" r="18" fill="#222" />
    {[12, 6].map((r) => (
      <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#ddd" />
    ))}
    {drawnHoles}
  </>
)

const blue = '#1c7ed6'
/** The mean of the holes and their mean distance from it. */
const centre = { x: 49, y: 48 }
const meanRadius = holes.reduce((a, [x, y]) => a + Math.hypot(x - centre.x, y - centre.y), 0) / holes.length

const paper = <rect width="100" height="100" fill="#f4f1e8" />

/** The holes alone, close up. */
const closeUp = (lines: ReactNode) => (
  <>
    {paper}
    <g transform="translate(50 50) scale(2) translate(-49 -48)">
      {lines}
      {drawnHoles}
    </g>
  </>
)

/** One hole over three rings, the ring that counts in blue; it touches the 10, has its middle in the 9 and lies whole only in the 8. */
const scored = (ring: 10 | 9 | 8, mark: ReactNode) => (
  <>
    {paper}
    <g transform="translate(0 -10)">
      {([7, 8, 9, 10] as const).map((n) => (
        <circle
          key={n}
          cx="50"
          cy="120"
          r={40 + 22 * (10 - n)}
          fill={n === ring ? '#a5d8ff' : '#f4f1e8'}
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
      {mark}
    </g>
  </>
)

const pictures: Readonly<Record<PictureName, ReactNode>> = {
  good: sheet,
  cut: <g transform="translate(-45 -40) scale(1.5)">{sheet}</g>,
  angle: <g transform="translate(25 18) scale(0.5 0.9) skewY(-16)">{sheet}</g>,
  glare: (
    <>
      {sheet}
      <path d="M0 55L100 82V100H0Z" fill="#000" opacity="0.6" />
      <ellipse cx="56" cy="41" rx="22" ry="13" fill="#fff" opacity="0.92" />
    </>
  ),
  blur: (
    <>
      {/* no CSS blur(): WebKit does not draw it on an SVG group */}
      <filter id="guide-blur">
        <feGaussianBlur stdDeviation="2.5" />
      </filter>
      <g filter="url(#guide-blur)">{sheet}</g>
    </>
  ),
  pasters: (
    <>
      {sheet}
      <path d="M40 38l6-4 5 3 7-1 1 7 4 4-5 5 1 6-8-1-5 4-4-6-6-2 3-6z" fill="#b9a583" stroke="#111" />
      <rect x="60" y="30" width="12" height="12" fill="#c9a36a" />
      <rect x="25" y="54" width="12" height="12" fill="#c9a36a" />
    </>
  ),
  missed: (
    <>
      {sheet}
      {holes.slice(0, 4).map(([x, y]) => (
        <g key={x} fill="none">
          <circle cx={x} cy={y} r="5" stroke="#fff" strokeWidth="3" />
          <circle cx={x} cy={y} r="5" stroke={blue} strokeWidth="1.8" />
        </g>
      ))}
    </>
  ),
  spread: closeUp(<path d="M66 36L31 60" stroke={blue} strokeWidth="1.5" />),
  radius: closeUp(
    <>
      <circle cx={centre.x} cy={centre.y} r={meanRadius} fill="none" stroke={blue} strokeWidth="1.5" />
      {holes.map(([x, y]) => (
        <path key={x} d={`M${centre.x} ${centre.y}L${x} ${y}`} stroke={blue} strokeDasharray="2 1.5" />
      ))}
    </>,
  ),
  touch: scored(10, <circle cx="50" cy="82" r="2.5" fill="#c92a2a" />),
  centre: scored(9, <circle cx="50" cy="69" r="2.5" fill="#c92a2a" />),
  outward: scored(8, <circle cx="50" cy="69" r="15" fill="none" stroke="#c92a2a" strokeWidth="2.5" />),
}

/** The drawing `name`; its caption says what it shows. */
export const GuidePicture = ({ name }: { name: PictureName }): ReactElement => (
  <svg viewBox="0 0 100 100" width="100%" aria-hidden="true" style={{ display: 'block' }}>
    <rect width="100" height="100" fill="#8a8f86" />
    {pictures[name]}
  </svg>
)
