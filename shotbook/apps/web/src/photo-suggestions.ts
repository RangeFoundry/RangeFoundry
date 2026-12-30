/** What a photo suggests for its group, and what it leaves open once its shots are saved: what the photo shows, and the cartridge, the weapon, the ammunition and the distance the session says for its next target; no other value of the session or of an earlier one, as that says nothing about this target. */
import { type FitCatalog, findById } from '@rangefoundry/range-catalog'
import {
  facesFor,
  firedIn,
  type Group,
  isFromBefore,
  lotFor,
  type OwnAmmunition,
  offered,
  ownWeapons,
  partOf,
  plainText,
  type Session,
  type Setup,
  type SetupKey,
  type ShotbookFile,
  type SuggestedDiscipline,
  setupKeys,
  shotFaceId,
  suggestibleAmmunition,
  suggestionsFor,
  withGroupSetup,
  withPhotoFace,
  withSetup,
} from '@rangefoundry/session-model'
import { isOffFace } from '@rangefoundry/session-stats'
import { isAnother } from '@rangefoundry/target-recognition'
import { si } from '@rangefoundry/units'
import { useBook } from './book.tsx'
import { useFitCatalog, useSuggestsFor } from './catalog.ts'
import { against, type Reason } from './open-values.ts'
import { withNextStage } from './stages.ts'
import {
  distanceOfOnly,
  fitting,
  forTest,
  goingWith,
  onlyOf,
  type Sources,
  type Suggested,
  targetsOf,
} from './suggestions.ts'

/** What a search of the photo gave. */
export interface Seen {
  /** The face on the photo. */
  faceId?: string | undefined
  /** Faces it may be as well. */
  others?: readonly string[] | undefined
  /** The bullet its holes clearly speak for, m, on a scale that is no guess. */
  bullet?: number | undefined
}

/** The user's own that a group is shot with. */
type Own = Pick<ShotbookFile, 'weapons' | 'ammunition'>

/** The catalogue, with the user's own weapons and ammunition. */
type Known = FitCatalog &
  Own & {
    /** Says whether a discipline of a federation may be suggested to the user. */
    isNear?: (federation: string) => boolean
  }

/** The cartridge the session says for `group`, that of its ammunition or its weapon first. */
export const saidCartridge = (session: Session, group: Group, file: Own) =>
  firedIn(file, group)?.cartridgeId ?? session.cartridgeId

/** Whether ammunition may be that of a group with a cartridge: undefined for one that is not known, null for one the photo contradicts. */
const goesWith = ({ cartridgeId }: OwnAmmunition, fired: string | null | undefined): boolean =>
  cartridgeId === undefined || fired === undefined || cartridgeId === fired

const withItsLot = (ammunitionId: string, lot: string | undefined): Setup => ({
  ammunitionId,
  ...(lot !== undefined && { lot }),
})

/** The part of `setup` that `group` has no value of its own for. */
const unsetIn = (group: Group, setup: Setup): Setup =>
  withSetup(
    {},
    partOf(
      setup,
      setupKeys.filter((key) => group[key] === undefined),
    ),
  )

/** What the session says, but for a cartridge whose bullet makes other holes. */
function ofSession(session: Session, group: Group, seen: Seen, catalog: Known): Setup {
  const { distance, weaponId, ammunitionId } = session
  const cartridgeId = saidCartridge(session, group, catalog)
  const bullet = findById(catalog.cartridges, cartridgeId ?? '')?.bulletDiameter?.value
  const own = suggestibleAmmunition(catalog).find((a) => a.id === ammunitionId)
  const isOther = seen.bullet !== undefined && bullet !== undefined && isAnother(seen.bullet, bullet / 1000)
  return {
    ...(cartridgeId !== undefined && !isOther && { cartridgeId }),
    ...(distance !== undefined && { distance }),
    ...(weaponId !== undefined && ownWeapons(catalog).some((w) => w.id === weaponId) && { weaponId }),
    ...(own &&
      goesWith(own, isOther ? null : (group.cartridgeId ?? cartridgeId)) &&
      withItsLot(own.id, lotFor(session, group))),
  }
}

/** The distance when the face `faceId` is shot at one only, and the discipline when one alone that `isNear` is shot on it with what `set` says, and goes with the `others` of the session. */
function ofFace(faceId: string, set: Setup, all: Known, others: readonly Group[]): Setup {
  const catalog = { ...all, disciplines: all.disciplines.filter((d) => !d.hidden) }
  const itsOthers = goingWith(others, all)
  const { isNear = () => true } = all
  const distance = onlyOf('distance', { faceId }, catalog)
  const at = set.distance === undefined ? {} : { distance: set.distance }
  const ofAll = catalog.disciplines.filter((d) => isNear(d.federation) && itsOthers(d).length === others.length)
  const disciplineId = onlyOf('disciplineId', { faceId, ...at }, { ...catalog, disciplines: ofAll })
  return {
    ...(distance !== undefined && { distance: si<'length'>(Number(distance)) }),
    ...(disciplineId !== undefined && { disciplineId }),
  }
}

