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

/** The stages of `discipline` with the shots of each. Those on one face are one, unless the programme is complete and the groups fit them in their order. */
function stagesOf(of: readonly Scored[], discipline: ScoredDiscipline | undefined, faces: readonly ScoredFace[]) {
  const { targets = [] } = discipline ?? {}
  const on = Map.groupBy(of, (s) => (discipline && faceOn(s.faceId, discipline, faces)) ?? s.faceId)
  const byFace = [...new Set([...targets.map((t) => t.faceId), ...on.keys()])].map((faceId) => {
    const its = targets.filter((t) => t.faceId === faceId)
    const names = its.flatMap((t) => t.stage ?? [])
    const programme = its.length === 0 ? undefined : sumOfAll(its.map((t) => t.shots))
    const alsoScoredAs = its.length === 1 ? its[0]?.alsoScoredAs : undefined
    return { names, faceId, programme, alsoScoredAs, of: on.get(faceId) ?? [], its }
  })
  const isComplete = byFace.every((s) => s.programme === count(s.of))
  return byFace.flatMap(({ its, ...stage }): Stage[] => {
    const isNamed = its.length > 1 && its.every((t) => t.stage !== undefined)
    const parts =
      isComplete && isNamed
        ? inOrder(
            stage.of,
            its.map((t) => t.shots),
          )
        : undefined
    if (!parts) return [stage]
    return its.map((t, i) => ({
      names: t.stage === undefined ? [] : [t.stage],
      faceId: t.faceId,
      programme: t.shots,
      alsoScoredAs: t.alsoScoredAs,
      of: parts[i] ?? [],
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
