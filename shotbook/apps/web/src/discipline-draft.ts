/** A discipline of the user's own as it is typed: what it starts from, what is wrong in it, and what is saved. */
import { type Discipline, findById, type TargetFace } from '@rangefoundry/range-catalog'
import { type Display, shown } from '@rangefoundry/range-ui'
import { maxStageDistance, maxStageShots, type OwnDiscipline, type OwnStage } from '@rangefoundry/session-model'
import { faceOn, stageDistances } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type Si, si } from '@rangefoundry/units'

export interface StageDraft {
  key: number
  name: string
  faceId?: string | undefined
  distance?: Si<'length'> | undefined
  shots: string
  /** It goes with the face: another face has events of its own. */
  eventId?: string | undefined
}

export interface DisciplineDraft {
  name: string
  stages: StageDraft[]
  tenths: boolean
  best: string
  /** The other discipline that the stage `alsoKey` counts for. */
  alsoId?: string | undefined
  alsoKey: number
}

/** What the stage at `i` is called without a name: by its distance where each has another, else by its place. */
export function unnamed(stages: readonly StageDraft[], i: number, { display, t }: Pick<From, 'display' | 't'>): string {
  const distances = stages.map(({ distance: d }) => (d === undefined ? undefined : shown('range', display, d)))
  const isOwn = new Set(distances).size === stages.length
  return (isOwn && distances[i]) || t('discipline.stageN', { n: i + 1 })
}

/** `discipline` to start from, or an empty one. Of one with a choice of distance or class it takes the first. */
export function draftOf(
  discipline: Discipline | undefined,
  { faces, ...from }: Pick<From, 'faces' | 'display' | 't'>,
): DisciplineDraft {
  if (!discipline) return { name: '', stages: [{ key: 0, name: '', shots: '' }], tenths: false, best: '', alsoKey: 0 }
  const { id, name, tenths = false, best } = discipline
  const targets = discipline.targets.filter((t) => t.choice === discipline.targets[0]?.choice)
  const also = targets.findIndex((t) => t.alsoScoredAs !== undefined)
  const stages = targets.map((target, key) => {
    const [distance] = stageDistances({ id, targets: [target] }, faces)
    return {
      key,
      name: target.stage ?? '',
      faceId: target.faceId,
      distance: distance === undefined ? undefined : si<'length'>(distance),
      shots: String(target.shots ?? ''),
      eventId: target.eventId,
    }
  })
  return {
    name,
    // a name that nobody typed follows the next change of the distance or the order
    stages: stages.map((s, i) => (s.name === unnamed(stages, i, from) ? { ...s, name: '' } : s)),
    tenths,
    best: String(best ?? ''),
    alsoId: targets[also]?.alsoScoredAs,
    alsoKey: Math.max(also, 0),
  }
}

/** A whole number from 1 to `max`. */
function countOf(text: string, max: number): number | undefined {
  const n = /^\s*\d+\s*$/.test(text) ? Number(text) : 0
  return n >= 1 && n <= max ? n : undefined
}

export const shotsIn = ({ shots }: StageDraft): number | undefined => countOf(shots, maxStageShots)

/** All shots of the stages; undefined while one does not say its own. */
export const allShots = (stages: readonly StageDraft[]): number | undefined =>
  stages.reduce<number | undefined>((sum, s) => {
    const n = shotsIn(s)
    return sum === undefined || n === undefined ? undefined : sum + n
  }, 0)

export const bestIn = ({ best, stages }: DisciplineDraft): number | undefined =>
  countOf(best, (allShots(stages) ?? Number.POSITIVE_INFINITY) - 1)

/** Two distances that are one: 25 yd are not 25 m. */
const sameDistance = (a: number, b: number) => Math.abs(a - b) < 0.05

interface From {
  disciplines: readonly Discipline[]
  faces: readonly TargetFace[]
  display: Display
  t: Translate
}

