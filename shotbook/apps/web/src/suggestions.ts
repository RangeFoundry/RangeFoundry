/** Which suggestions go together: each value may come from another group, the session or the photo. */
import {
  type Cartridge,
  type Discipline,
  disciplinesFor,
  excludes,
  type FitCatalog,
  findById,
  fits,
} from '@rangefoundry/range-catalog'
import {
  ammunitionOf,
  disciplinesIn,
  type Group,
  offered,
  partOf,
  type Session,
  type Setup,
  type SetupKey,
  type ShotbookFile,
  type SuggestedDiscipline,
  type SuggestionSource,
  setupKeys,
  suggestionSources,
  suggestionsFor,
  testOf,
  weaponOf,
  withSetup,
} from '@rangefoundry/session-model'
import { sameRings, stageDistances } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { useBook } from './book.tsx'
import { useDisciplines, useFitCatalog } from './catalog.ts'
import { withNextStage } from './stages.ts'

/** Where each suggested value comes from; `face`: it goes with the target on the photo; `only`: the target face is shot at no other distance. */
export type Sources = { [K in SetupKey]?: SuggestionSource | 'face' | 'only' }

/** What to suggest, and where it comes from. */
export interface Suggested {
  suggested: Setup
  from: Sources
}

/** What says that two values belong together, or that one is no guess. */
interface Known {
  /** The face a photo shows. */
  faceId?: string | undefined
  /** Faces it may be as well. */
  others?: readonly string[] | undefined
  /** Whose groups were shot before: a face stays with a cartridge or a distance it was shot with. */
  sessions: readonly Session[]
  /** The values the user has set for the next target: they are offered however seldom the face is shot so. */
  chosen?: readonly SetupKey[] | undefined
}

/** The discipline of `setup` with its targets, also those it had before: a group keeps such a face. */
function shotAs({ disciplineId = '' }: Setup, { disciplines }: FitCatalog) {
  const discipline = findById(disciplines, disciplineId)
  return { distance: discipline?.distance, targets: [...(discipline?.targets ?? []), ...(discipline?.earlier ?? [])] }
}

/** Gives what `make` makes of a cartridge, made once for each: the catalogue it is of does not change. */
export function perCartridge<T>(make: (cartridge: Cartridge, catalog: FitCatalog) => T) {
  const made = new WeakMap<Cartridge, T>()
  return (cartridge: Cartridge, catalog: FitCatalog): T => {
    const it = made.get(cartridge) ?? make(cartridge, catalog)
    made.set(cartridge, it)
    return it
  }
}

/** The disciplines whose rules ask for another cartridge; with loose powder and ball, any stands for the ball. */
const ruledOut = perCartridge((cartridge, { rules }) => {
  // the first rule of a discipline counts
  const ruleOf = new Map(rules.toReversed().flatMap((rule) => rule.disciplines.map((id) => [id, rule] as const)))
  const out = new Set(rules.filter((rule) => rule.any.length > 0 && excludes(rule, cartridge)))
  return new Set([...ruleOf].flatMap(([id, rule]) => (out.has(rule) ? [id] : [])))
})

/** The rules ask for another cartridge. */
export function isOtherCartridge({ disciplineId = '', cartridgeId = '' }: Setup, catalog: FitCatalog): boolean {
  const cartridge = findById(catalog.cartridges, cartridgeId)
  return cartridge !== undefined && ruledOut(cartridge, catalog).has(disciplineId)
}

/** The disciplines whose limits hold a cartridge, or that name it: some rifles fire pistol cartridges. */
const holding = perCartridge(
  (cartridge, catalog) => new Set(disciplinesFor(cartridge, catalog).map(({ discipline }) => discipline.id)),
)

const usualFirearm: Partial<Record<NonNullable<Cartridge['kind']>, Discipline['firearm']>> = {
  rifle: 'rifle',
  handgun: 'pistol',
}

