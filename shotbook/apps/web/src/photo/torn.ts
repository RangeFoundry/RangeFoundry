/** Shots without a mark in the one torn hole of a photo: what they score wherever they are in it, and one tap that adds them. */
import {
  counted,
  foundNothing,
  type HoleMark,
  leftOutOf,
  type PhotoScale,
  placer,
  type TornHole,
  tornHole,
} from '@rangefoundry/photo-marks'
import { type Display, scoreText, useText } from '@rangefoundry/range-ui'
import type { Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  countsTenths,
  type RingScore,
  type ScoringRecords,
  scoreOf,
  type TornScore,
  tornScore,
} from '@rangefoundry/session-stats'
import { applyMatrix, inv3, type Point } from '@rangefoundry/shot-groups'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useBook } from '../book.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import type { MainStep } from './AddShots.tsx'
import { needsScale } from './CheckRows.tsx'
import { missingShots } from './ShotCount.tsx'
import type { PhotoState } from './use-photo.ts'

/** Four buttons fit a phone, and nobody chooses among more. */
const mostTotals = 4

const mean = (values: readonly number[]) => values.reduce((a, x) => a + x, 0) / values.length
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export interface Torn {
  /** What the shots score, or the question whether they are there, where nothing says it. */
  says: string
  outline: readonly Point[]
  /** Adds them all; none where the user says the total. */
  add: MainStep | undefined
  /** The totals of the target there can be, the lowest first. */
  totals: { rings: number; onClick: () => void }[]
}

type Round = Point & { d: number }

/** The group with what saving confirms on it, and with the marks as its shots. */
interface Known {
  set: ShotGroup
  /** Px to the target, m; undefined without a scale. */
  place: ReturnType<typeof placer>
  marked: ShotGroup
  /** What its shots score is no guess. */
  isKnown: boolean
}

/** Whether the rings of the face lie on the photo, and all shots without a mark may be on them. */
const isOnRings = (p: PhotoState, set: ShotGroup): boolean => {
  const face = p.scale?.face
  if (!face || face.bullUnknown || needsScale(p) || set.faceId !== face.id) return false
  // else some of them may be among the marks left out
  return !leftOutOf(p.marking).some((m) => m.clearMiss)
}

function useKnown(p: PhotoState, session: Session, group: ShotGroup, confirms: Setup): Known {
  const { file } = useBook()
  const records = useScoring()
  const { scale } = p
  const faceId = group.faceId ?? scale?.face?.id
  const set: ShotGroup = { ...group, ...confirms, ...(faceId !== undefined && { faceId }) }
  const place = scale && !foundNothing(scale) ? placer(scale, group, p.marking.aim) : undefined
  const marked = place ? { ...set, shots: counted(p.marking.marks).map(place) } : set
  return { set, place, marked, isKnown: isOnRings(p, set) && !cartridgeOpen(file, session, marked, records) }
}

interface Valued {
  mark: HoleMark
  value: number
}

/** The marks of `hole`, the lowest score first; of equal ones that nearest the middle, where it changes the spread of the group least, and no inner ten before another. */
function byValue({ marks }: TornHole<HoleMark>, { set, place }: Known, r: ScoringRecords): Valued[] {
  const middle = { x: mean(marks.map((m) => m.x)), y: mean(marks.map((m) => m.y)) }
  const shots = place ? marks.map(place) : []
  const scored = scoreOf({ ...set, shots }, r)
  const scores = scored && !('issue' in scored) ? scored.score.shots : []
  const inTenths = countsTenths(set, r)
  const valueOf = (s: RingScore) => (inTenths ? (s.decimal ?? s.value) : s.value)
  return marks
    .map((mark, i) => {
      const [s, { x, y } = { x: 0, y: 0 }] = [scores[i], shots[i]]
      // without a score the farthest is the lowest
      return { mark, value: s ? valueOf(s) : -Math.hypot(x, y), innerTen: Number(s?.innerTen ?? false) }
    })
    .toSorted((a, b) => a.value - b.value || a.innerTen - b.innerTen || apart(a.mark, middle) - apart(b.mark, middle))
}

