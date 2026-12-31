/** What the last session on the same target face says for one that lacks it. */
import { type FitCatalog, findById } from '@rangefoundry/range-catalog'
import {
  ammunitionOf,
  disciplineOf,
  disciplinesIn,
  firedIn,
  type Group,
  newestFirst,
  ownWeapons,
  partOf,
  type Session,
  type Setup,
  type SetupKey,
  type ShotbookFile,
  shotFaceId,
  suggestibleAmmunition,
  weaponOf,
  withSetup,
} from '@rangefoundry/session-model'
import { sameRings } from '@rangefoundry/session-stats'
import { against } from './open-values.ts'
import { againstHoles, overOf, type Signs } from './session-discipline.ts'
import { fitting, goingWith, isOtherCartridge } from './suggestions.ts'

/** Values of an earlier session to take over, and its day. */
export interface LastSetup {
  date: string
  values: Setup
}

/** The one value of `key` that those of `items` with any have. */
function common<K extends SetupKey>(items: readonly Setup[], key: K): Setup[K] | undefined {
  const [value, ...others] = new Set(items.flatMap((g) => g[key] ?? []))
  return others.length === 0 ? value : undefined
}

/** How many of the four things a setup says are there: the cartridge and the ammunition are one. */
const countOf = ({ distance, cartridgeId, ammunitionId, weaponId, disciplineId }: Setup): number =>
  [distance, cartridgeId ?? ammunitionId, weaponId, disciplineId].filter((v) => v !== undefined).length

const gunKeys = ['cartridgeId', 'weaponId', 'ammunitionId'] as const satisfies readonly SetupKey[]

/** Whether the cartridge, the weapon and the ammunition of `said` go together: the cartridge is that of the ammunition, and the weapon fires it too, or did on one target of `its`, as with a conversion kit. */
function isOneGun(file: ShotbookFile, said: Setup, its: readonly Setup[]): boolean {
  const shotIn = (x: Setup) => x.cartridgeId ?? ammunitionOf(file, x)?.cartridgeId
  const [shot, load, fired] = [shotIn(said), ammunitionOf(file, said)?.cartridgeId, weaponOf(file, said)?.cartridgeId]
  if (shot === undefined) return true
  if (load !== undefined && load !== shot) return false
  return fired === undefined || fired === shot || its.some((g) => g.weaponId === said.weaponId && shotIn(g) === shot)
}

/** What `session` was shot with on the faces that `isOn` names, without what is offered no longer; the lot is of that day. */
function saidIn(file: ShotbookFile, session: Session, its: readonly Group[], catalog: FitCatalog): Setup {
  const disciplineId = disciplineOf(session)
  const [weaponId, ammunitionId] = [common(its, 'weaponId'), common(its, 'ammunitionId')]
  const isOffered = catalog.disciplines.some((d) => d.id === disciplineId && !d.hidden)
  const gun = withSetup(
    {},
    {
      cartridgeId: common(its, 'cartridgeId'),
      weaponId: ownWeapons(file).some((w) => w.id === weaponId) ? weaponId : undefined,
      ammunitionId: suggestibleAmmunition(file).some((a) => a.id === ammunitionId) ? ammunitionId : undefined,
    },
  )
  return withSetup(
    {},
    {
      distance: common(its, 'distance'),
      ...(isOneGun(file, gun, its) && gun),
      disciplineId: isOffered ? disciplineId : undefined,
    },
  )
}

/** What an offer is judged by. */
interface Known {
  file: ShotbookFile
  catalog: FitCatalog
  bullets?: Signs['bullets']
}

