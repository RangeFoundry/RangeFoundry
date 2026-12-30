/** Whether the results with a weapon got better or worse after something changed. Only like is compared with like, and nothing is claimed that chance could explain. */
import {
  type Group,
  type Point,
  plainText,
  type Session,
  type ShotbookFile,
  type WeaponChange,
} from '@rangefoundry/session-model'
import { fSurvival, studentTwoSidedQuantile } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import { limitOf, meanShownAbove, type Tested } from './difference-test.ts'
import { spotNames } from './hit-place.ts'
import { areFlat, listsChance, mean, type PastResult, perShotOf, resultKey, testedOf } from './progress.ts'
import type { ScoringRecords } from './scoring.ts'
import { distanceFor, sessionResults } from './session-results.ts'
import {
  fitsPlace,
  type Place,
  type SetupMove,
  type SetupNames,
  type SetupRun,
  type SetupSaid,
  saidOf,
  shotWith,
} from './setup-runs.ts'
import { type PooledStats, sessionStats, type VelocityStats } from './stats.ts'

/** The first answer comes with so many sessions on each side, and the last with so many after the change: later ones would count practice more than the change. No answer in between, as each look adds false ones. */
const [firstLook, lastLook] = [5, 10]

/** So many shooters in 100 whose results do not change may be told of a change, at each of the two looks. */
const changeRate = 0.01

/** "No difference" is said only where one as large as this would have been found in `powerNeeded` of the cases: rings per shot, or the logarithm of a size a third larger. The texts name them. */
export const scoreMargin = 0.3
const margins = { score: scoreMargin, size: Math.log(4 / 3) }
const powerNeeded = 0.8

/** At most so many kinds of results are judged at once. */
const mostKinds = 3

/** The shots a session needs for the size of its groups to count. */
const enoughShots = 5

/** What one session has of one kind of result. */
export interface KindValue {
  /** The same for results that may be compared, but for the place they were shot in. */
  key: string
  kind: 'score' | 'size'
  /** With a score. */
  disciplineId?: string | undefined
  /** Whether the score is in tenths. */
  inTenths?: boolean | undefined
  /** With a size. */
  cartridgeId?: string | undefined
  distance?: number | undefined
  /** What is tested: the rings per shot, or the logarithm of a size that the number of shots does not change. */
  value: number
  /** What is shown: the rings per shot, or the CEP, m. */
  shown: number
  /** The groups it is from, each with its distance. */
  groups: Group[]
  said: SetupSaid
}

/** A session with the weapon, and its results. */
export interface WeaponDay {
  session: Session
  values: KindValue[]
}

const groupsPooled = (groups: Group[], r: ScoringRecords): PooledStats =>
  sessionStats({ id: '', date: '', groups }, undefined, r.faces).pooled

/** The sizes of the groups without a discipline, of each cartridge, distance and place. */
function sizesOf(session: Session, r: ScoringRecords, names: SetupNames, spot: ReturnType<typeof spotNames>) {
  const loose = session.groups.flatMap((g) => {
    const own = distanceFor(g, session)
    if (g.disciplineId !== undefined || g.cartridgeId === undefined || own === undefined) return []
    return [{ ...g, distance: si<'length'>(spot({ distance: own }).distance) }]
  })
  const byPlace = Map.groupBy(loose, (g) =>
    JSON.stringify([g.cartridgeId, g.distance, ...Object.values(saidOf([g], names).place)]),
  )
  return [...byPlace.values()].flatMap((groups): KindValue[] => {
    const { cep, cepScatter, shotCount, estimated } = groupsPooled(groups, r)
    const { cartridgeId, distance } = groups[0] ?? {}
    // an estimated place is on that of another shot: the group looks smaller than it is
    if (!cep?.length || !cepScatter || shotCount < enoughShots || estimated) return []
    const key = `size ${distance} ${cartridgeId}`
    const [value, shown] = [Math.log(cepScatter.mean), cep.length]
    if (!Number.isFinite(value)) return []
    return [{ key, kind: 'size', cartridgeId, distance, value, shown, groups, said: saidOf(groups, names) }]
  })
}