/** What to suggest for `group` of `session` with its photo open: the cartridge, the weapon, the ammunition and the distance the session says and the photo does not contradict, the cartridge of ammunition or a weapon set on the group first, then the face it shows and what goes with that face alone, all of it fitting together; where it shows none, the only face of the discipline set on the group; nothing before the photo is searched. The cartridge is else the user's to say: many make the same hole. */
export function photoSuggestions(group: Group, session: Session, seen: Seen | undefined, catalog: Known): Setup {
  const withSeen = withPhotoFace(group, seen?.faceId)
  // one the user has cleared is offered again only because the photo shows it
  const kept = shotFaceId(withSeen)
  const [first, ...more] = seen && group.disciplineId !== undefined ? facesFor(session, group, catalog.disciplines) : []
  const faceId = kept ?? (more.length === 0 ? first : undefined)
  const face: Setup = faceId === undefined ? {} : { faceId }
  const isFired = firedIn(catalog, group) !== undefined
  const chosen = (['cartridgeId', 'distance'] as const).filter(
    (key) => (key === 'cartridgeId' && isFired) || !isFromBefore(session, key),
  )
  const known = { faceId, others: seen?.others, sessions: [session], chosen }
  const fit = (all: Setup) => {
    return fitting(offered(unsetIn(group, all), withSeen), group, catalog, known)
  }
  const own = seen ? fit({ ...ofSession(session, group, seen, catalog), ...face }) : {}
  // the group may keep another face than the photo shows
  const shown = seen && faceId !== undefined && faceId === seen.faceId
  const all = fit({
    ...(shown && ofFace(faceId, { ...own, ...group }, catalog, targetsOf(session, group))),
    ...own,
    ...face,
  })
  if (!seen) return all
  const { suggested, isStage } = withNextStage(all, session, { ...group, ...face }, catalog)
  return isStage ? suggested : withOnlyDistance(suggested, group, catalog)
}

/** `suggested` with the only distance of the discipline set on `group`, where neither says one. */
function withOnlyDistance(suggested: Setup, group: Group, catalog: FitCatalog): Setup {
  const isSaid = (suggested.distance ?? group.distance) !== undefined || group.leftOpen?.includes('distance')
  const distance = isSaid ? undefined : ofDiscipline(group, catalog)
  return distance === undefined ? suggested : { ...suggested, distance }
}

/** The only distance of the discipline set on `group`. */
const ofDiscipline = ({ disciplineId = '' }: Group, { disciplines, faces }: FitCatalog) =>
  distanceOfOnly(findById(disciplines, disciplineId), faces)

/** Where each of the `suggested` values of {@link photoSuggestions} comes from. */
export function photoSources(suggested: Setup, group: Group, session: Session, seen: Seen | undefined): Sources {
  const of = (key: 'cartridgeId' | 'distance' | 'weaponId' | 'ammunitionId') => {
    if (suggested[key] !== session[key]) return 'face'
    return isFromBefore(session, key, group) ? 'before' : 'session'
  }
  const isShown = [seen?.faceId, group.suggestedFaceId].includes(suggested.faceId)
  return {
    cartridgeId: of('cartridgeId'),
    faceId: isShown ? 'photo' : 'discipline',
    distance: of('distance'),
    disciplineId: 'face',
    weaponId: of('weaponId'),
    ammunitionId: of('ammunitionId'),
  }
}

const nothing: FitCatalog = { cartridges: [], faces: [], disciplines: [], rules: [] }

/** {@link photoSuggestions} with the catalogue as far as it is loaded: while a list is missing only the face is suggested. */
export function usePhotoSuggestions(group: Group, session: Session, seen: Seen | undefined): Suggested {
  const catalog = useFitCatalog()
  const { weapons = [], ammunition = [] } = useBook().file
  const { id, date } = session
  const said = catalog ? session : { id, date, groups: [] }
  const isNear = useSuggestsFor()
  const suggested = photoSuggestions(group, said, seen, { ...(catalog ?? nothing), weapons, ammunition, isNear })
  const fired = firedIn({ weapons, ammunition }, group)
  const from: Sources = {
    ...photoSources(suggested, group, session, seen),
    ...(fired && fired.cartridgeId === suggested.cartridgeId && { cartridgeId: fired.from }),
  }
  const { isStage } = withNextStage({}, session, group, catalog ?? nothing)
  const isOnly =
    suggested.distance !== session.distance && suggested.distance === ofDiscipline(group, catalog ?? nothing)
  return forTest(session, { suggested, from: isStage || isOnly ? { ...from, distance: 'discipline' } : from })
}

/** The last target before `group` in `session` whose face the user has confirmed. */
export const targetBefore = ({ groups }: Session, { id }: Group): Group | undefined => {
  const at = groups.findIndex((g) => g.id === id)
  return groups.slice(0, at < 0 ? undefined : at).findLast((g) => g.faceId !== undefined)
}

