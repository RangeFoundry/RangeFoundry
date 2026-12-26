/** The results of a session: its scored groups by discipline, each against the shots and rings its programme has. */
import type { Group, Session, ShotbookFile } from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  groupTotal,
  type ScoredDiscipline,
  type ScoredFace,
  type ScoringRecords,
  sameRings,
  statsOf,
  sumOf,
} from './scoring.ts'
import type { Score } from './stats.ts'

/** How the shots that count stand against the programme. */
export type ProgrammeState = 'complete' | 'incomplete' | 'tooMany'

interface Result {
  /** Undefined without a shot that counts. */
  score?: Score | undefined
  /** The shots that count: no excluded and no sighting shots, and none of a group without a score. */
  shots: number
  /** The shots of the programme, where the catalogue states them. */
  programme?: number | undefined
  /** The most that can be scored, in tenths where the score counts them: with the programme, or without a discipline with the shots fired. None with more shots than the programme has. */
  max?: number | undefined
  /** Undefined without a programme. */
  state?: ProgrammeState | undefined
}

export interface StageResult extends Result {
  /** As the catalogue names it: several where they are shot on one face and nothing tells their shots apart, none where it has no name. */
  names: string[]
  faceId: string
}

export interface DisciplineResult extends Result {
  /** Undefined for the groups without a discipline, and those on a face that theirs is not shot on. */
  disciplineId?: string | undefined
  /** All stages of the programme, also those without a shot; without a discipline one for each face. */
  stages: StageResult[]
  /** Whether a part of the score rests on a hole nobody said. */
  cartridgeOpen: boolean
  /** The discipline that has the shots of this result as one of its stages: they count for both, and are never added together. */
  stageOf?: string | undefined
}

export interface SessionResults {
  /** In the order of the groups; those without a discipline come last. */
  results: DisciplineResult[]
  /** How many groups have a score. */
  scored: number
  /** How many groups the session has. */
  groups: number
}

/** A group with a score, and how many of its shots count. */
interface Scored extends Score {
  group: Group
  faceId: string
  shots: number
}

interface Stage {
  names: string[]
  faceId: string
  programme?: number | undefined
  /** The discipline that its shots count for as well. */
  alsoScoredAs?: string | undefined
  of: Scored[]
}

const findFace = (id: string, faces: readonly ScoredFace[]) => faces.find((f) => f.id === id)

const count = (of: readonly { shots: number }[]) => of.reduce((n, { shots }) => n + shots, 0)

/** The sum of `numbers`, or undefined where one of them is. */
const sumOfAll = (numbers: readonly (number | undefined)[]): number | undefined =>
  numbers.reduce((a, b) => (a === undefined || b === undefined ? undefined : a + b), 0)

/** The face of `discipline` that `faceId` counts for: itself, or one with the same rings. An earlier one stands for itself. */
function faceOn(faceId: string, discipline: ScoredDiscipline, faces: readonly ScoredFace[]): string | undefined {
  const { targets, earlier = [] } = discipline
  if (targets.some((t) => t.faceId === faceId)) return faceId
  const face = findFace(faceId, faces)
  const same = face && faces.find((f) => targets.some((t) => t.faceId === f.id) && sameRings(f, face))
  return same?.id ?? earlier.find((t) => t.faceId === faceId)?.faceId
}

/** Whether the face of a group is one that its discipline is not shot on: its score then stands apart. */
export function isOffFace(
  { faceId, disciplineId }: Pick<Group, 'faceId' | 'disciplineId'>,
  { faces = [], disciplines = [] }: ScoringRecords,
): boolean {
  const discipline = disciplines.find((d) => d.id === disciplineId)
  return faceId !== undefined && discipline !== undefined && faceOn(faceId, discipline, faces) === undefined
}