/** Every session of `file` with shots of the weapon `weaponId`, the first one first, with the results of these shots alone; none of a ladder or a test of ammunition. */
export function weaponDays(file: ShotbookFile, weaponId: string, r: ScoringRecords, names: SetupNames): WeaponDay[] {
  const spot = spotNames()
  const days = file.sessions
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .flatMap((whole) => {
      const groups = shotWith(whole, weaponId)
      if (groups.length === 0) return []
      const session = { ...whole, groups }
      const results = sessionResults(file, session, r).results.map((of): PastResult => ({ ...of, session }))
      return [{ session: whole, results, sizes: sizesOf(session, r, names, spot) }]
    })
  const all = Map.groupBy(
    days.flatMap((d) => d.results),
    resultKey,
  )
  const inTenths = new Map([...all].map(([key, its]) => [key, its.every((x) => x.score?.countsTenths)]))
  return days.map(({ session, results, sizes }) => {
    const scores = results.flatMap((result): KindValue[] => {
      const key = resultKey(result)
      const tenths = inTenths.get(key) ?? false
      const value = key === undefined ? undefined : perShotOf(result, tenths)
      if (value === undefined) return []
      const { disciplineId, groups } = result
      const said = saidOf(groups, names)
      return [{ key: `score ${key}`, kind: 'score', disciplineId, inTenths: tenths, value, shown: value, groups, said }]
    })
    return { session, values: [...scores, ...sizes] }
  })
}

/** What is looked at: a change the user entered, or one that the sessions show. */
export type Looked = { change: WeaponChange; run?: undefined } | { change?: undefined; run: SetupRun }

type SideName = 'before' | 'after'

/** The side of `change` that the sessions of `date` are on; those of its own day only where the user said it. */
const sideAt = (change: Pick<WeaponChange, 'date' | 'counts'>, date: string): SideName | undefined => {
  if (date === change.date) return change.counts
  return date < change.date ? 'before' : 'after'
}

/** Whether `said` is what `run` changed from, or to. */
function isOf(run: SetupRun, side: 'was' | 'now', said: SetupSaid): boolean {
  if (run.kind === 'ammunition') return said.ammunitionId === run[side]
  if (run.kind === 'lot') return said.ammunitionId === run.ammunitionId && plainText(said.lot) === plainText(run[side])
  const { position, rest } = said.place
  return (position ?? rest) !== undefined && fitsPlace(said.place, run[side])
}

/** Gives the side that a value of a day is on; none past the next change of the weapon, or past the next one of the same kind that the sessions show. */
function sidesOf(looked: Looked, { changes, runs }: Pick<EffectRecords, 'changes' | 'runs'>) {
  const { change, run } = looked
  const at = change ? change.date : run.first.date
  const others = changes.filter((c) => c.id !== change?.id)
  const same = run ? runs.filter((r) => r.kind === run.kind && r.id !== run.id).map((r) => r.first.date) : []
  const ownSide = (date: string, said: SetupSaid): SideName | undefined => {
    if (change) return sideAt(change, date)
    if (date <= at && isOf(run, 'was', said)) return same.every((d) => d > at || d <= date) ? 'before' : undefined
    return date >= at && isOf(run, 'now', said) && same.every((d) => d <= at || d >= date) ? 'after' : undefined
  }
  return {
    isClosed: others.some((c) => c.date > at) || same.some((d) => d > at),
    sideOf: (date: string, said: SetupSaid): SideName | undefined => {
      const side = ownSide(date, said)
      const isBetween = others.every((c) => {
        if (c.date === at) return sideAt(c, date) === side
        return sideAt(c, date) === (c.date < at ? 'after' : 'before')
      })
      return isBetween ? side : undefined
    },
  }
}

/** A value and the session it is of. */
export interface DayValue extends KindValue {
  session: Session
}

export interface EffectSide {
  /** The sessions compared, or while there are too few those there are, the first one first. */
  of: DayValue[]
  /** The rings per shot, or the CEP of all groups pooled, m; none of too few sessions. */
  shown?: number | undefined
}

/**
 * - `few`: more sessions may still give an answer.
 * - `never`: no more can.
 */
export type Answer = 'better' | 'worse' | 'none' | 'few' | 'never'

/** What the answer rests on where there is none. `count`: too few sessions; `days`: enough of them for the first answer, but they differ too much. */
export type Lack = 'count' | 'days'

