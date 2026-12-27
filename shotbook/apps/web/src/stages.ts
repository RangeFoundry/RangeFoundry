/** The distances of a discipline that is shot at several, and which of them a target has. */
import { formatQuantity } from '@rangefoundry/locale-format'
import { type FitCatalog, findById } from '@rangefoundry/range-catalog'
import { type Display, shown, useText } from '@rangefoundry/range-ui'
import { disciplineOf, distanceOf, type Group, type Session, type Setup, withSetup } from '@rangefoundry/session-model'
import { nextDistance, stageDistances } from '@rangefoundry/session-stats'
import { addEnglish, enDistance, type Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'

addEnglish(enDistance)

/** The distances of a discipline, m. */
interface Stages {
  /** That of the next stage first; for a group only those on its face. */
  distances: number[]
  /** That of the next stage of the programme, until all are shot. */
  next: number | undefined
}

/** The distances of the discipline of `group`, or without one of `session`; undefined where it has only one. */
function stagesFor(
  session: Session,
  group: Group | undefined,
  { disciplines, faces }: Pick<FitCatalog, 'disciplines' | 'faces'>,
): Stages | undefined {
  const discipline = findById(disciplines, (group ? group.disciplineId : disciplineOf(session)) ?? '')
  const all = discipline ? stageDistances(discipline, faces) : []
  if (!discipline || all.length < 2) return undefined
  const onFace = stageDistances(discipline, faces, group?.faceId)
  const next = group && nextDistance(session, group, discipline, faces)
  const distances = onFace.length > 0 ? onFace : all
  return { distances: next === undefined ? distances : [...new Set([next, ...distances])], next }
}

/** `suggested` for `group` with the distance of its next stage in place of another, where its discipline has several; none once the user has said that the target has several. */
export function withNextStage(
  suggested: Setup,
  session: Session,
  group: Group,
  catalog: Pick<FitCatalog, 'disciplines' | 'faces'>,
): { suggested: Setup; isStage: boolean } {
  const isSaid = group.distance !== undefined || group.leftOpen?.includes('distance')
  const stages = isSaid ? undefined : stagesFor(session, group, catalog)
  if (!stages) return { suggested, isStage: false }
  const distance = stages.next === undefined ? undefined : si<'length'>(stages.next)
  return { suggested: withSetup(suggested, { distance }), isStage: true }
}

/** Gives {@link stagesFor}; nothing until the catalogue is loaded. */
export function useStages(): (session: Session, group?: Group) => Stages | undefined {
  const [disciplines, faces] = [useDisciplines(), useTargetFaces()]
  return (session, group) => (disciplines && faces ? stagesFor(session, group, { disciplines, faces }) : undefined)
}

/** The nearest and the farthest of `distances` in one text. */
function rangeText(distances: readonly number[], d: Display, t: Translate): string {
  const [from, to] = [Math.min(...distances), Math.max(...distances)]
  return t('setup.fromTo', { from: formatQuantity('range', d.units, from, d.language), to: shown('range', d, to) })
}

/** Gives the distance of a session in words: from the nearest to the farthest where its discipline has several. */
export function useSessionDistance(): (session: Session) => string | undefined {
  const t = useText()
  const { display } = useSettings()
  const stagesOf = useStages()
  return (session) => {
    const [stages, distance] = [stagesOf(session), distanceOf(session)]
    if (stages) return rangeText(stages.distances, display, t)
    return distance && shown('range', display, distance)
  }
}

/** Gives the words for a group whose distance was left open in a discipline with several: shot at more than one, or none given. Undefined for others. */
export function useNoSingleText(): (session: Session, group: Group) => string | undefined {
  const t = useText()
  const stagesOf = useStages()
  return (session, group) => {
    const isOpen = group.distance === undefined && group.leftOpen?.includes('distance')
    return isOpen && stagesOf(session, group) ? t('setup.noSingle') : undefined
  }
}

/** Whether the distance of `group` is said with that of `session`; not where its discipline has several. */
export function useFollows(): (session: Session, group: Group) => boolean {
  const stagesOf = useStages()
  return (session, group) => group.distance === distanceOf(session) && !stagesOf(session, group)
}

/** Gives the distance of a group in words: as the session, its own, or no single one; undefined where nothing is to be said besides the distance. */
export function useDistanceText(): (session: Session, group: Group) => string | undefined {
  const t = useText()
  const { display } = useSettings()
  const [stagesOf, noSingle, follows] = [useStages(), useNoSingleText(), useFollows()]
  return (session, group) => {
    const { distance } = group
    const isAlone = session.groups.every((g) => g.id === group.id)
    if (distance === undefined || isAlone || stagesOf(session, group)) return noSingle(session, group)
    const key = follows(session, group) ? 'setup.asSession' : 'setup.onlyHere'
    return t(key, { distance: shown('range', display, distance) })
  }
}