/** `of` cut into parts of as many shots as `stages` have, in their order. Undefined where a group lies across two of them, or shots are missing or left over. */
function inOrder(of: readonly Scored[], stages: readonly (number | undefined)[]): Scored[][] | undefined {
  const rest = [...of]
  const parts = stages.map((shots = 0) => {
    const part: Scored[] = []
    while (count(part) < shots && rest[0]) part.push(...rest.splice(0, 1))
    return part
  })
  return rest.length === 0 && parts.every((part, i) => count(part) === stages[i]) ? parts : undefined
}

type Target = ScoredDiscipline['targets'][number]

/** How far away a stage is shot, m. */
const stageDistance = ({ faceId, eventId }: Target, faces: readonly ScoredFace[]): number | undefined => {
  const mm = findFace(faceId, faces)?.events.find((e) => e.id === eventId)?.distance.value
  return mm === undefined ? undefined : mm / 1000
}

/** The distances the stages of `discipline` are shot at, m, each once, in the order of the programme; only those on `faceId` with one. */
export const stageDistances = (
  { targets }: ScoredDiscipline,
  faces: readonly ScoredFace[],
  faceId?: string,
): number[] => [
  ...new Set(
    targets.filter((t) => faceId === undefined || t.faceId === faceId).flatMap((t) => stageDistance(t, faces) ?? []),
  ),
]

/** The one of `distances` that `distance` stands for: the nearest within a tenth, so that 25 yd are 25 m. */
export const distanceAmong = (distances: readonly number[], distance: number | undefined): number | undefined =>
  distance === undefined
    ? undefined
    : distances
        .filter((m) => Math.abs(m - distance) <= m / 10)
        .toSorted((a, b) => Math.abs(a - distance) - Math.abs(b - distance))[0]

/**
 * The distance the next stage of `discipline` is shot at, m: the first of its programme that lacks shots of the other
 * groups of `session`; for `group` one on its face, where the discipline has it. Shots without a distance are of the
 * first stages that lack some. Undefined once all are shot.
 */
export function nextDistance(
  session: Session,
  group: Group,
  discipline: ScoredDiscipline,
  faces: readonly ScoredFace[],
): number | undefined {
  const distances = stageDistances(discipline, faces)
  const shot = new Map<number | undefined, number>()
  for (const g of session.groups) {
    if (g.id === group.id || g.disciplineId !== discipline.id) continue
    const at = distanceAmong(distances, g.distance)
    shot.set(at, (shot.get(at) ?? 0) + statsOf(g, { faces }).shotCount)
  }
  /** Takes up to `n` of the shots at `at`, and says how many. */
  const take = (at: number | undefined, n: number) => {
    const taken = Math.min(n, shot.get(at) ?? 0)
    shot.set(at, (shot.get(at) ?? 0) - taken)
    return taken
  }
  const lacking = discipline.targets.filter((t) => {
    // a stage whose shots nobody states is over with its first
    const n = t.shots ?? 1
    const here = take(stageDistance(t, faces), n)
    return here + take(undefined, n - here) < n
  })
  const onFace = discipline.targets.some((t) => t.faceId === group.faceId)
  const next = lacking.find((t) => !onFace || t.faceId === group.faceId)
  return next && stageDistance(next, faces)
}

/** Stages of one face, with the groups that are theirs. */
interface Part {
  its: readonly Target[]
  of: readonly Scored[]
}

const programmeOf = (its: readonly Target[]) =>
  its.length === 0 ? undefined : sumOfAll(its.map((target) => target.shots))