/** Why `stage` cannot count as `other` too: it has to be the same match. */
function alsoError(stage: StageDraft, other: Discipline, { faces, display, t }: From): string | undefined {
  const { name, targets } = other
  const [target, second] = targets
  if (!target || second || target.shots === undefined) return t('discipline.also.parts', { name })
  if (stage.faceId !== undefined && faceOn(stage.faceId, other, faces) === undefined)
    return t('discipline.also.face', { name })
  const [distance] = stageDistances(other, faces)
  if (distance !== undefined && stage.distance !== undefined && !sameDistance(distance, stage.distance))
    return t('discipline.also.distance', { name, distance: shown('range', display, distance) })
  const shots = shotsIn(stage)
  return shots !== undefined && shots !== target.shots
    ? t('discipline.also.shots', { name, n: target.shots })
    : undefined
}

/** Whether every face of the stages can be scored in tenths. */
export const canCountTenths = (stages: readonly StageDraft[], faces: readonly TargetFace[]): boolean =>
  stages.every(({ faceId }) => faceId !== undefined && findById(faces, faceId)?.decimal === true)

/** What is wrong, by field; `also` whether or not the user is done. */
export function errorsOf(draft: DisciplineDraft, from: From): Readonly<Record<string, string | undefined>> {
  const { name, stages, best, alsoId, alsoKey } = draft
  const { t } = from
  const all = allShots(stages)
  const other = alsoId === undefined ? undefined : findById(from.disciplines, alsoId)
  const stage = stages.find((s) => s.key === alsoKey)
  const isWrongBest = best.trim() !== '' && bestIn(draft) === undefined
  return {
    name: name.trim() ? undefined : t('field.missing'),
    ...Object.fromEntries(
      stages.flatMap((s) => [
        [`face${s.key}`, s.faceId === undefined ? t('field.missing') : undefined],
        [`distance${s.key}`, distanceError(s, from)],
        [`shots${s.key}`, shotsIn(s) === undefined ? shotsError(s, t) : undefined],
      ]),
    ),
    best: isWrongBest ? t('field.range', { min: 1, max: Math.max((all ?? maxStageShots) - 1, 1) }) : undefined,
    also: other && stage && alsoError(stage, other, from),
  }
}

const shotsError = ({ shots }: StageDraft, t: Translate) =>
  shots.trim() ? t('field.range', { min: 1, max: maxStageShots }) : t('field.missing')

function distanceError({ distance }: StageDraft, { display, t }: From): string | undefined {
  if (distance === undefined) return t('field.missing')
  return distance > maxStageDistance ? t('field.atMost', { max: shown('range', display, maxStageDistance) }) : undefined
}

/** `draft`, in which nothing is wrong, as it is stored. */
export function disciplineFrom(draft: DisciplineDraft, id: string, from: From): OwnDiscipline {
  const { disciplines, faces } = from
  const { stages, alsoId, alsoKey } = draft
  const [counted] = findById(disciplines, alsoId ?? '')?.targets ?? []
  const best = bestIn(draft)
  return {
    id,
    name: draft.name.trim(),
    stages: stages.flatMap(({ key, name, faceId, distance, ...stage }, i): OwnStage[] => {
      const shots = shotsIn({ key, name, ...stage })
      if (faceId === undefined || distance === undefined || shots === undefined) return []
      const counts = key === alsoKey && alsoId !== undefined
      // the rules on how a hole counts are those of the match it is as well
      const eventId = stage.eventId ?? (counts && counted?.faceId === faceId ? counted.eventId : undefined)
      return [
        {
          // a result tells its stages apart by their names
          ...(stages.length > 1 && { name: name.trim() || unnamed(stages, i, from) }),
          faceId,
          distance,
          shots,
          ...(eventId !== undefined && { eventId }),
          ...(counts && { alsoScoredAs: alsoId }),
        },
      ]
    }),
    ...(draft.tenths && canCountTenths(stages, faces) && { tenths: true as const }),
    ...(best !== undefined && { best }),
  }
}