/** `discipline` is shot with another kind of firearm, or its rules ask for another cartridge than `fires`. */
function isWeaponOfOther(fires: Cartridge, { id, firearm }: Discipline, catalog: FitCatalog): boolean {
  const usual = fires.kind && usualFirearm[fires.kind]
  const isOtherKind = usual !== undefined && firearm !== undefined && firearm !== usual
  return ruledOut(fires, catalog).has(id) || (isOtherKind && !holding(fires, catalog).has(id))
}

/** Cartridges of another kind or bullet: 38 Special and 357 Mag. are of one calibre. Without the size of both nothing says so. */
const isOtherCalibre = ({ kind, bulletDiameter: size }: Cartridge, other: Cartridge): boolean =>
  size !== undefined &&
  other.bulletDiameter !== undefined &&
  (kind !== other.kind || Math.abs(size.value - other.bulletDiameter.value) > 0.05)

/** `found` without a weapon that does not go with the discipline, or with the cartridge where no discipline says what it is shot with. One the user has set for the next target stays, and one that was shot so before: a conversion kit fires another cartridge. */
function withFittingWeapon(found: Suggested, file: ShotbookFile, item: Setup, catalog: FitCatalog): Suggested {
  const { suggested, from } = found
  const fires = findById(catalog.cartridges, weaponOf(file, suggested)?.cartridgeId ?? '')
  if (!fires || from.weaponId === 'session') return found
  const now: Setup = { ...suggested, ...item }
  const discipline = findById(catalog.disciplines, now.disciplineId ?? '')
  const cartridge = findById(catalog.cartridges, now.cartridgeId ?? '')
  // one of the user's own may name neither
  const isSaid =
    discipline?.firearm !== undefined || catalog.rules.some((r) => r.disciplines.includes(discipline?.id ?? ''))
  const isOther =
    discipline && isSaid
      ? isWeaponOfOther(fires, discipline, catalog)
      : cartridge !== undefined && isOtherCalibre(cartridge, fires)
  const keys = isSaid ? (['disciplineId'] as const) : (['disciplineId', 'cartridgeId'] as const)
  const wasShot = (g: Group) =>
    g.weaponId === suggested.weaponId && keys.some((key) => g[key] !== undefined && g[key] === now[key])
  if (!isOther || file.sessions.some((s) => s.groups.some(wasShot))) return found
  return { from, suggested: withSetup(suggested, { weaponId: undefined }) }
}

/** `found` without ammunition for another cartridge than the one that goes with it; where only an older session says that cartridge, it is that which goes. */
function withFittingAmmunition(found: Suggested, file: ShotbookFile, item: Setup): Suggested {
  const { suggested, from } = found
  const cartridgeId = item.cartridgeId ?? suggested.cartridgeId
  const loaded = ammunitionOf(file, suggested)?.cartridgeId
  if (loaded === undefined || cartridgeId === undefined || loaded === cartridgeId) return found
  const isOlder = item.cartridgeId === undefined && from.cartridgeId === 'earlier' && from.ammunitionId !== 'earlier'
  return { from, suggested: withSetup(suggested, { [isOlder ? 'cartridgeId' : 'ammunitionId']: undefined }) }
}

/** The discipline is shot on other faces. */
function isOtherFace(setup: Setup, catalog: FitCatalog): boolean {
  const { targets } = shotAs(setup, catalog)
  const face = findById(catalog.faces, setup.faceId ?? '')
  if (!face || targets.length === 0) return false
  return !targets.some(({ faceId }) => {
    const other = findById(catalog.faces, faceId)
    return faceId === face.id || (other && sameRings(other, face))
  })
}

/** Whether one of the distances `all` is the one `at`, m. */
const isAmong = (all: readonly number[], at: number) => all.some((m) => Math.abs(m - at) < 0.05)

