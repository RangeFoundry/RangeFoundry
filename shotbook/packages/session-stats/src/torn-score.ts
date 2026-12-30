/** What the shots can score that nobody can place, as several bullets tore one hole. */
import type { Group, Point } from '@rangefoundry/session-model'
import { bullOf, type RingScore } from '@rangefoundry/shot-groups'
import { si } from '@rangefoundry/units'
import { countsTenths, type ScoredFace, type ScoringRecords, scoreOf } from './scoring.ts'

/** The scores that a shot in a torn hole can have. */
export interface TornScore {
  low: number
  high: number
  /** They are tenths, as the discipline counts them. */
  inTenths: boolean
  /** How many values of the rings lie above `low` up to `high`: with 0 the score is certain. Of tenths they are not counted. */
  steps: number
  /** A place in the hole that scores `low`, and one that scores `high`. */
  lowAt: Point
  highAt: Point
}

interface Spot {
  x: number
  y: number
}

/** The place nearest to 0, 0 on the straight line from `a` to `b`. */
function nearestOn(a: Spot, b: Spot): Spot {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const along = Math.min(Math.max(-(a.x * dx + a.y * dy) / (dx ** 2 + dy ** 2 || 1), 0), 1)
  return { x: a.x + along * dx, y: a.y + along * dy }
}

/** The place nearest to 0, 0 between `points`, which may lie around it. */
function nearestOf(points: readonly Spot[]): Spot {
  const angles = points.map((p) => Math.atan2(p.y, p.x)).toSorted((a, b) => a - b)
  const [first = 0] = angles
  const widest = Math.max(...angles.map((a, i) => (angles[i + 1] ?? first + 2 * Math.PI) - a))
  if (widest < Math.PI) return { x: 0, y: 0 }
  return points
    .flatMap((a) => points.map((b) => nearestOn(a, b)))
    .reduce((a, b) => (Math.hypot(b.x, b.y) < Math.hypot(a.x, a.y) ? b : a))
}

/** Whether the score falls with the distance from the middle alone. */
const isRound = ({ rings }: ScoredFace) =>
  rings.every((r, i) => !r.height && (r.shape ?? 'circle') === 'circle' && r.value > (rings[i - 1]?.value ?? -1))

/** The middle of the one bull that every shot within `reach` of it belongs to, those at `places` too; undefined where its rings are not round, on a bull for sighting shots, or where another bull is near. */
function middleOf(face: ScoredFace, places: readonly Point[], reach: (middle: Spot) => number): Spot | undefined {
  if (places.length === 0 || !isRound(face)) return undefined
  const [first, ...others] = places.map((p) => bullOf(face, p))
  if (!first) return { x: 0, y: 0 }
  const { index, sighter, centre } = first
  const isAlone = (face.bulls ?? []).every(
    ({ x, y }, i) =>
      i === index || Math.hypot(x.value / 1000 - centre.x, y.value / 1000 - centre.y) > 2 * reach(centre),
  )
  return !sighter && isAlone && others.every((b) => b?.index === index) ? centre : undefined
}

/** The places in a torn hole nearest to the `middle` of the bull and farthest from it, and `others` as far from it as that to all four sides, which are not in the hole. */
function endsOf(places: readonly Point[], margin: number, middle: Spot, far: number) {
  const at = (x: number, y: number): Point => ({ x: si(middle.x + x), y: si(middle.y + y) })
  const around = places.map((p) => ({ x: p.x - middle.x, y: p.y - middle.y }))
  const near = nearestOf(around)
  const nearest = Math.hypot(near.x, near.y)
  const k = nearest > margin ? 1 - margin / nearest : 0
  const out = around.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a))
  const angle = Math.atan2(out.y, out.x)
  return {
    highAt: at(near.x * k, near.y * k),
    lowAt: at(far * Math.cos(angle), far * Math.sin(angle)),
    others: [at(far, 0), at(-far, 0), at(0, far), at(0, -far)],
  }
}

/** The values of `shots` of `group` as its discipline counts them; none where it does not score. */
function valuesOf(group: Group, shots: readonly Point[], inTenths: boolean, r: ScoringRecords): number[] {
  const scored = scoreOf({ ...group, shots: [...shots] }, r)
  if (!scored || 'issue' in scored || scored.assumed) return []
  return scored.score.shots.map((s: RingScore) => (inTenths ? (s.decimal ?? s.value) : s.value))
}

/** How many values lie above `low` up to `high`, which differ. */
const stepsOf = ({ rings }: ScoredFace, inTenths: boolean, { low, high }: Pick<TornScore, 'low' | 'high'>) =>
  inTenths ? Number.POSITIVE_INFINITY : rings.filter(({ value }) => value > low && value <= high).length

/**
 * What a shot of `group` scores whose middle lies between the `places` of one torn hole or at most `margin`, m, outside
 * them: a bullet farther out leaves a bite of its own. Worked out at the farthest and the nearest place, as on round
 * rings only the distance from the middle counts. Undefined where the group does not score, its rings are not round, or
 * the shot can lie off them.
 */
export function tornScore(
  group: Group,
  places: readonly Point[],
  margin: number,
  r: ScoringRecords,
): TornScore | undefined {
  const face = r.faces?.find((f) => f.id === group.faceId)
  if (!face) return undefined
  const farthest = (o: Spot) => Math.max(...places.map((p) => Math.hypot(p.x - o.x, p.y - o.y))) + margin
  const middle = middleOf(face, places, farthest)
  if (!middle) return undefined
  const { highAt, lowAt, others } = endsOf(places, margin, middle, farthest(middle))
  const inTenths = face.decimal === true && countsTenths(group, r)
  const [high = 0, low = 0, ...rest] = valuesOf(group, [highAt, lowAt, ...others], inTenths, r)
  // past the edge of the paper, or perhaps, the distance from the middle does not tell
  if (low === 0 || rest.some((value) => value !== low)) return undefined
  const steps = low === high ? 0 : stepsOf(face, inTenths, { low, high })
  return { low, high, inTenths, steps, lowAt, highAt }
}