/** `whole` cut by the distance its stages are shot at. Groups without one of these distances are of the stages that lack shots, together. */
function byDistance(whole: Part, faces: readonly ScoredFace[]): Part[] {
  const { its, of } = whole
  const far = (t: Target) => stageDistance(t, faces)
  const distances = [...new Set(its.flatMap((t) => far(t) ?? []))]
  if (distances.length < 2 || of.length === 0) return [whole]
  const on = Map.groupBy(of, (s) => distanceAmong(distances, s.group.distance))
  const parts = [...Map.groupBy(its, far)].map(([m, at]): Part => ({ its: at, of: on.get(m) ?? [] }))
  const lacks = (p: Part) => count(p.of) < (programmeOf(p.its) ?? Number.POSITIVE_INFINITY)
  const said = [...on.keys()].filter((m) => m !== undefined)
  // all that have one at one distance, and more than is shot there: it was said of the session, not of each target
  if (said.length === 1 && parts.some((p) => p.of.length > 0 && !lacks(p) && count(p.of) !== programmeOf(p.its)))
    return [whole]
  if (!on.has(undefined)) return parts
  const full = parts.filter((p) => !lacks(p))
  const isOpen = (t: Target) => !full.some((p) => p.its.includes(t))
  const open = { its: its.filter(isOpen), of: of.filter((s) => !full.some((p) => p.of.includes(s))) }
  return open.its.length > 0 ? [...full, open] : [whole]
}

/** The stages of `discipline` with the shots of each. Those on one face are told apart by their distance, and where that is the same, by the order of the groups, if the programme is complete and they fit it; else they are one. */
function stagesOf(
  of: readonly Scored[],
  discipline: ScoredDiscipline | undefined,
  faces: readonly ScoredFace[],
): Stage[] {
  const { targets = [] } = discipline ?? {}
  const on = Map.groupBy(of, (s) => (discipline && faceOn(s.faceId, discipline, faces)) ?? s.faceId)
  const byFace = [...new Set([...targets.map((t) => t.faceId), ...on.keys()])].map((faceId) => ({
    faceId,
    its: targets.filter((t) => t.faceId === faceId),
    of: on.get(faceId) ?? [],
  }))
  const isComplete = byFace.every((s) => programmeOf(s.its) === count(s.of))
  const inTurn = ({ its, of: shot }: Part): Part[] => {
    const isNamed = its.length > 1 && its.every((t) => t.stage !== undefined)
    const parts =
      isComplete && isNamed
        ? inOrder(
            shot,
            its.map((t) => t.shots),
          )
        : undefined
    return parts ? its.map((t, i) => ({ its: [t], of: parts[i] ?? [] })) : [{ its, of: shot }]
  }
  return byFace.flatMap(({ faceId, ...whole }) => {
    const first = ({ its: [t] }: Part) => (t ? whole.its.indexOf(t) : -1)
    return byDistance(whole, faces)
      .flatMap(inTurn)
      .toSorted((a, b) => first(a) - first(b))
      .map(({ its, of: shot }) => ({
        names: its.flatMap((t) => t.stage ?? []),
        faceId,
        programme: programmeOf(its),
        alsoScoredAs: its.length === 1 ? its[0]?.alsoScoredAs : undefined,
        of: [...shot],
      }))
  })
}

function stateOf(shots: number, programme: number | undefined): ProgrammeState | undefined {
  if (programme === undefined) return undefined
  if (shots === programme) return 'complete'
  return shots < programme ? 'incomplete' : 'tooMany'
}

/** The state of all stages: too many in one of them are not made up by those that another lacks. */
function stateOfAll(states: readonly (ProgrammeState | undefined)[]): ProgrammeState | undefined {
  if (states.length === 0 || states.includes(undefined)) return undefined
  return (['tooMany', 'incomplete'] as const).find((s) => states.includes(s)) ?? 'complete'
}

/** The most that `shots` can score on `face`. */
function most(shots: number | undefined, face: ScoredFace | undefined, inTenths: boolean): number | undefined {
  if (shots === undefined || !face?.rings.length) return undefined
  const best = Math.max(...face.rings.map((r) => r.value))
  return (shots * (best * 10 + (inTenths && face.decimal ? 9 : 0))) / 10
}

