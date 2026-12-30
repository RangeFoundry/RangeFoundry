/** The results of a session: its scored groups by discipline, each against the shots and rings its programme has. */
import { distanceOf, type Group, type Session, type ShotbookFile } from '@rangefoundry/session-model'
import {
  awaitsScore,
  cartridgeOpen,
  groupTotal,
  type ScoredDiscipline,
  type ScoredFace,
  type ScoringRecords,
  sameRings,
  scoreOf,
  statsOf,
  sumOf,
} from './scoring.ts'
import { countedShots, type RingScore, type Score } from './stats.ts'

/** How the shots that count stand against the programme. */
export type ProgrammeState = 'complete' | 'incomplete' | 'tooMany'

interface Result {
  /** Undefined without a shot that counts. */
  score?: Score | undefined
  /** The shots that count, with the misses: no excluded and no sighting shots, and none of a group without a score. */
  shots: number
  /** The shots of the programme, where the catalogue states them. */
  programme?: number | undefined
  /** The most that can be scored, in tenths where the score counts them: with the programme, or without a discipline with the shots fired. None with more shots than the programme has. */
  max?: number | undefined
  /** Undefined without a programme. */
  state?: ProgrammeState | undefined
  /** How many targets with shots may be of it but do not count yet, as what they are shot with is not confirmed: with any, the score is the sum so far, not to be set against `max` or `programme`. None once all shots of the programme are there. */
  waiting: number
  /** Some of its shots have an estimated place, and its tenths count from it. */
  estimated?: boolean | undefined
}

export interface StageResult extends Result {
  /** As the catalogue names it: several where they are shot on one face and nothing tells their shots apart, none where it has no name. */
  names: string[]
  faceId: string
  /** The ids of its groups, in their order. */
  groups: string[]
  /** The id of the group that lacks shots, where the stage does and nothing else can be meant: its only one, or the one with the fewest. */
  lacking?: string | undefined
}

export interface DisciplineResult extends Result {
  /** Undefined for the groups without a discipline, and those on a face that theirs is not shot on. */
  disciplineId?: string | undefined
  /** The groups whose shots it counts. */
  groups: Group[]
  /** All stages of the programme, also those without a shot; without a discipline one for each face. */
  stages: StageResult[]
  /** How many shots of the programme count, the best ones: the score is theirs once the programme is complete, until then that of all shots. */
  best?: number | undefined
  /** Which of the programmes it is where the rules leave a choice, as the catalogue numbers them. */
  choice?: number | undefined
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
  /** How many of those without a score a sum waits for, or without a sum, how many will have one, once what they are shot with is confirmed. */
  waiting: number
}

/** Groups that stand together under one heading: those of a `stage`, or on one face without a result. */
export interface GroupSection {
  stage?: StageResult
  faceId?: string | undefined
  groups: Group[]
}

/** The groups of a session, each once, under the stages of its results. One without a score stands with the stage on its face, or apart where that could be several. */
export function sectionsOf(groups: readonly Group[], { results }: Pick<SessionResults, 'results'>): GroupSection[] {
  const stages = results
    .filter((r) => r.stageOf === undefined)
    .flatMap((r) => r.stages)
    .filter((s) => s.groups.length > 0)
  const stageOf = (g: Group) => {
    const own = stages.find((s) => s.groups.includes(g.id))
    const [on, ...others] = stages.filter((s) => s.faceId === g.faceId)
    return own ?? (others.length === 0 ? on : undefined)
  }
  const by = Map.groupBy(groups, stageOf)
  return [
    ...stages.map((stage) => ({ stage, faceId: stage.faceId, groups: by.get(stage) ?? [] })),
    ...[...Map.groupBy(by.get(undefined) ?? [], (g) => g.faceId)].map(([faceId, its]) => ({ faceId, groups: its })),
  ]
}

/** What a shot that counts scored; one that missed the paper scored 0. */
export type ShotScore = Pick<RingScore, 'value' | 'decimal' | 'innerTen'>