/** Whether the gun of `said` can have shot all of `session`: no target names another cartridge or a discipline that allows only others, and the holes on no photo speak against its own. */
function goesWithAll(said: Setup, { groups, disciplineId }: Session, { file, catalog, bullets }: Known): boolean {
  const cartridgeId = said.cartridgeId ?? ammunitionOf(file, said)?.cartridgeId ?? weaponOf(file, said)?.cartridgeId
  if (cartridgeId === undefined) return true
  return groups.every((g) => {
    if (isOtherCartridge({ disciplineId: g.disciplineId ?? disciplineId ?? '', cartridgeId }, catalog)) return false
    const own = g.cartridgeId ?? firedIn(file, g)?.cartridgeId
    if (own !== undefined) return own === cartridgeId
    return !against(bullets?.get(g.id) ?? g.holeFromPhoto, cartridgeId, catalog)
  })
}

/** The part of `said` that `session` lacks and nothing in it speaks against, but for the discipline. */
function lackedIn(session: Session, said: Setup, known: Known): Setup {
  const { groups } = session
  // a value the user has set for another target, or for the next one, says that it was not as last time
  const isOpen = (key: SetupKey) =>
    groups.some((g) => g[key] === undefined) &&
    [session, ...groups].every((x: Setup) => (x[key] ?? said[key]) === said[key])
  const isGun = goesWithAll(said, session, known)
  const { distance } = said
  const isAt = groups.every(
    (g) => fitting({ ...(distance && { distance }) }, g, known.catalog, { sessions: [] }).distance === distance,
  )
  return withSetup(
    {},
    partOf(said, [
      ...(isGun ? gunKeys.filter(isOpen) : []),
      ...(isAt && isOpen('distance') ? ['distance' as const] : []),
    ]),
  )
}

/** Whether `session` can have been shot for the discipline `id` with `values`: it has none, and neither its targets nor the photos speak against this one. */
export function canBe(id: string, session: Session, values: Setup, { file, catalog, bullets }: Known): boolean {
  const discipline = findById(catalog.disciplines, id)
  if (!discipline || disciplinesIn(session).length > 0 || session.disciplineId !== undefined) return false
  const then = session.groups.map((g) => {
    const faceId = shotFaceId(g)
    const set = { ...values, ...g, ...(faceId !== undefined && { faceId }) }
    // its weapon or ammunition says the cartridge too
    const cartridgeId = set.cartridgeId ?? firedIn(file, set)?.cartridgeId
    return { ...set, ...(cartridgeId !== undefined && { cartridgeId }) }
  })
  return (
    goingWith(then, catalog)(discipline).length === then.length &&
    !overOf(discipline, then, catalog) &&
    !againstHoles(session.groups, catalog, bullets).has(id)
  )
}

/** What to take over for all targets of `session` from the last session before it on the same faces, or on ones with the same rings, that says at least two of the distance, the cartridge or ammunition, the weapon and the discipline. Nothing where fewer than two of them are left to take. */
export function lastSetup(
  file: ShotbookFile,
  session: Session,
  catalog: FitCatalog,
  bullets?: Signs['bullets'],
): LastSetup | undefined {
  const faceOf = (g: Group) => findById(catalog.faces, shotFaceId(g) ?? '')
  const shot = [...new Set(session.groups.flatMap((g) => (g.shots.length > 0 ? (faceOf(g) ?? []) : [])))]
  if (shot.length === 0) return undefined
  const isOn = (face: (typeof shot)[number]) => (g: Group) => {
    const its = faceOf(g)
    return its !== undefined && (its.id === face.id || (its.rings.length > 0 && sameRings(its, face)))
  }
  const sessions = newestFirst(file)
  for (const before of sessions.slice(sessions.findIndex((s) => s.id === session.id) + 1)) {
    if (!shot.every((face) => before.groups.some(isOn(face)))) continue
    const its = before.groups.filter((g) => shot.some((face) => isOn(face)(g)))
    const said = saidIn(file, before, its, catalog)
    if (countOf(said) < 2) continue
    const known = { file, catalog, bullets }
    const lacked = lackedIn(session, said, known)
    const { disciplineId } = said
    const isFor = disciplineId !== undefined && canBe(disciplineId, session, lacked, known)
    const values = { ...lacked, ...(isFor && { disciplineId }) }
    return countOf(values) < 2 ? undefined : { date: before.date, values }
  }
  return undefined
}
