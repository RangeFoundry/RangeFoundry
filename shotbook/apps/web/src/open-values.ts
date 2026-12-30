/** What is still open on the targets of a session: what one button can set on all of them, what nothing says, and the targets it is not for. */
import { type FitCatalog, findById } from '@rangefoundry/range-catalog'
import {
  type Group,
  partOf,
  type Session,
  type Setup,
  type SetupKey,
  type ShotbookFile,
  setupKeys,
  withAsked,
  withGroupSetup,
  withNextSetup,
} from '@rangefoundry/session-model'
import {
  awaitsScore,
  canScore,
  cartridgeOpen,
  countedShots,
  isOffFace,
  scoreOf,
  stageDistances,
  statsOf,
} from '@rangefoundry/session-stats'
import { isAnother } from '@rangefoundry/target-recognition'
import { type Suggested, suggestionsIn } from './suggestions.ts'

/** Targets with the same values to confirm, each value from the same source. */
export interface OpenRow extends Suggested {
  groups: Group[]
}

/** Why a target is not among those to confirm: its holes speak for another bullet than `cartridgeId` has, its face is not one of the discipline, or the user has cleared the face its shots were measured by. */
export type Reason = { cartridgeId: string; bullet: number; stated: number } | 'offFace' | 'cleared'

export interface OpenValues {
  rows: OpenRow[]
  /** What the score needs and nothing says, with the targets it is missing on. */
  missing: { key: 'cartridgeId' | 'faceId' | 'distance'; groups: Group[] }[]
  leftOut: { group: Group; why: Reason }[]
  /** The targets without a cartridge where nothing else is open and all have a score: the score itself says that it rests on an assumption. */
  assumed: Group[]
}

/** The weapon and the ammunition say nothing of the score, and have their own place. */
const keys = setupKeys.filter((key) => key !== 'weaponId' && key !== 'ammunitionId')

/** What may be confirmed: nothing of an earlier session, which says nothing of this one. */
function ofThisSession({ suggested, from }: Suggested, without: readonly SetupKey[] = []): Suggested {
  const own = keys.filter((key) => suggested[key] !== undefined && from[key] !== 'earlier' && !without.includes(key))
  return {
    suggested: Object.fromEntries(own.map((key) => [key, suggested[key]])),
    from: Object.fromEntries(own.map((key) => [key, from[key]])),
  }
}

/** `session` with `values` set on those of its groups that `ids` names, but never in place of a value one has. */
export function withOpenSet(session: Session, ids: ReadonlySet<string>, values: Setup): Session {
  const set = (g: Group) => {
    const open = setupKeys.filter((key) => g[key] === undefined && values[key] !== undefined)
    if (open.length === 0) return g
    const next = withGroupSetup(g, partOf(values, open))
    // a photo saved without a discipline has left the face open: with one it is asked for, as where one is picked
    return open.includes('disciplineId') && g.suggestedFaceId === undefined ? withAsked(next) : next
  }
  return withNextSetup(session, { ...session, groups: session.groups.map((g) => (ids.has(g.id) ? set(g) : g)) })
}

/** `session` with all that `rows` say. */
export const withRowsSet = (session: Session, rows: readonly OpenRow[]): Session =>
  rows.reduce((s, { groups, suggested }) => withOpenSet(s, new Set(groups.map((g) => g.id)), suggested), session)

/** Whether holes of a `bullet`, m, contradict a cartridge. */
export function against(bullet: number | undefined, cartridgeId: string | undefined, { cartridges }: FitCatalog) {
  const mm = findById(cartridges, cartridgeId ?? '')?.bulletDiameter?.value
  const stated = (mm ?? 0) / 1000
  return bullet !== undefined && cartridgeId !== undefined && mm !== undefined && isAnother(bullet, stated)
    ? { cartridgeId, bullet, stated }
    : undefined
}