/** Where to put `n` shots for each total that the target can have, the lowest first; none where that is unknown, or more than the user can choose from. */
function totalsIn(
  { low, high, steps, lowAt, highAt }: TornScore,
  { marked, place }: Known,
  { by, scale, n }: { by: readonly Valued[]; scale: PhotoScale; n: number },
  r: ScoringRecords,
): { rings: number; at: Round[] }[] {
  const [first] = by
  if (steps !== 1 || n >= mostTotals || !place || !first) return []
  const before = scoreOf(marked, r)
  const back = inv3(scale.toTarget)
  if (!back || !before || 'issue' in before) return []
  /** A mark that scores `value`, else a place in the hole that does. */
  const spot = (value: number, at: Point): Round =>
    by.find((m) => m.value === value)?.mark ?? { ...applyMatrix(back, at), d: first.mark.d }
  const [onLow, onHigh] = [spot(low, lowAt), spot(high, highAt)]
  const totals = Array.from({ length: n + 1 }, (_, k) => ({
    rings: before.score.total + n * low + k * (high - low),
    at: Array.from({ length: n }, (__, i) => (i < k ? onHigh : onLow)),
  }))
  // what a button says is what is saved
  const isTrue = totals.every(({ rings, at }) => {
    const after = scoreOf({ ...marked, shots: [...marked.shots, ...at.map(place)] }, r)
    return after && !('issue' in after) && after.score.total === rings
  })
  return isTrue ? totals : []
}

/** What `n` shots in the hole score, in words; `ring`: what each counts once added, undefined where the user chooses. */
function saysOf(
  range: TornScore | undefined,
  n: number,
  ring: number | undefined,
  [t, d]: [Translate, Display],
): string {
  if (!range) return t('photo.torn.plain', { n })
  const text = (value: number) => scoreText(value, d, range.inTenths)
  const [low, high] = [text(range.low), text(range.high)]
  if (range.steps === 0) return t('photo.torn.sure', { n, ring: low })
  if (ring === undefined) return t('photo.torn.two', { n, low, high })
  return `${t('photo.torn.range', { n, low, high })} ${t('photo.torn.counted', { ring: text(ring) })}`
}

/** The shots of `group` that lack a mark, where the photo has one torn hole; else undefined. */
export function useTorn(p: PhotoState, session: Session, group: ShotGroup, confirms: Setup): Torn | undefined {
  const t = useText()
  const { display } = useSettings()
  const records = useScoring()
  const known = useKnown(p, session, group, confirms)
  const n = missingShots(p, group)
  const { scale } = p
  /** The diameter of the bullet, px. */
  const bullet = scale && known.place ? (p.hole ?? 0) * scale.pxPerM : 0
  const hole = n > 0 ? tornHole(counted(p.marking.marks), p.found?.missed, n, bullet) : undefined
  if (!hole) return undefined
  const { set, place, isKnown } = known
  const by = byValue(hole, known, records)
  const range =
    isKnown && place && scale
      ? tornScore(
          set,
          hole.places.map(place),
          Math.max(bullet, ...hole.places.map((m) => m.d)) / scale.pxPerM / 2,
          records,
        )
      : undefined
  const totals = range && scale ? totalsIn(range, known, { by, scale, n }, records) : []
  const isChoice = totals.length > 0
  const stack = (at: readonly Round[]) => () => p.edit({ do: 'stack', at })
  // on the lowest mark, as nobody knows that they scored more
  const lowest = by.slice(0, 1).flatMap(({ mark }) => Array.from({ length: n }, () => mark))
  const add = { words: t('photo.torn.add', { n }), onClick: stack(lowest) }
  return {
    says: saysOf(range, n, isChoice ? undefined : by[0]?.value, [t, display]),
    outline: hole.outline,
    add: isChoice ? undefined : add,
    totals: totals.map(({ rings, at }) => ({ rings, onClick: stack(at) })),
  }
}