/** Neither the discipline nor one of its stages is shot at the distance; with `on` only those on one of these faces count. */
function isOtherDistance(setup: Setup, catalog: FitCatalog, on?: ReadonlySet<string | undefined>): boolean {
  const { distance, targets } = shotAs(setup, catalog)
  if (!distance) return false
  const own = distance.value / 1000
  const stages = stageDistances({ id: '', targets }, catalog.faces)
  const here = on ? stageDistances({ id: '', targets: targets.filter((t) => on.has(t.faceId)) }, catalog.faces) : stages
  // that of the discipline may be that of a stage on another face
  const isOwn = here.length === 0 || isAmong(here, own) || !isAmong(stages, own)
  const said = isOwn ? [own, ...(distance.unit === 'm/yd' ? [own * 0.9144] : [])] : []
  return !isAmong([...said, ...here], setup.distance ?? 0)
}

/** Gives those of `groups` that a discipline of the catalogue is shot with: on their face or one with the same rings, at their distance and with their cartridge. The user has said all three: what a photo only suggests says nothing here. */
export function goingWith(groups: readonly Group[], catalog: FitCatalog): (d: Discipline) => Group[] {
  // asked of every discipline: what is the same for all targets is worked out once
  const kinds = [...Map.groupBy(groups, (g) => [g.faceId, g.cartridgeId, g.distance].join(' ')).values()].map((of) => {
    const { faceId, cartridgeId, distance }: Setup = of[0] ?? {}
    const face = findById(catalog.faces, faceId ?? '')
    const alike = catalog.faces.filter((f) => face && f.rings.length > 0 && sameRings(f, face)).map((f) => f.id)
    return { of, faces: new Set([faceId, ...alike]), set: withSetup<Setup>({}, { cartridgeId, distance }) }
  })
  return (d) => {
    const only = { ...catalog, disciplines: [d] }
    const goes = ({ faces, set }: (typeof kinds)[number]) => {
      const setup = { ...set, disciplineId: d.id }
      return (
        [...d.targets, ...(d.earlier ?? [])].some((t) => faces.has(t.faceId)) &&
        !(set.cartridgeId !== undefined && isOtherCartridge(setup, only)) &&
        !(set.distance !== undefined && isOtherDistance(setup, only, faces))
      )
    }
    const its = new Set(kinds.filter(goes).flatMap((k) => k.of))
    return groups.filter((g) => its.has(g))
  }
}

/** The targets of `session`, but for `group`, that say which discipline it was: those whose face the user has set, and none once a discipline is set. */
export const targetsOf = (session: Session, group?: Group): Group[] =>
  session.disciplineId === undefined && disciplinesIn(session).length === 0
    ? session.groups.filter((g) => g.faceId !== undefined && g.id !== group?.id)
    : []

/** A face is on nearly every range somewhere: one use in ten or fewer does not make a value likely. */
const isRare = (uses: readonly boolean[]) => uses.length > 0 && uses.filter(Boolean).length <= uses.length / 10

/** Nearly every event of the face is over a tenth nearer or farther: 25 yd are 25 m here. */
function isFaceOfOtherDistance({ faceId = '', distance }: Setup, { faces }: FitCatalog): boolean {
  const at = distance ?? 0
  const events = findById(faces, faceId)?.events ?? []
  return isRare(events.map((e) => Math.abs(e.distance.value / 1000 - at) <= at / 10))
}

/** Of the disciplines shot on the face that have rules, nearly every one asks for another cartridge. */
function isFaceOfOtherCartridge(setup: Setup, catalog: FitCatalog): boolean {
  const cartridge = findById(catalog.cartridges, setup.cartridgeId ?? '')
  if (!cartridge) return false
  const { disciplines, rules } = catalog
  const shot = new Set(disciplines.filter((d) => d.targets.some((t) => t.faceId === setup.faceId)).map((d) => d.id))
  return isRare(rules.flatMap((r) => r.disciplines.filter((id) => shot.has(id)).map(() => !excludes(r, cartridge))))
}

type Pair = readonly [SetupKey, SetupKey, (setup: Setup, catalog: FitCatalog) => boolean]

/** What a discipline is shot with is in its rules. */
const ruled: readonly Pair[] = [
  ['disciplineId', 'cartridgeId', isOtherCartridge],
  ['disciplineId', 'faceId', isOtherFace],
  ['disciplineId', 'distance', isOtherDistance],
]
/** The face on a photo may be shot with anything, but is not likely to be: said of what was taken over from the group before. */
const usual: readonly Pair[] = [
  ['faceId', 'distance', isFaceOfOtherDistance],
  ['faceId', 'cartridgeId', isFaceOfOtherCartridge],
]