/** A group with a score, and how many of its shots count. */
interface Scored extends Score {
  group: Group
  faceId: string
  /** The one that holds for it. */
  distance: Group['distance'] | undefined
  shots: number
  estimated: boolean
  /** What each of these shots scored. */
  each: ShotScore[]
}

interface Stage {
  names: string[]
  faceId: string
  programme?: number | undefined
  /** The discipline that its shots count for as well. */
  alsoScoredAs?: string | undefined
  of: Scored[]
}

/** The distance that holds for `group`: its own, or that of `session`. */
export const distanceFor = (group: Group, session: Session): Group['distance'] => group.distance ?? distanceOf(session)

const findFace = (id: string, faces: readonly ScoredFace[]) => faces.find((f) => f.id === id)

const count = (of: readonly { shots: number }[]) => of.reduce((n, { shots }) => n + shots, 0)

/** The sum of `numbers`, or undefined where one of them is. */
const sumOfAll = (numbers: readonly (number | undefined)[]): number | undefined =>
  numbers.reduce((a, b) => (a === undefined || b === undefined ? undefined : a + b), 0)

/** The face of `discipline` that `faceId` counts for: itself, or one with the same rings. An earlier one stands for itself, or for the one that took its place. */
export function faceOn(faceId: string, discipline: ScoredDiscipline, faces: readonly ScoredFace[]): string | undefined {
  const { targets, earlier = [] } = discipline
  if (targets.some((t) => t.faceId === faceId)) return faceId
  const old = earlier.find((t) => t.faceId === faceId)
  if (old?.now !== undefined) return old.now
  const face = findFace(faceId, faces)
  const same = face && faces.find((f) => targets.some((t) => t.faceId === f.id) && sameRings(f, face))
  return same?.id ?? old?.faceId
}

/** Whether the face of a group is one that its discipline is not shot on: its score then stands apart. */
export function isOffFace(
  { faceId, disciplineId }: Pick<Group, 'faceId' | 'disciplineId'>,
  { faces = [], disciplines = [] }: ScoringRecords,
): boolean {
  const discipline = disciplines.find((d) => d.id === disciplineId)
  return faceId !== undefined && discipline !== undefined && faceOn(faceId, discipline, faces) === undefined
}

/** The scores of the shots of `group` that count: without the excluded and the sighting ones. */
function eachOf(group: Group, r: ScoringRecords): Scored['each'] {
  const score = scoreOf(group, r)
  if (!score || 'issue' in score) return []
  const { bulls } = findFace(group.faceId ?? '', r.faces ?? []) ?? {}
  const hits = score.score.shots.filter((s, i) => !group.shots[i]?.excluded && !bulls?.[s.bull ?? -1]?.sighter)
  return [...hits, ...Array.from({ length: group.misses ?? 0 }, () => ({ value: 0, decimal: 0, innerTen: false }))]
}

/** What each hit of `group` that counts scored, in their order; undefined where not all of them have a score. */
export function hitScores(group: Group, r: ScoringRecords): ShotScore[] | undefined {
  const [each, hits = []] = [eachOf(group, r), statsOf(group, r).shape?.shots]
  return each.length === hits.length + (group.misses ?? 0) ? each.slice(0, hits.length) : undefined
}

/** What each shot that a result is the sum of scored, the highest first; of a group alone, of all its shots that count. */
export function shotScores(
  { groups, state, best }: Pick<DisciplineResult, 'groups'> & Partial<Pick<DisciplineResult, 'state' | 'best'>>,
  r: ScoringRecords,
): ShotScore[] {
  const shots = highestFirst(groups.flatMap((g) => eachOf(g, r)))
  return state === 'complete' ? shots.slice(0, best) : shots
}