export interface KindEffect
  extends Pick<KindValue, 'key' | 'kind' | 'disciplineId' | 'inTenths' | 'cartridgeId' | 'distance'> {
  /** Where all of it was shot; empty where nothing is known, and for a score, whose rules say it. */
  place: Place
  before: EffectSide
  after: EffectSide
  answer: Answer
  lack?: Lack | undefined
  /** Whether another answer comes with the 10th session. */
  isFirst: boolean
  /** Whether the next change came already: no more sessions can follow. */
  isClosed: boolean
  /** Whether the results got better even before the change. */
  hadPractice: boolean
  /** What else differs between the two sides. */
  also: { changes: WeaponChange[]; setup: SetupMove[] }
  /** How many of the sessions do not say the position, where others do. */
  unknownPlaces: number
}

/** What a comparison reads beside the days. */
export interface EffectRecords {
  /** All that the user entered for the weapon. */
  changes: readonly WeaponChange[]
  /** All that the sessions show, by `setupRuns`. */
  runs: readonly SetupRun[]
  r: ScoringRecords
}

/** How much is known of a place. */
const knownOf = ({ position, rest }: Place) => Number(position !== undefined) + Number(rest !== undefined)

/** The places that `all` were shot in, each once, without those that say less of the same. */
function placesIn(all: readonly Place[]): Place[] {
  const found: Place[] = []
  for (const place of all.toSorted((a, b) => knownOf(b) - knownOf(a)))
    if (knownOf(place) > 0 && !found.some((f) => fitsPlace(f, place))) found.push(place)
  return found.length > 0 ? found : [{}]
}

type Sided = DayValue & { side: SideName }

/** The values that are compared with each other, at most ten a side, one of each session. */
function kindsOf(days: readonly WeaponDay[], looked: Looked, sideOf: ReturnType<typeof sidesOf>['sideOf']) {
  const sided = days.flatMap(({ session, values }) =>
    values.flatMap((v): Sided[] => {
      const side = sideOf(session.date, v.said)
      return side ? [{ ...v, session, side }] : []
    }),
  )
  return [...Map.groupBy(sided, (v) => v.key).values()].flatMap((all) => {
    // the rules of a discipline say how it is shot, and another position is what is looked at
    const isAnywhere = all[0]?.kind === 'score' || looked.run?.kind === 'position'
    const places = isAnywhere ? [{}] : placesIn(all.map((v) => v.said.place))
    return places.map((place) => {
      const fitting = isAnywhere ? all : all.filter((v) => fitsPlace(v.said.place, place))
      const each = [...Map.groupBy(fitting, (v) => v.session).values()].flatMap(
        (its) => its.toSorted((a, b) => knownOf(b.said.place) - knownOf(a.said.place))[0] ?? [],
      )
      return {
        place,
        before: each.filter((v) => v.side === 'before').slice(-lastLook),
        after: each.filter((v) => v.side === 'after').slice(0, lastLook),
      }
    })
  })
}

type Kind = ReturnType<typeof kindsOf>[number]

const isReady = ({ before, after }: Pick<Kind, 'before' | 'after'>) =>
  Math.min(before.length, after.length) >= firstLook

/** The sessions of both sides, at most `most` of each. */
const countIn = ({ before, after }: Kind, most: number = lastLook) =>
  Math.min(most, before.length) + Math.min(most, after.length)

const valuesOf = (side: readonly DayValue[]) => side.map((v) => v.value)

/** Whether a difference of `margin` would have been found often enough at `limit`. */
function isFindable(a: Tested, b: Tested, limit: number, margin: number): boolean {
  const freedom = Math.min(a.degreesOfFreedom, b.degreesOfFreedom)
  const chance = studentTwoSidedQuantile(2 * powerNeeded - 1, freedom) * Math.sqrt(a.variance + b.variance)
  return meanShownAbove(a, b, limit) + chance <= margin
}

/** Whether `values`, the first one first, rose by more than chance does in 1 of 10 cases. */
function roseIn(values: readonly number[]): boolean {
  const n = values.length
  const [mx, my] = [(n - 1) / 2, mean(values)]
  const sxx = values.reduce((a, _, i) => a + (i - mx) ** 2, 0)
  const slope = values.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / sxx
  const rest = values.reduce((a, y, i) => a + (y - my - slope * (i - mx)) ** 2, 0)
  if (slope < 1e-9) return false
  return rest < 1e-18 || fSurvival((slope ** 2 * sxx * (n - 2)) / rest, 1, n - 2) < 0.2
}

