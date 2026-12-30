/** The results of one discipline over all sessions, and whether they changed. */
import { type Group, newestOf, type Session, type ShotbookFile } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { meanChance, type Tested } from './difference-test.ts'
import { spotNames } from './hit-place.ts'
import type { ScoringRecords } from './scoring.ts'
import { type DisciplineResult, type StageResult, sessionResults } from './session-results.ts'
import { type PooledStats, sessionStats } from './stats.ts'

/** A result of a discipline, and the session it was shot in. */
export interface PastResult extends DisciplineResult {
  session: Session
}

/** What the results of one discipline have in common: its id, and the programme where its rules leave a choice. Those of two choices are never compared: another distance or target gives other points. */
export function resultKey({
  disciplineId,
  choice,
}: Pick<DisciplineResult, 'disciplineId' | 'choice'>): string | undefined {
  return disciplineId === undefined || choice === undefined ? disciplineId : `${disciplineId}~${choice}`
}

/** The results of each discipline that has one by `resultKey`, newest first; the one shot last comes first. Needs the faces and the disciplines of `r`. */
export function resultsByDiscipline(file: ShotbookFile, r: ScoringRecords): Map<string, PastResult[]> {
  const by = new Map<string, PastResult[]>()
  for (const session of newestOf(file.sessions))
    for (const result of sessionResults(file, session, r).results) {
      const key = resultKey(result)
      if (key !== undefined) by.set(key, [...(by.get(key) ?? []), { ...result, session }])
    }
  return by
}

/** So many sessions a statement on a change takes, and so many at most are set against as many before them. */
export const changeFrom = 10
const mostCompared = 10

/**
 * The chance below which a difference is shown as a change. Small, since the test is repeated after every session: with
 * 0.01, up to 11 of 100 shooters who do not change are told of a change at least once in 30 sessions, with 0.05 it is
 * 36. The texts name this rate.
 */
const changeLimit = 0.01

/** So many points a chart takes: two are read as a line. */
export const chartFrom = 3

/** Without a programme, so many shots give a value. */
const enoughShots = 10

/** The mean of the last `n` values against that of the `n` before. */
export interface SetAgainst {
  n: number
  last: number
  before: number
  change: 'higher' | 'lower' | 'none'
}

export interface Progress {
  /** Whether the points per shot are in tenths: only where every result counts them. */
  inTenths: boolean
  /** The points per shot of each result, in their order; undefined for one that does not count (`perShotOf`), with `whole` also for an incomplete one. */
  perShot: (number | undefined)[]
  /** How many results have points per shot. */
  counted: number
  /** The last `n` of those against the `n` before, from `changeFrom` on. */
  compared?: SetAgainst
  /** The mean of all of them, while they are too few to compare. */
  mean?: number
  /** The highest of the complete results that rest on no assumption, of equal ones the first shot. */
  best?: PastResult
  /** The shots of the programme that count and the most they score, where all results with points per shot share both and `chartFrom` of them are complete: only these count then, with the points of the whole session, and nothing is worked out for the others. `estimated`: whether tenths of an estimated place are in the mean of the last results, and of those before. */
  whole?: { shots: number; max: number; estimated: { last: boolean; before: boolean } }
  /** The mean points per shot of each stage in the last `n` results that count, or in all while they are too few to compare; none with a single stage. */
  stages: { names: string[]; faceId: string; perShot: number }[]
}

export const mean = (values: readonly number[]): number => values.reduce((a, x) => a + x, 0) / values.length

/** What the test of a mean reads of `values`. */
export function testedOf(values: readonly number[]): Tested {
  const [m, n] = [mean(values), values.length]
  return { variance: values.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) / n, degreesOfFreedom: n - 1 }
}

const pointsOf = ({ score }: Pick<StageResult, 'score'>, inTenths: boolean) =>
  (inTenths ? score?.tenths : score?.rings) ?? 0

/**
 * The points per shot of `result`, each stage with the weight it has in the programme, so that a day with more shots of
 * the easy stage does not look like a good one. Undefined where a stage has less than half its shots, or nothing tells
 * the shots of several stages apart and the programme is not complete; without a known programme, with fewer than
 * `enoughShots`. Where only the best shots of a programme count, it is theirs, and undefined with a shot less or more:
 * the mean of all shots is lower than that of the best ones. Undefined too where a part of it rests on an assumption:
 * against results with the cartridge it would show a change that is none.
 */
export function perShotOf(result: DisciplineResult, inTenths: boolean): number | undefined {
  const { best, programme, shots, stages, state } = result
  if (result.cartridgeOpen) return undefined
  if (best !== undefined) return state === 'complete' ? pointsOf(result, inTenths) / best : undefined
  if (programme === undefined) return shots < enoughShots ? undefined : pointsOf(result, inTenths) / shots
  const isMixed = state !== 'complete' && stages.some((s) => s.names.length > 1)
  if (isMixed || stages.some((s) => s.shots * 2 < (s.programme ?? 0))) return undefined
  return stages.reduce((a, s) => a + ((s.programme ?? 0) * pointsOf(s, inTenths)) / s.shots, 0) / programme
}

/** Whether both have no spread but for rounding. */
export const areFlat = (a: Tested, b: Tested): boolean => Math.max(a.variance, b.variance) < 1e-18

/** The chance of a difference at least as large between the means of `now` and `then` where nothing changed. */
export function listsChance(now: readonly number[], then: readonly number[]): number {
  const [a, b, delta] = [testedOf(now), testedOf(then), mean(now) - mean(then)]
  if (!areFlat(a, b)) return meanChance(a, b, delta)
  // equal results on both sides have no spread for a t, but come in this order by chance: 5 against 5 others in 1 of 126 cases
  return Math.abs(delta) > 1e-9 ? now.reduce((chance, _, i) => (chance * (i + 1)) / (then.length + i + 1), 2) : 1
}