/** What the open targets of `session` lack; `bullets`: what the holes on their photos clearly speak for, m, by the id of the group; nothing of the values `without`, which are offered elsewhere. */
export function openValues(
  file: ShotbookFile,
  session: Session,
  catalog: FitCatalog,
  { bullets, without = [] }: { bullets: ReadonlyMap<string, number>; without?: readonly SetupKey[] },
): OpenValues {
  const lists = { disciplines: catalog.disciplines, catalog }
  const said = (g: Group) => suggestionsIn(file, session, g, lists)
  const shot = session.groups.filter((g) => countedShots(statsOf(g, catalog)) > 0)
  const all = shot.map((group) => {
    const own = said(group)
    const discipline = findById(catalog.disciplines, group.disciplineId ?? own.suggested.disciplineId ?? '')
    // which stage it was, each says as if the others were the ones before: together they cannot
    const isStage =
      discipline !== undefined &&
      stageDistances(discipline, catalog.faces).length > 1 &&
      shot.filter((g) => g.distance === undefined).length > 1
    return { group, ...ofThisSession(own, isStage ? ['distance', ...without] : without) }
  })
  const whyNot = ({ group: g, suggested }: (typeof all)[number]): Reason | undefined => {
    // also where the photo has left it open, as its holes speak against it
    const cartridgeId = g.cartridgeId ?? ofThisSession(said(withAsked(g, 'cartridgeId'))).suggested.cartridgeId
    const other = g.cartridgeId === undefined ? against(bullets.get(g.id), cartridgeId, catalog) : undefined
    if (other) return other
    const disciplineId = g.disciplineId ?? suggested.disciplineId ?? session.disciplineId
    // one with a face of its own and nothing to confirm needs no word here
    const faceId = Object.keys(suggested).length > 0 ? (g.faceId ?? suggested.faceId) : undefined
    if (faceId !== undefined && isOffFace({ faceId, ...(disciplineId !== undefined && { disciplineId }) }, catalog))
      return 'offFace'
    const isCleared = g.faceId === undefined && g.suggestedFaceId !== undefined && suggested.faceId === undefined
    // also by the discipline it would get here
    return isCleared && canScore({ ...suggested, ...g }, catalog) ? 'cleared' : undefined
  }
  const judged = all.map((one) => ({ ...one, why: whyNot(one) }))
  const kept = judged.filter(({ why }) => why === undefined)
  const rows = [
    ...Map.groupBy(
      kept.filter(({ suggested }) => Object.keys(suggested).length > 0),
      ({ suggested, from }) => JSON.stringify([suggested, from]),
    ).values(),
  ].flatMap((its): OpenRow[] => {
    const [first] = its
    return first ? [{ suggested: first.suggested, from: first.from, groups: its.map(({ group }) => group) }] : []
  })
  const then = withRowsSet(session, rows)
  const lacks = ({ id }: Group) => {
    const g = then.groups.find((x) => x.id === id)
    if (!g) return null
    if (!awaitsScore(file, then, g, catalog))
      return g.cartridgeId === undefined && cartridgeOpen(file, then, g, catalog) ? 'cartridgeId' : null
    // one of a target just set is offered in the next turn
    if (g.faceId === undefined)
      return ofThisSession(suggestionsIn(file, then, g, lists)).suggested.faceId === undefined ? 'faceId' : null
    const score = scoreOf(g, catalog)
    return score && 'issue' in score && score.issue.code === 'hole-size' ? 'cartridgeId' : 'distance'
  }
  const lacking = Map.groupBy(
    kept.map(({ group }) => group),
    lacks,
  )
  const missing = (['faceId', 'cartridgeId', 'distance'] as const).flatMap((key) => {
    const groups = lacking.get(key)
    return groups && !without.includes(key) ? [{ key, groups }] : []
  })
  const leftOut = judged.flatMap(({ group, why }) => (why === undefined ? [] : [{ group, why }]))
  const [only, ...more] = missing
  const isAssumed =
    rows.length + leftOut.length + more.length === 0 &&
    only?.key === 'cartridgeId' &&
    only.groups.every((g) => !awaitsScore(file, session, g, catalog))
  return { rows, missing: isAssumed ? [] : missing, leftOut, assumed: isAssumed ? only.groups : [] }
}