/** The value of `side` that is shown. */
const shownOf = (side: readonly DayValue[], r: ScoringRecords): number | undefined => {
  if (side.length < firstLook) return undefined
  if (side[0]?.kind === 'score') return mean(side.map((v) => v.shown))
  return groupsPooled(
    side.flatMap((v) => v.groups),
    r,
  ).cep?.length
}

type Compared = Kind & { shown: { before: number; after: number } }

/** What the values of a kind with enough sessions say, or undefined where they differ too much from day to day. */
function verdictOf({ before, after, shown }: Compared, chance: number, limit: number): Answer | undefined {
  const delta = mean(valuesOf(after)) - mean(valuesOf(before))
  const isScore = after[0]?.kind === 'score'
  if (chance < limit) {
    // nothing is claimed against the values that the page shows
    if ((shown.after - shown.before) * delta <= 0) return undefined
    return delta > 0 === isScore ? 'better' : 'worse'
  }
  const [a, b] = [testedOf(valuesOf(after)), testedOf(valuesOf(before))]
  const isNone = areFlat(a, b) ? Math.abs(delta) < 1e-9 : isFindable(a, b, limit, margins[isScore ? 'score' : 'size'])
  return isNone ? 'none' : undefined
}

/** The value that most of `all` have; of equally many the one that comes first. */
function mostOf<T>(all: readonly T[], keyOf: (x: T) => string): T | undefined {
  const groups = [...Map.groupBy(all, keyOf).values()]
  return groups.reduce<T[]>((a, b) => (b.length > a.length ? b : a), [])[0]
}

/** What most sessions had before and after, where the two sides differ in it; undefined where they do not, or one is not known. */
function movedIn<T>(
  before: readonly T[],
  after: readonly T[],
  keyOf: (x: T) => string,
): { was: T; now: T } | undefined {
  const [was, now] = [mostOf(before, keyOf), mostOf(after, keyOf)]
  if (was === undefined || now === undefined) return undefined
  if (keyOf(was) !== keyOf(now)) return { was, now }
  const isNew = (others: readonly T[]) => (x: T) => !others.some((o) => keyOf(o) === keyOf(x))
  const [came, went] = [after.find(isNew(before)), before.find(isNew(after))]
  if (came !== undefined) return { was, now: came }
  return went === undefined ? undefined : { was: went, now }
}

const ammunitionIn = (all: readonly DayValue[]) => all.flatMap((v) => v.said.ammunitionId ?? [])
const lotsIn = (all: readonly DayValue[]) =>
  all.flatMap(({ said: { ammunitionId, lot } }) => (ammunitionId && lot ? [{ ammunitionId, lot }] : []))
const placesOf = (all: readonly DayValue[]) => all.flatMap(({ said: { place } }) => (knownOf(place) > 0 ? [place] : []))

/** What else than `looked` differs in the ammunition, its lot and the position. */
function setupMoves({ before, after }: Kind, { run }: Looked): SetupMove[] {
  const moves: SetupMove[] = []
  const ammunition = movedIn(ammunitionIn(before), ammunitionIn(after), (id) => id)
  if (ammunition) moves.push({ kind: 'ammunition', ...ammunition })
  // other ammunition has other lots
  const lot = ammunition ? undefined : movedIn(lotsIn(before), lotsIn(after), (l) => plainText(l.lot) ?? '')
  if (lot) moves.push({ kind: 'lot', ammunitionId: lot.now.ammunitionId, was: lot.was.lot, now: lot.now.lot })
  const place = movedIn(placesOf(before), placesOf(after), (x) => JSON.stringify([x.position, x.rest].map(plainText)))
  if (place && !fitsPlace(place.was, place.now)) moves.push({ kind: 'position', ...place })
  return moves.filter((m) => m.kind !== run?.kind)
}

/** How many of `all` say nothing of the position, where others do. */
function unknownIn(all: readonly DayValue[]): number {
  const unknown = all.filter((v) => v.groups.every((g) => g.position === undefined && g.rest === undefined)).length
  return unknown < all.length ? unknown : 0
}

/** Cuts a side to the first five while there are not ten: an answer between the two looks would add false ones. */
const atLook = (kind: Kind): Kind =>
  isReady(kind) && kind.after.length < lastLook ? { ...kind, after: kind.after.slice(0, firstLook) } : kind