/** The last ones of `values`, the newest first, against as many before them, `most` at most: a difference with a chance below `limit` is shown. Undefined with fewer than `changeFrom`. */
export function setAgainst(
  values: readonly number[],
  { most = Number.POSITIVE_INFINITY, limit }: { most?: number; limit: number },
): SetAgainst | undefined {
  if (values.length < changeFrom) return undefined
  const n = Math.min(most, Math.floor(values.length / 2))
  const [now, then] = [values.slice(0, n), values.slice(n, 2 * n)]
  const [last, before] = [mean(now), mean(then)]
  const isShown = listsChance(now, then) < limit
  const change = last > before ? 'higher' : 'lower'
  return { n, last, before, change: isShown ? change : 'none' }
}

/** What the results that count have in common of their programme. */
function programmeOf(counted: readonly PastResult[]): { shots: number; max: number } | undefined {
  const [programme, ...others] = counted.map(({ best, programme: all, max }) => ({ shots: best ?? all, max }))
  const { shots, max } = programme ?? {}
  if (shots === undefined || max === undefined) return undefined
  return others.every((o) => o.shots === shots && o.max === max) ? { shots, max } : undefined
}

const keyOf = ({ faceId, names }: StageResult) => [faceId, ...names].join('\n')

/** The means of the stages in `results`, as the newest complete one has them: an incomplete one may have two of them as one. */
function stageMeans(results: readonly PastResult[], inTenths: boolean): Progress['stages'] {
  const { stages = [] } = results.find((r) => r.state === 'complete') ?? results[0] ?? {}
  if (stages.length < 2) return []
  return stages.flatMap((stage) => {
    const same = results.flatMap((r) => r.stages.filter((s) => keyOf(s) === keyOf(stage) && s.shots > 0))
    const perShot = same.map((s) => pointsOf(s, inTenths) / s.shots)
    return same.length === 0 ? [] : [{ names: stage.names, faceId: stage.faceId, perShot: mean(perShot) }]
  })
}

/** What the `results` of one discipline, newest first, say together. */
export function progressOf(results: readonly PastResult[]): Progress {
  const inTenths = results.every((r) => r.score?.countsTenths)
  const all = results.map((r) => perShotOf(r, inTenths))
  const programme = programmeOf(results.filter((_, i) => all[i] !== undefined))
  const complete = results.filter((r) => r.state === 'complete' && !r.cartridgeOpen)
  const isWhole = programme !== undefined && complete.length >= chartFrom
  const perShot = isWhole ? all.map((x, i) => (results[i]?.state === 'complete' ? x : undefined)) : all
  const values = perShot.filter((x) => x !== undefined)
  const compared = setAgainst(values, { most: mostCompared, limit: changeLimit })
  const counted = results.filter((_, i) => perShot[i] !== undefined)
  const n = compared?.n ?? counted.length
  const isAbout = (of: readonly PastResult[]) => inTenths && of.some((r) => r.estimated)
  const best = complete
    .filter((r) => r.max !== undefined)
    .toReversed()
    .reduce<PastResult | undefined>((a, r) => (a && pointsOf(a, inTenths) >= pointsOf(r, inTenths) ? a : r), undefined)
  return {
    inTenths,
    perShot,
    counted: values.length,
    ...(compared ? { compared } : values.length > 0 && { mean: mean(values) }),
    ...(best && { best }),
    ...(isWhole && {
      whole: {
        ...programme,
        estimated: { last: isAbout(counted.slice(0, n)), before: isAbout(counted.slice(n, 2 * n)) },
      },
    }),
    stages: stageMeans(counted.slice(0, n), inTenths),
  }
}

/** The groups shot with one cartridge at one distance, pooled. */
export interface CartridgeSize {
  cartridgeId: string
  distance: number
  sessions: number
  pooled: PooledStats
}

/** The sizes of the groups of `sessions` without a discipline, by cartridge and distance, those shot last first; none of so few shots that the size says little, and none of a ladder or an ammunition test, which would mix its loads. */
export function sizesByCartridge(sessions: readonly Session[], { faces = [] }: ScoringRecords): CartridgeSize[] {
  const by = new Map<string, { cartridgeId: string; distance: number; sessions: Set<string>; groups: Group[] }>()
  const nameOf = spotNames()
  for (const { id, groups } of newestOf(sessions.filter((s) => s.test === undefined)))
    for (const group of groups) {
      const { cartridgeId, disciplineId, shots } = group
      if (disciplineId !== undefined || cartridgeId === undefined || group.distance === undefined) continue
      // of a single one there is no size
      if (shots.filter((s) => !s.excluded).length < 2) continue
      const distance = si<'length'>(nameOf({ distance: group.distance }).distance)
      const key = `${distance} ${cartridgeId}`
      const known = by.get(key) ?? { cartridgeId, distance, sessions: new Set<string>(), groups: [] }
      known.sessions.add(id)
      // with one distance the size has a length
      known.groups.push({ ...group, distance })
      by.set(key, known)
    }
  return [...by].flatMap(([id, { cartridgeId, distance, sessions: its, groups }]) => {
    const { pooled } = sessionStats({ id, date: '', groups }, undefined, faces)
    return pooled.cep && !pooled.smallSample ? [{ cartridgeId, distance, sessions: its.size, pooled }] : []
  })
}
