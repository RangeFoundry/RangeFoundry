/** What a photo suggests for its group, and what it leaves open once its shots are saved: the session's own values, which the user has set, and what the photo shows; no value of an earlier group or session, as that says nothing about this one. */
import { type Cartridge, excludes, type FitCatalog, findById, fits } from '@rangefoundry/range-catalog'
import {
  facesFor,
  type Group,
  offered,
  type Session,
  type Setup,
  type ShotbookFile,
  type SuggestedDiscipline,
  setupKeys,
  shotFaceId,
  suggestionsFor,
  withGroupSetup,
  withPhotoFace,
} from '@rangefoundry/session-model'
import { sameRings } from '@rangefoundry/session-stats'
import { isAnother } from '@rangefoundry/target-recognition'
import { si } from '@rangefoundry/units'
import { useCartridgeRules, useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'

/** What a search of the photo gave. */
export interface Seen {
  /** The face on the photo. */
  faceId?: string | undefined
  /** Faces it may be as well. */
  others?: readonly string[] | undefined
  /** The bullet its holes clearly speak for, m, on a scale that is no guess. */
  bullet?: number | undefined
}

/** The one value that goes with the face, and with the distance where one is set; undefined with none or several. */
function only(part: 'distance' | 'disciplineId', set: Pick<Setup, 'faceId' | 'distance'>, catalog: FitCatalog) {
  const said = part === 'distance' || set.distance === undefined ? 1 : 2
  const found = fits(part, set, [], catalog).filter((f) => f.by.includes('faceId') && f.by.length >= said)
  const [value, ...others] = found.flatMap((f) => f.values)
  return others.length === 0 ? value : undefined
}

/** Whether the rules of the discipline ask for another cartridge than `cartridge`. */
const isAgainst = (disciplineId: string, cartridge: Cartridge | undefined, { rules }: FitCatalog): boolean =>
  cartridge !== undefined && rules.some((r) => r.disciplines.includes(disciplineId) && excludes(r, cartridge))

/** Whether the photo shows another face than the discipline is shot on. */
function isOnAnother(disciplineId: string, faceId: string | undefined, seen: Seen, { disciplines, faces }: FitCatalog) {
  const discipline = findById(disciplines, disciplineId)
  // a group keeps a face the discipline had before
  const targets = [...(discipline?.targets ?? []), ...(discipline?.earlier ?? [])]
  const face = findById(faces, faceId ?? '')
  if (!face || targets.length === 0) return false
  return !targets.some(({ faceId: id }) => {
    const other = findById(faces, id)
    return id === face.id || seen.others?.includes(id) || (other && sameRings(other, face))
  })
}

/** What the session says, but for a cartridge and a discipline the photo clearly speaks against. */
function ofSession(session: Session, faceId: string | undefined, seen: Seen, catalog: FitCatalog): Setup {
  const { cartridgeId, distance, disciplineId } = session
  const bullet = findById(catalog.cartridges, cartridgeId ?? '')?.bulletDiameter?.value
  const isOther = seen.bullet !== undefined && bullet !== undefined && isAnother(seen.bullet, bullet / 1000)
  return {
    ...(cartridgeId !== undefined && !isOther && { cartridgeId }),
    ...(distance !== undefined && { distance }),
    ...(disciplineId !== undefined &&
      // no longer offered
      !findById(catalog.disciplines, disciplineId)?.hidden &&
      !isOnAnother(disciplineId, faceId, seen, catalog) && { disciplineId }),
  }
}

/** The distance when the face `faceId` is shot at one only, and the discipline when one alone is shot on it with what `set` says. */
function ofFace(faceId: string, set: Setup, all: FitCatalog): Setup {
  const catalog = { ...all, disciplines: all.disciplines.filter((d) => !d.hidden) }
  const distance = only('distance', { faceId }, catalog)
  const at = set.distance === undefined ? {} : { distance: set.distance }
  const disciplineId = only('disciplineId', { faceId, ...at }, catalog)
  const cartridge = findById(catalog.cartridges, set.cartridgeId ?? '')
  return {
    ...(distance !== undefined && { distance: si<'length'>(Number(distance)) }),
    ...(disciplineId !== undefined && !isAgainst(disciplineId, cartridge, catalog) && { disciplineId }),
  }
}

/** What to suggest for `group` of `session` with its photo open: what the session says and the photo does not contradict, then the face it shows and what goes with that face alone; where it shows none, the only face of the discipline set on the group or the session; nothing before the photo is searched. The cartridge is else the user's to say: many make the same hole. */
export function photoSuggestions(group: Group, session: Session, seen: Seen | undefined, catalog: FitCatalog): Setup {
  const withSeen = withPhotoFace(group, seen?.faceId)
  const kept = shotFaceId(withSeen)
  const [first, ...more] = seen ? facesFor(session, group, catalog.disciplines) : []
  const faceId = kept ?? (more.length === 0 ? first : undefined)
  const face: Setup = faceId === undefined ? {} : { faceId }
  const own = seen ? ofSession(session, faceId, seen, catalog) : {}
  // the group may keep another face than the photo shows
  const shown = seen && faceId !== undefined && faceId === seen.faceId
  const all: Setup = { ...(shown && ofFace(faceId, { ...own, ...group }, catalog)), ...own, ...face }
  for (const key of setupKeys) if (group[key] !== undefined) delete all[key]
  return offered(all, withSeen)
}

/** {@link photoSuggestions} with the catalogue as far as it is loaded: while a list is missing only the face is suggested. */
export function usePhotoSuggestions(group: Group, session: Session, seen: Seen | undefined): Setup {
  const cartridges = useCartridges()
  const faces = useTargetFaces()
  const disciplines = useDisciplines()
  const rules = useCartridgeRules()
  // with a part of them one value could look like the only one, and none would speak against the session's
  if (!cartridges || !faces || !disciplines || !rules) {
    const { id, date } = session
    return photoSuggestions(group, { id, date, groups: [] }, seen, {
      cartridges: [],
      faces: [],
      disciplines: [],
      rules: [],
    })
  }
  return photoSuggestions(group, session, seen, { cartridges, faces, disciplines, rules })
}

/** `group`, a group of `session` with the shots of its photo, with the values left open that nobody set and the photo did not suggest: an earlier group or an older session may say one later. Of those it `suggested`, one that would now come from an earlier group with another value is left open too. The face is left open only where no discipline is set to suggest it or to ask for it. */
export function withPhotoGaps(
  {
    file,
    session,
    disciplines,
  }: { file: ShotbookFile; session: Session; disciplines: readonly SuggestedDiscipline[] | undefined },
  group: Group,
  suggested: Setup,
): Group {
  const next = offered(suggestionsFor(file, session, group, disciplines), group)
  const open = setupKeys.filter(
    (key) =>
      key !== 'faceId' &&
      group[key] === undefined &&
      (suggested[key] === undefined || (next[key] !== undefined && next[key] !== suggested[key])),
  )
  const left = withGroupSetup(group, Object.fromEntries(open.map((key) => [key, undefined])))
  const hasFace = shotFaceId(left) !== undefined || facesFor(session, left, disciplines ?? []).length > 0
  return hasFace ? left : withGroupSetup(left, { faceId: undefined })
}