/** Whether a result stands as it is: all shots of its programme are there, or without one all groups of the session have a score, and nothing it rests on is to be confirmed. */
export const isFinal = (
  { state, cartridgeOpen: isOpen }: Pick<DisciplineResult, 'state' | 'cartridgeOpen'>,
  { scored, groups }: Pick<SessionResults, 'scored' | 'groups'>,
): boolean => !isOpen && (state === undefined ? scored === groups : state === 'complete')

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
const stageDistance = ({ faceId, eventId, distance }: Target, faces: readonly ScoredFace[]): number | undefined => {
  const mm = distance?.value ?? findFace(faceId, faces)?.events.find((e) => e.id === eventId)?.distance.value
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

/** Which choice of distance or class of `discipline` a target is of: that of its face, and of several on one face the one nearest the `distance` it is shot at, without any the first. Undefined where the target is none of its own. */
export function choiceOf(
  { faceId, distance }: { faceId?: string | undefined; distance?: Group['distance'] | undefined },
  discipline: ScoredDiscipline,
  faces: readonly ScoredFace[],
): number | undefined {
  const on = faceId === undefined ? undefined : faceOn(faceId, discipline, faces)
  const its = discipline.targets.filter((t) => t.faceId === on)
  const away = (t: Target) => Math.abs((stageDistance(t, faces) ?? 0) - (distance ?? 0))
  return (distance === undefined ? its : its.toSorted((a, b) => away(a) - away(b)))[0]?.choice
}

/** `discipline` as `of` shot it: where its rules leave a choice of distance or class, once for each choice with shots. */
function programmesOf(of: readonly Scored[], discipline: ScoredDiscipline | undefined, faces: readonly ScoredFace[]) {
  const by = Map.groupBy(of, (s) => discipline && choiceOf(s, discipline, faces))
  return [...by].map(([choice, its]) => ({
    choice,
    its,
    programme: discipline && { ...discipline, targets: discipline.targets.filter((t) => t.choice === choice) },
  }))
}

const highestFirst = (shots: readonly ShotScore[]) =>
  shots.toSorted(
    (a, b) => b.value - a.value || (b.decimal ?? 0) - (a.decimal ?? 0) || Number(b.innerTen) - Number(a.innerTen),
  )

/** The score of the best `n` shots of `of`. */
function bestOf(n: number, of: readonly Scored[]): Score {
  const shots = highestFirst(of.flatMap((s) => s.each)).slice(0, n)
  const tenths = sumOfAll(shots.map((s) => s.decimal))
  return {
    rings: shots.reduce((sum, s) => sum + s.value, 0),
    tenths: tenths === undefined ? undefined : Math.round(tenths * 10) / 10,
    countsTenths: of.every((s) => s.countsTenths),
  }
}

/**
 * The distance the next stage of `discipline` is shot at, m: the first of its programme that lacks shots of the other
 * groups of `session`; for `group` one on its face, where the discipline has it. A group counts for the stages on its
 * face, without a distance for the first that lack shots. Of a choice of distance or class only the one that was shot,
 * or whose face `group` is on, is the programme. Undefined once all are shot.
 */
export function nextDistance(
  session: Session,
  group: Group,
  discipline: ScoredDiscipline,
  faces: readonly ScoredFace[],
): number | undefined {
  const faceOf = ({ faceId }: Group) => (faceId === undefined ? undefined : faceOn(faceId, discipline, faces))
  const choiceFor = (g: Group) => choiceOf({ ...g, distance: distanceFor(g, session) }, discipline, faces)
  const others = session.groups.filter(
    (g) => g.id !== group.id && g.disciplineId === discipline.id && !isOffFace(g, { faces, disciplines: [discipline] }),
  )
  const chosen = [group, ...others].find((g) => faceOf(g) !== undefined)
  const choice = chosen ? choiceFor(chosen) : discipline.targets[0]?.choice
  const targets = discipline.targets.filter((t) => t.choice === choice)
  const onFaceOf = (g: Group) => {
    const face = faceOf(g)
    return targets.filter((t) => face === undefined || t.faceId === face)
  }
  const shot = others
    .filter((g) => choiceFor(g) === choice)
    .map((g) => {
      const its = onFaceOf(g)
      const at = distanceAmong(stageDistances({ ...discipline, targets: its }, faces), g.distance)
      const stages = at === undefined ? its : its.filter((t) => stageDistance(t, faces) === at)
      return { at, stages, left: countedShots(statsOf(g, { faces })) }
    })
    .toSorted((a, b) => Number(a.at === undefined) - Number(b.at === undefined))
  const lacking = targets.filter((t) => {
    // a stage whose shots nobody states is over with its first
    let lacks = t.shots ?? 1
    for (const its of shot.filter((x) => x.stages.includes(t))) {
      const taken = Math.min(lacks, its.left)
      its.left -= taken
      lacks -= taken
    }
    return lacks > 0
  })
  const next = lacking.find((t) => onFaceOf(group).includes(t))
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
  // shots on an earlier target are those of a stage of today, which would stand there empty
  const isEarlier = discipline !== undefined && byFace.some((s) => s.its.length === 0)
  const shown = isEarlier ? byFace.filter((s) => s.of.length > 0) : byFace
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
  return shown.flatMap(({ faceId, ...whole }) => {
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

/** The id of the one of `of` with fewer shots than each other. */
function lackingOf(of: readonly Scored[]): string | undefined {
  const [fewest, next] = of.toSorted((a, b) => a.shots - b.shots)
  return fewest && (!next || fewest.shots < next.shots) ? fewest.group.id : undefined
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

/** The most that the shots of a programme can score, `parts` on their faces: only the `best` where not all count. Undefined where a part does not say its shots or its face has no rings. */
export function mostOfProgramme(
  parts: readonly { faceId: string; shots?: number | undefined }[],
  faces: readonly ScoredFace[],
  inTenths: boolean,
  best?: number,
): number | undefined {
  let left = best ?? Number.POSITIVE_INFINITY
  const each = parts.map(({ faceId, shots }) => ({ shots, faceId, one: most(1, findFace(faceId, faces), inTenths) }))
  // the best shots may all lie on the face with the highest rings
  const all = each
    .toSorted((a, b) => (b.one ?? 0) - (a.one ?? 0))
    .map(({ shots, faceId }) => {
      const counted = shots === undefined ? undefined : Math.min(left, shots)
      left -= counted ?? 0
      return most(counted, findFace(faceId, faces), inTenths)
    })
  const sum = sumOfAll(all)
  return sum === undefined ? undefined : Math.round(sum * 10) / 10
}

/** What changes in `result` where only the `best` shots of a programme count: its score and maximum are theirs once it is complete. */
function withBest(
  { state, stages }: Pick<DisciplineResult, 'state' | 'stages'>,
  of: readonly Scored[],
  best: number | undefined,
  faces: readonly ScoredFace[],
): Partial<DisciplineResult> {
  if (best === undefined) return {}
  if (state !== 'complete') return { best }
  const score = bestOf(best, of)
  const parts = stages.map(({ faceId, programme }) => ({ faceId, shots: programme }))
  return { best, score, max: mostOfProgramme(parts, faces, score.countsTenths, best) }
}

/** The result of the scored groups `of` in the discipline of this id, or of those without one; `discipline`: only the part of it that they shot. */
function resultOf(
  of: readonly Scored[],
  r: ScoringRecords,
  disciplineId?: string,
  discipline = r.disciplines?.find((d) => d.id === disciplineId),
) {
  const { faces = [] } = r
  const stages = stagesOf(of, discipline, faces)
  // where only the best shots count, the sum of all has no such bound
  const allowed = (s: Stage) => (discipline?.best === undefined ? s.programme : undefined)
  const shotsOf = (s: Stage) => (disciplineId === undefined ? count(s.of) : allowed(s))
  const mostOf = (s: Stage, inTenths = discipline?.tenths === true) =>
    most(shotsOf(s), findFace(s.faceId, faces), inTenths)
  const results = stages.map((s): StageResult => {
    const [own, state] = [sumOf(s.of), stateOf(count(s.of), s.programme)]
    const max = state === 'tooMany' ? undefined : mostOf(s, own?.countsTenths)
    return {
      names: s.names,
      faceId: s.faceId,
      groups: s.of.map(({ group }) => group.id),
      score: own,
      shots: count(s.of),
      programme: s.programme,
      max,
      state,
      waiting: 0,
      estimated: s.of.some((g) => g.estimated),
      ...(state === 'incomplete' && { lacking: lackingOf(s.of) }),
    }
  })
  const state = stateOfAll(results.map((s) => s.state))
  const score = sumOf(of)
  const result = {
    disciplineId,
    score,
    shots: count(of),
    programme: disciplineId === undefined ? undefined : sumOfAll(stages.map((s) => s.programme)),
    max: state === 'tooMany' ? undefined : sumOfAll(stages.map((s) => mostOf(s, score?.countsTenths))),
    state,
    waiting: 0,
    estimated: of.some((g) => g.estimated),
    stages: results,
  }
  return { result: { ...result, ...withBest(result, of, discipline?.best, faces) }, stages, of }
}

type Built = ReturnType<typeof resultOf> & { stageOf?: string; choice?: number | undefined }

/** The discipline that a stage of `discipline` counts for as well. */
const partOf = (discipline: ScoredDiscipline | undefined) =>
  discipline?.targets.find((t) => t.alsoScoredAs !== undefined)?.alsoScoredAs

/**
 * The results of the disciplines in `by`. A stage that counts for a discipline of its own gives a result there too. Where
 * groups are set to that one as well, the shots of both together are the stage of both when they are just its programme;
 * else each keeps its own.
 */
function resultsOf(by: ReadonlyMap<string, readonly Scored[]>, r: ScoringRecords): Built[] {
  const shared = new Set<string>()
  const built = [...by].flatMap(([id, of]): Built[] => {
    const discipline = r.disciplines?.find((d) => d.id === id)
    const also = partOf(discipline)
    if (also === undefined)
      return programmesOf(of, discipline, r.faces ?? []).map(({ choice, its, programme }) => ({
        ...resultOf(its, r, id, programme),
        choice,
      }))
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
 * of what the programme allows, and whether its shots are complete; one for each choice of distance or class that was shot. Groups without a discipline, or on a face that theirs
 * is not shot on, are a result of their own. Needs the faces and the disciplines of `r`.
 */
export function sessionResults(file: ShotbookFile, session: Session, r: ScoringRecords): SessionResults {
  const scored = session.groups.flatMap((group): Scored[] => {
    const [score, stats] = [groupTotal(group, r), statsOf(group, r)]
    const shots = countedShots(stats)
    if (!score || shots === 0 || group.faceId === undefined) return []
    const distance = distanceFor(group, session)
    return [
      {
        ...score,
        group,
        faceId: group.faceId,
        distance,
        shots,
        estimated: Boolean(stats.estimated),
        each: eachOf(group, r),
      },
    ]
  })
  const by = Map.groupBy(scored, ({ group }) => (isOffFace(group, r) ? undefined : group.disciplineId))
  const named = new Map([...by].flatMap(([id, of]) => (id === undefined ? [] : [[id, of] as const])))
  const others = by.get(undefined)
  const built: Built[] = [...resultsOf(named, r), ...(others ? [resultOf(others, r)] : [])]
  const waiting = session.groups.filter((g) => awaitsScore(file, session, g, r))
  /** Those that may count for the discipline `id`, for one that has it as a stage or is a stage of it: without a discipline, for any. */
  const waitingFor = (id: string | undefined, stageOf: string | undefined) => {
    const ids = [id, stageOf, partOf(r.disciplines?.find((d) => d.id === id))]
    return waiting.filter((g) => g.disciplineId === undefined || ids.includes(g.disciplineId)).length
  }
  const results = built.map(({ result, of, stageOf, choice }) => {
    // a complete match stays so, whatever else the session has
    const n = result.state === 'complete' ? 0 : waitingFor(result.disciplineId, stageOf)
    return {
      ...result,
      waiting: n,
      // no one knows which of them the others are of
      stages: result.stages.map((s) => ({ ...s, waiting: n })),
      groups: of.map((s) => s.group),
      cartridgeOpen: of.some((s) => cartridgeOpen(file, session, s.group, r)),
      ...(stageOf !== undefined && { stageOf }),
      ...(choice !== undefined && { choice }),
    }
  })
  return {
    results,
    scored: scored.length,
    groups: session.groups.length,
    waiting: results.length === 0 || results.some((x) => x.waiting > 0) ? waiting.length : 0,
  }
}