/** Whether the value `key` of `setup` goes with none of the faces it may be on, or not with the rest. */
function clashes(key: SetupKey, setup: Setup, catalog: FitCatalog, known: Known): boolean {
  const { faceId, others = [], sessions, chosen = [] } = known
  const isSeen = setup.faceId !== undefined && setup.faceId === faceId
  const faces = isSeen ? [faceId, ...others] : [setup.faceId]
  const isAgainst = ([a, b, differs]: Pair) =>
    (a === key || b === key) &&
    setup[a] !== undefined &&
    setup[b] !== undefined &&
    faces.every((id) => differs(id === undefined ? setup : { ...setup, faceId: id }, catalog))
  const wasShot = ([a, b]: Pair) => sessions.some((s) => s.groups.some((g) => g[a] === setup[a] && g[b] === setup[b]))
  const isUnusual = isSeen && !chosen.includes(key) && usual.some((pair) => isAgainst(pair) && !wasShot(pair))
  return isUnusual || ruled.some(isAgainst)
}

/** The likeliest to be right first: what comes later has to fit it. */
const order = [
  'faceId',
  'cartridgeId',
  'distance',
  'disciplineId',
  'weaponId',
  'ammunitionId',
] as const satisfies readonly SetupKey[]

/** The part of `suggested` that goes with what is `set` and with each other: the face a photo shows comes first, then what the user has chosen, and values taken over give way to both. No discipline while the catalogue, which says what it is shot with, is not loaded. */
export function fitting(suggested: Setup, set: Setup, catalog: FitCatalog | undefined, known: Known): Setup {
  const { faceId } = suggested
  const seen: Setup = faceId !== undefined && faceId === known.faceId ? { faceId } : {}
  const add = (to: Setup, keys: readonly SetupKey[], besides: (kept: Setup) => Setup): Setup => {
    const kept = { ...to }
    for (const key of keys) {
      const value = suggested[key]
      if (value === undefined || key in kept || (key === 'disciplineId' && !catalog)) continue
      if (!catalog || !clashes(key, { ...set, ...besides(kept), [key]: value }, catalog, known))
        Object.assign(kept, withSetup({}, partOf(suggested, [key])))
    }
    return kept
  }
  // two values the user has chosen are both offered, whatever the rules say of them
  const chosen = add(seen, known.chosen ?? [], () => seen)
  return add(chosen, order, (kept) => kept)
}

/** The one value that goes with the face, and with the distance where one is set; undefined with none or several. */
export function onlyOf(part: 'distance' | 'disciplineId', set: Pick<Setup, 'faceId' | 'distance'>, all: FitCatalog) {
  const catalog = { ...all, disciplines: all.disciplines.filter((d) => !d.hidden) }
  const said = part === 'distance' || set.distance === undefined ? 1 : 2
  const found = fits(part, set, [], catalog).filter((f) => f.by.includes('faceId') && f.by.length >= said)
  const [value, ...others] = found.flatMap((f) => f.values)
  return others.length === 0 ? value : undefined
}

/** The distance of `discipline` when it is shot at one alone; undefined for one with stages at several, or at metres or yards. */
export function distanceOfOnly(discipline: Discipline | undefined, faces: FitCatalog['faces']): Setup['distance'] {
  if (!discipline || discipline.distance.unit === 'm/yd' || stageDistances(discipline, faces).length > 1)
    return undefined
  return si<'length'>(discipline.distance.value / 1000)
}