/** The face `faceId` that the photo of `group` shows, where that is to confirm. */
const shownFace = (group: Group, { faceId }: Pick<Seen, 'faceId'>, suggested: Setup): string | undefined =>
  group.faceId === undefined && suggested.faceId === faceId ? faceId : undefined

/** Whether the face to confirm is none of the discipline: one of the two is wrong. */
function isOffDiscipline(
  { session, group }: { session: Session; group: Group },
  seen: Pick<Seen, 'faceId'>,
  suggested: Setup,
  catalog: FitCatalog,
): boolean {
  const faceId = shownFace(group, seen, suggested)
  const disciplineId = group.disciplineId ?? suggested.disciplineId ?? session.disciplineId
  return faceId !== undefined && isOffFace({ faceId, ...(disciplineId !== undefined && { disciplineId }) }, catalog)
}

/** Why saving the shots of `group` leaves a value open: the face is none of the discipline, or the holes contradict the cartridge the session says. */
export function whyOpen(
  at: { file: Own; session: Session; group: Group },
  seen: Pick<Seen, 'faceId' | 'bullet'>,
  suggested: Setup,
  catalog: FitCatalog,
): Reason | undefined {
  if (isOffDiscipline(at, seen, suggested, catalog)) return 'offFace'
  const isSet = at.group.cartridgeId !== undefined
  return isSet ? undefined : against(seen.bullet, saidCartridge(at.session, at.group, at.file), catalog)
}

/** What saving the shots of `group` confirms of what is `suggested`: the face `faceId` its photo shows, the distance the session or its discipline says, the cartridge unless holes of a `bullet`, m, contradict it, and the weapon and the ammunition only as on the target before with the same face. Nothing where that face {@link isOffDiscipline}. */
export function confirmedWith(
  at: { session: Session; group: Group },
  seen: Pick<Seen, 'faceId' | 'bullet'>,
  suggested: Setup,
  catalog: FitCatalog,
): Setup {
  if (isOffDiscipline(at, seen, suggested, catalog)) return {}
  const { session, group } = at
  const { cartridgeId } = suggested
  const shown = shownFace(group, seen, suggested)
  // one that only goes with the face is a guess: nobody has said it
  const isSaid = suggested.distance === session.distance || (group.disciplineId ?? session.disciplineId) !== undefined
  const distance = isSaid ? suggested.distance : undefined
  return {
    ...(cartridgeId !== undefined && !against(seen.bullet, cartridgeId, catalog) && { cartridgeId }),
    ...(shown !== undefined && { faceId: shown }),
    ...(distance !== undefined && { distance }),
    ...sameOwn(targetBefore(session, group), group.faceId ?? shown, suggested),
  }
}

/** `group` with the values `confirmed` with its shots, but for those the user has set or cleared since. */
export function withConfirmed(group: Group, confirmed: Setup): Group {
  return withGroupSetup(group, offered(unsetIn(group, confirmed), group))
}

/** The weapon and the ammunition with its lot suggested, where the target `before` had them and the face `faceId`. */
function sameOwn(before: Group | undefined, faceId: string | undefined, { weaponId, ammunitionId, lot }: Setup): Setup {
  if (before?.faceId !== faceId) return {}
  return {
    ...(weaponId !== undefined && before?.weaponId === weaponId && { weaponId }),
    ...(ammunitionId !== undefined &&
      before?.ammunitionId === ammunitionId &&
      plainText(before.lot) === plainText(lot) &&
      withItsLot(ammunitionId, lot)),
  }
}

/** `group`, a group of `session` with the shots of its photo, with the values left open that nobody set and the photo did not suggest: an earlier group or an older session may say one later. Of those it `suggested`, one that would now come from an earlier group with another value is left open too. The face is left open only where no discipline is set to suggest it or to ask for it, and the distance not where the discipline has several, `hasStages`: left open there, the target has several too; no weapon or ammunition is left open where the user has none. */
export function withPhotoGaps(
  {
    file,
    session,
    disciplines,
    hasStages = false,
  }: {
    file: ShotbookFile
    session: Session
    disciplines: readonly SuggestedDiscipline[] | undefined
    hasStages?: boolean
  },
  group: Group,
  suggested: Setup,
): Group {
  const next = offered(suggestionsFor(file, session, group, disciplines), group)
  const isOther = (key: SetupKey) =>
    next[key] !== suggested[key] || (key === 'ammunitionId' && plainText(next.lot) !== plainText(suggested.lot))
  const open = setupKeys.filter(
    (key) =>
      key !== 'faceId' &&
      !(key === 'distance' && hasStages) &&
      !(key === 'weaponId' && ownWeapons(file).length === 0) &&
      !(key === 'ammunitionId' && suggestibleAmmunition(file).length === 0) &&
      group[key] === undefined &&
      (suggested[key] === undefined || (next[key] !== undefined && isOther(key))),
  )
  const left = withGroupSetup(group, Object.fromEntries(open.map((key) => [key, undefined])))
  const hasFace = shotFaceId(left) !== undefined || facesFor(session, left, disciplines ?? []).length > 0
  return hasFace ? left : withGroupSetup(left, { faceId: undefined })
}