/** The result of the scored groups `of` in the discipline of this id, or of those without one. */
function resultOf(of: readonly Scored[], r: ScoringRecords, disciplineId?: string) {
  const { faces = [], disciplines = [] } = r
  const discipline = disciplines.find((d) => d.id === disciplineId)
  const stages = stagesOf(of, discipline, faces)
  const score = sumOf(of)
  // where only the best shots count, the sum of all has no such bound
  const allowed = (s: Stage) => (discipline?.best === undefined ? s.programme : undefined)
  const shotsOf = (s: Stage) => (disciplineId === undefined ? count(s.of) : allowed(s))
  const mostOf = (s: Stage, inTenths = discipline?.tenths === true) =>
    most(shotsOf(s), findFace(s.faceId, faces), inTenths)
  const results = stages.map((s): StageResult => {
    const [own, state] = [sumOf(s.of), stateOf(count(s.of), s.programme)]
    const max = state === 'tooMany' ? undefined : mostOf(s, own?.countsTenths)
    return { names: s.names, faceId: s.faceId, score: own, shots: count(s.of), programme: s.programme, max, state }
  })
  const state = stateOfAll(results.map((s) => s.state))
  const result = {
    disciplineId,
    score,
    shots: count(of),
    programme: disciplineId === undefined ? undefined : sumOfAll(stages.map((s) => s.programme)),
    max: state === 'tooMany' ? undefined : sumOfAll(stages.map((s) => mostOf(s, score?.countsTenths))),
    state,
    stages: results,
  }
  return { result, stages, of }
}

type Built = ReturnType<typeof resultOf> & { stageOf?: string }

/**
 * The results of the disciplines in `by`. A stage that counts for a discipline of its own gives a result there too. Where
 * groups are set to that one as well, the shots of both together are the stage of both when they are just its programme;
 * else each keeps its own.
 */
function resultsOf(by: ReadonlyMap<string, readonly Scored[]>, r: ScoringRecords): Built[] {
  const shared = new Set<string>()
  const built = [...by].flatMap(([id, of]): Built[] => {
    const also = r.disciplines
      ?.find((d) => d.id === id)
      ?.targets.find((t) => t.alsoScoredAs !== undefined)?.alsoScoredAs
    if (also === undefined) return [resultOf(of, r, id)]
    const own = by.get(also) ?? []
    const both = resultOf([...own, ...of], r, id)
    const stage = both.stages.find((s) => s.alsoScoredAs === also)
    const isShared =
      stage !== undefined && (own.length === 0 ? stage.of.length > 0 : count(stage.of) === stage.programme)
    if (!stage || !isShared) return [resultOf(of, r, id)]
    shared.add(also)
    return [both, { ...resultOf(stage.of, r, also), stageOf: id }]
  })
  return built.filter(
    ({ result: { disciplineId = '' }, stageOf }) => stageOf !== undefined || !shared.has(disciplineId),
  )
}

/**
 * The results of `session`: for each discipline of its scored groups the sum of their rings, by stage and in total, out
 * of what the programme allows, and whether its shots are complete. Groups without a discipline, or on a face that theirs
 * is not shot on, are a result of their own. Needs the faces and the disciplines of `r`.
 */
export function sessionResults(file: ShotbookFile, session: Session, r: ScoringRecords): SessionResults {
  const scored = session.groups.flatMap((group): Scored[] => {
    const [score, { shotCount: shots }] = [groupTotal(group, r), statsOf(group, r)]
    return score && shots > 0 && group.faceId !== undefined ? [{ ...score, group, faceId: group.faceId, shots }] : []
  })
  const by = Map.groupBy(scored, ({ group }) => (isOffFace(group, r) ? undefined : group.disciplineId))
  const named = new Map([...by].flatMap(([id, of]) => (id === undefined ? [] : [[id, of] as const])))
  const others = by.get(undefined)
  const built: Built[] = [...resultsOf(named, r), ...(others ? [resultOf(others, r)] : [])]
  return {
    results: built.map(({ result, of, stageOf }) => ({
      ...result,
      cartridgeOpen: of.some((s) => cartridgeOpen(file, session, s.group, r)),
      ...(stageOf !== undefined && { stageOf }),
    })),
    scored: scored.length,
    groups: session.groups.length,
  }
}