/** `found` with the only distance of the discipline, or without one of the face, where nothing but an older session says one: only of a discipline and a face that themselves are of this session. */
function withOnlyDistance(found: Suggested, item: Setup & Pick<Group, 'leftOpen'>, catalog: FitCatalog): Suggested {
  const { suggested, from } = found
  const isSaid = suggested.distance !== undefined && from.distance !== 'earlier'
  if (item.distance !== undefined || isSaid || item.leftOpen?.includes('distance')) return found
  const now = (key: 'disciplineId' | 'faceId') => item[key] ?? (from[key] === 'earlier' ? undefined : suggested[key])
  const [disciplineId, faceId] = [now('disciplineId'), now('faceId')]
  if (disciplineId !== undefined) {
    const distance = distanceOfOnly(findById(catalog.disciplines, disciplineId), catalog.faces)
    return distance === undefined
      ? found
      : { suggested: { ...suggested, distance }, from: { ...from, distance: 'discipline' } }
  }
  const only = faceId === undefined ? undefined : onlyOf('distance', { faceId }, catalog)
  return only === undefined
    ? found
    : { suggested: { ...suggested, distance: si<'length'>(Number(only)) }, from: { ...from, distance: 'only' } }
}

/** What to suggest for `group`, or without one for the next group of `session`, in what earlier groups and sessions say. A face goes with the discipline that alone speaks for it, and both with the only distance they are shot at. */
export function suggestionsIn(
  file: ShotbookFile,
  session: Session,
  group: Group | undefined,
  lists: Parameters<typeof suggestedIn>[3],
): Suggested {
  const found = suggestedIn(file, session, group, lists)
  const { catalog } = lists
  const item = group ?? session
  const fit = withFittingAmmunition(found, file, item)
  return catalog ? withFittingWeapon(withOnlyDistance(fit, item, catalog), file, item, catalog) : fit
}

/** {@link suggestionsIn} without the distances that nobody said. */
function suggestedIn(
  file: ShotbookFile,
  session: Session,
  group: Group | undefined,
  // the disciplines are there before all of the catalogue is
  {
    disciplines,
    catalog,
  }: { disciplines: readonly SuggestedDiscipline[] | undefined; catalog: FitCatalog | undefined },
): Suggested {
  const read = (g: Group | undefined) => {
    const from = suggestionSources(file, session, g, disciplines)
    const all = offered(suggestionsFor(file, session, g, disciplines), g)
    const chosen = setupKeys.filter((key) => ['session', 'weapon', 'ammunition'].includes(from[key] ?? ''))
    const known = { faceId: g?.suggestedFaceId, sessions: file.sessions, chosen }
    return { from, all, suggested: fitting(all, g ?? session, catalog, known) }
  }
  const { all, ...found } = read(group)
  if (!group || !catalog) return found
  const { faceId: face } = found.suggested
  const onFace = { ...(face !== undefined && { faceId: face }), ...group }
  const { suggested: staged, isStage } = withNextStage(found.suggested, session, onFace, catalog)
  const first: Suggested = isStage ? { suggested: staged, from: { ...found.from, distance: 'discipline' } } : found
  const { disciplineId } = all
  const discipline = findById(catalog.disciplines, disciplineId ?? '')
  const others = targetsOf(session, group)
  const isOfAll = !discipline || goingWith(others, catalog)(discipline).length === others.length
  if (disciplineId === undefined || (first.suggested.disciplineId !== undefined && isOfAll)) return first
  // as if the discipline that does not fit was never said
  const { from, suggested } = read({ ...group, leftOpen: [...(group.leftOpen ?? []), 'disciplineId'] })
  const { faceId, ...rest } = suggested
  const isOfIt = from.faceId === 'earlier' && !isOtherFace({ ...suggested, disciplineId }, catalog)
  return { from, suggested: isOfIt ? rest : suggested }
}

/** `found` for a group of `session`: to confirm a discipline would end the ladder or the test. */
export const forTest = (session: Session, found: Suggested): Suggested =>
  testOf(session) ? { ...found, suggested: withSetup(found.suggested, { disciplineId: undefined }) } : found

/** {@link suggestionsIn} for the open file. */
export function useSuggestions(): (session: Session, group?: Group) => Suggested {
  const { file } = useBook()
  const lists = { disciplines: useDisciplines(), catalog: useFitCatalog() }
  return (session, group) => forTest(session, suggestionsIn(file, session, group, lists))
}