/** Why there is no answer, and whether one can still come. */
function openAnswer({ before, after }: Kind, isClosed: boolean): Pick<KindEffect, 'answer' | 'lack'> {
  const lack = isReady({ before, after }) ? 'days' : 'count'
  const isOver = isClosed || before.length < firstLook || after.length >= lastLook
  return { answer: isOver ? 'never' : 'few', lack }
}

/** What a kind of result says together: its sides are `kind`, `answer` is that of the test. */
function effectFrom(
  kind: Omit<Compared, 'shown'> & { shown: { [K in SideName]: number | undefined } },
  answer: Answer | undefined,
  { looked, isClosed, changes }: { looked: Looked; isClosed: boolean; changes: readonly WeaponChange[] },
): KindEffect[] {
  const { before, after, place, shown } = kind
  const sample = after[0] ?? before[0]
  if (!sample) return []
  const { key, kind: of, disciplineId, inTenths, cartridgeId, distance } = sample
  const date = looked.change ? looked.change.date : looked.run.first.date
  // a smaller group is the better one
  const better = valuesOf(before).map((x) => (of === 'score' ? x : -x))
  return [
    {
      key,
      kind: of,
      disciplineId,
      inTenths,
      cartridgeId,
      distance,
      place,
      isClosed,
      before: { of: before, shown: shown.before },
      after: { of: after, shown: shown.after },
      ...(answer ? { answer } : openAnswer(kind, isClosed)),
      isFirst: answer !== undefined && !isClosed && after.length < lastLook,
      hadPractice: answer === 'better' && roseIn(better),
      also: {
        changes: changes.filter((c) => c.date === date && c.id !== looked.change?.id),
        setup: setupMoves(kind, looked),
      },
      unknownPlaces: unknownIn([...before, ...after]),
    },
  ]
}

/** What the sessions of `days` say of a change, those of most sessions first: every kind of result with enough of them on both sides, or else the one that comes nearest to it. Nothing where no session has a result on either side. */
export function effectOf(days: readonly WeaponDay[], looked: Looked, records: EffectRecords): KindEffect[] {
  const { changes, r } = records
  const { sideOf, isClosed } = sidesOf(looked, records)
  const all = kindsOf(days, looked, sideOf).toSorted(
    (a, b) => countIn(b, firstLook) - countIn(a, firstLook) || countIn(b) - countIn(a),
  )
  const ready = all.filter(isReady).slice(0, mostKinds)
  const compared = (ready.length > 0 ? ready : all.slice(0, 1)).map(atLook)
  const chances = compared.map((k) => (isReady(k) ? listsChance(valuesOf(k.after), valuesOf(k.before)) : 1))
  const limit = limitOf(chances, changeRate)
  return compared.flatMap((kind, i) => {
    const [before, after] = [shownOf(kind.before, r), shownOf(kind.after, r)]
    const isShown = before !== undefined && after !== undefined
    const answer = isShown ? verdictOf({ ...kind, shown: { before, after } }, chances[i] ?? 1, limit) : undefined
    return effectFrom({ ...kind, shown: { before, after } }, answer, { looked, isClosed, changes })
  })
}

/** What was measured beside the results on one side, for the reader alone: the velocities, and the mean place of the hits from the aim, m; that only where all was shot at one distance. */
export function measuredOf(
  { of }: EffectSide,
  r: ScoringRecords,
): { velocity?: VelocityStats | undefined; centre?: Point | undefined } {
  const all = of.flatMap((v) => v.groups.map((g) => ({ ...g, distance: distanceFor(g, v.session) })))
  const { groups, velocity, mixedCartridges } = sessionStats(
    {
      id: '',
      date: '',
      groups: all.map(({ distance, ...g }) => ({ ...g, ...(distance !== undefined && { distance }) })),
    },
    undefined,
    r.faces,
  )
  const [distance, ...others] = new Set(all.map((g) => g.distance))
  const offsets = groups.flatMap(({ aimOffset: at, shotCount: n }) =>
    at ? [{ x: at.dx.length, y: at.dy.length, n }] : [],
  )
  const n = offsets.reduce((a, o) => a + o.n, 0)
  const along = (key: 'x' | 'y') => si<'length'>(offsets.reduce((a, o) => a + o[key] * o.n, 0) / n)
  const isOne = distance !== undefined && others.length === 0 && n > 0
  return {
    ...(!mixedCartridges && { velocity }),
    ...(isOne && { centre: { x: along('x'), y: along('y') } }),
  }
}
