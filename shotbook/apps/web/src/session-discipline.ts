/** Which discipline a session was, as all its targets together say. */
import {
  type CartridgeRule,
  cartridgesOf,
  compareDisciplines,
  type Discipline,
  disciplinesFor,
  exactFor,
  type FitCatalog,
  findById,
  isOwnDiscipline,
} from '@rangefoundry/range-catalog'
import { type CatalogPickerProps, useText } from '@rangefoundry/range-ui'
import {
  disciplinesIn,
  type Group,
  newestFirst,
  ownWeapons,
  type Session,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import { countedShots, faceOn, statsOf } from '@rangefoundry/session-stats'
import { addEnglish, enTargets, type Translate } from '@rangefoundry/shotbook-texts'
import { useMemo } from 'react'
import { useBook } from './book.tsx'
import {
  regionOf,
  useCartridgeRules,
  useCartridges,
  useCatalogue,
  useDisciplines,
  useSuggestsFor,
  useTargetFaces,
} from './catalog.ts'
import { type Programme, programmesOf, tellApart } from './programmes.ts'
import { goingWith, perCartridge, targetsOf } from './suggestions.ts'

addEnglish(enTargets)

/** What the targets of a session say of its discipline. */
export interface OfTargets {
  /** The disciplines that go with the most of them, the likeliest first; none where no discipline goes with more than half. */
  ids: string[]
  /** Whether the first can be named: the one shot before that fits as well as then, else the one that alone fits the targets best. */
  isClear: boolean
  /** The targets that these do not go with. */
  without: Group[]
  /** Whether another session has a discipline. */
  wasShot: boolean
  /** Those of `ids` that were shot before, or have a star and nothing on the photos against them. */
  known: string[]
  /** The one shot before that would lead, did the photo not speak against it. */
  usual?: string | undefined
}

/** What the photos and the user say besides the targets themselves. */
export interface Signs {
  /** The bullets, m, that the holes on the photos speak for, by the id of the group. */
  bullets?: ReadonlyMap<string, number> | undefined
  /** Whether a federation is one of the user's country. */
  isNear: (federation: string) => boolean
  /** The ids of the starred disciplines. */
  stars?: readonly string[] | undefined
}

/** What the other sessions of `file` were: the disciplines, the last one first, the targets of each when it was shot last, and in how many sessions each federation was shot. */
function shotIn(file: ShotbookFile, session: Session, disciplines: readonly Discipline[]) {
  const before = newestFirst(file).filter((s) => s.id !== session.id)
  const federationOf = new Map(disciplines.map((d) => [d.id, d.federation]))
  const sessions = new Map<string, number>()
  const last = new Map<string, Group[]>()
  for (const s of before) {
    const ids = disciplinesIn(s)
    // one that is no longer offered was one of those that stand for it now
    const shot = ids.flatMap((id) => [id, ...exactFor(id, disciplines).map((d) => d.id)].map((as) => [as, id] as const))
    for (const [as, id] of shot)
      if (!last.has(as))
        last.set(
          as,
          s.groups.filter((g) => g.disciplineId === id),
        )
    for (const f of new Set(ids.flatMap((id) => federationOf.get(id) ?? [])))
      sessions.set(f, (sessions.get(f) ?? 0) + 1)
  }
  return { ids: [...last.keys()], last, sessions }
}

type Fits = ReadonlyMap<string, { allowed: boolean; i: number }>

/** The disciplines that go with a cartridge, by id, with their place. */
const fitsOf = perCartridge(
  (cartridge, catalog): Fits =>
    new Map(disciplinesFor(cartridge, catalog).map(({ discipline, allowed }, i) => [discipline.id, { allowed, i }])),
)

/** How the targets stand against the programme of `d`: the faces with more shots than it has and how many more in all, those with just as many, and the targets that hold neither whole series nor an even part of one, and those that hold no whole one. `its` are those that go with it, `shotsOf` says how many shots one has. */
function programmeFit(d: Discipline, its: readonly Group[], faces: FitCatalog['faces'], shotsOf: (g: Group) => number) {
  let [over, extra, full, broken, parts] = [0, 0, 0, 0, 0]
  const overs: { shots: number; of: number }[] = []
  // each on one face only: two of a programme may have the same rings
  const on = Map.groupBy(its, (g) => faceOn(g.faceId ?? '', d, faces))
  for (const [faceId, all] of Map.groupBy(d.targets, (t) => t.faceId)) {
    // of a choice of distance on one face only one is shot
    const stages = all.filter((t) => t.choice === all[0]?.choice)
    const shots = (on.get(faceId) ?? []).map(shotsOf)
    const fired = shots.reduce((a, b) => a + b, 0)
    const programme = stages.reduce((n, t) => n + (t.shots ?? Number.NaN), 0)
    const series = stages[0]?.seriesShots ?? d.seriesShots ?? 1
    if (fired > programme) {
      over++
      extra += fired - programme
      overs.push({ shots: fired, of: programme })
    }
    if (fired === programme) full++
    // four sheets of 5 are two series of 10
    broken += shots.filter((n) => n % series > 0 && (n === 0 || series % n > 0)).length
    parts += shots.filter((n) => n % series > 0).length
  }
  return { over, overs, extra, full, broken, parts }
}

/** The bullet, m, that the photo of `group` speaks for, where no cartridge says it. */
export const bulletOf = (group: Group, bullets: Signs['bullets']): number | undefined =>
  group.cartridgeId === undefined ? (bullets?.get(group.id) ?? group.holeFromPhoto) : undefined

/** What a hole tells of a bullet, m: that of an air gun, a .22 or a larger one. */
export function holeClass(bullet: number): 'air' | '.22' | 'larger' {
  if (bullet < 0.005) return 'air'
  return bullet < 0.0066 ? '.22' : 'larger'
}

const holeClasses = (groups: readonly Group[], bullets: Signs['bullets']) =>
  new Set(groups.flatMap((g) => bulletOf(g, bullets) ?? []).map(holeClass))

const ofRules = new WeakMap<CartridgeRule, ReadonlySet<string>>()

/** The classes of the holes of what `rule` allows. */
function classesOf(rule: CartridgeRule, { cartridges }: FitCatalog): ReadonlySet<string> {
  const known = ofRules.get(rule)
  if (known) return known
  const sizes = cartridgesOf(rule, cartridges).flatMap((c) => c.bulletDiameter?.value ?? [])
  const classes = new Set(sizes.map((mm) => holeClass(mm / 1000)))
  ofRules.set(rule, classes)
  return classes
}

/** The disciplines whose rules allow no cartridge that leaves the holes on the photos of `groups`. */
export function againstHoles(
  groups: readonly Group[],
  catalog: FitCatalog,
  bullets: Signs['bullets'],
): ReadonlySet<string> {
  const holes = [...holeClasses(groups, bullets)]
  const isOther = (rule: CartridgeRule) => {
    const classes = classesOf(rule, catalog)
    return classes.size > 0 && holes.some((hole) => !classes.has(hole))
  }
  return new Set(holes.length > 0 ? catalog.rules.flatMap((r) => (isOther(r) ? r.disciplines : [])) : [])
}

/** The shots of `groups` on the first face with more than the programme of `d` has, and how many that has; undefined where none has more. */
export const overOf = (d: Discipline, groups: readonly Group[], catalog: FitCatalog) =>
  programmeFit(d, groups, catalog.faces, shotsIn(catalog)).overs[0]

/** Gives how many shots of a target count. */
function shotsIn(catalog: FitCatalog): (g: Group) => number {
  const known = new Map<Group, number>()
  return (g) => {
    const n = known.get(g) ?? countedShots(statsOf(g, catalog))
    known.set(g, n)
    return n
  }
}

/** The first difference of two lists of numbers, the lower one first. */
const compareAll = (a: readonly number[], b: readonly number[]) =>
  a.map((n, i) => n - (b[i] ?? 0)).find((n) => n !== 0) ?? 0

/** The one of `all` that fits the targets better than every other. */
function bestOf<T extends { bySheets: number[] }>(all: readonly T[]): T | undefined {
  const [first, second] = all.toSorted((a, b) => compareAll(a.bySheets, b.bySheets))
  return first && (!second || compareAll(first.bySheets, second.bySheets) < 0) ? first : undefined
}

/** The one of `all` shot before that would come first, did the photo not speak against it. */
const usualOf = <T extends { at: number; against: number; byUser: number[] }>(all: readonly T[]): T | undefined =>
  all
    .filter(({ at, against }) => at >= 0 && against > 0)
    .toSorted((a, b) => compareAll(a.byUser, b.byUser) || a.at - b.at)
    .at(0)

/** The disciplines that allow the cartridge of one of the user's own weapons, none whose holes are others than those on the photos of `targets`. */
function allowedByOwn(file: ShotbookFile, targets: readonly Group[], catalog: FitCatalog, bullets: Signs['bullets']) {
  const holes = [...holeClasses(targets, bullets)]
  const its = new Set(ownWeapons(file).flatMap((w) => findById(catalog.cartridges, w.cartridgeId ?? '') ?? []))
  const fits = [...its].filter(
    ({ bulletDiameter: size }) => !size || holes.every((h) => h === holeClass(size.value / 1000)),
  )
  return new Set(fits.flatMap((c) => [...fitsOf(c, catalog)].flatMap(([id, { allowed }]) => (allowed ? [id] : []))))
}

/** Whether `d` is of a part of the DSB alone: its number starts with the letters of that part, "NS 1.22". */
const isRegional = ({ federation, number = '' }: Discipline): boolean => federation === 'dsb' && /^\D/.test(number)

/**
 * What the targets of `session` say of its discipline: one that goes with all of them, else with the most, never by the
 * face of the most alone. One that the photos speak against comes last: with more shots than its programme, or with holes of
 * another cartridge than its rules allow. Then shot before comes first, then a star, then the federation shot most, then the
 * user's own and those that `isNear`, the regional ones last, then a programme that is just full, and which cartridge the
 * rules allow.
 * Only the first can be named. Undefined where none has a face that the user has set and a discipline is shot on, and once
 * a discipline is set.
 */
export function disciplineOfTargets(
  file: ShotbookFile,
  session: Session,
  catalog: FitCatalog,
  { isNear, bullets, stars = [] }: Signs,
): OfTargets | undefined {
  const targets = targetsOf(session)
  const said = catalog.disciplines.filter(isOwnDiscipline).flatMap((d) => [...d.targets, ...(d.earlier ?? [])])
  // the catalogue says nothing of an own face, but a discipline of the user's own may
  const own = new Set(file.faces?.flatMap((f) => (said.some((s) => s.faceId === f.id) ? [] : [f.id])))
  if (targets.every((g) => own.has(g.faceId ?? ''))) return undefined
  const goes = goingWith(targets, catalog)
  const all = catalog.disciplines.flatMap((d) => (d.hidden ? [] : [{ d, its: goes(d) }]))
  const reached = Math.max(...all.map(({ its }) => its.length))
  const shot = shotIn(file, session, catalog.disciplines)
  const wasShot = shot.ids.length > 0
  if (reached <= targets.length / 2) return { ids: [], isClear: false, without: [], wasShot, known: [] }
  const shotsOf = shotsIn(catalog)
  const cartridge = findById(catalog.cartridges, targets.find((g) => g.cartridgeId !== undefined)?.cartridgeId ?? '')
  const forIt: Fits = cartridge ? fitsOf(cartridge, catalog) : new Map()
  const ofOwn = cartridge ? new Set() : allowedByOwn(file, targets, catalog, bullets)
  const otherHoles = againstHoles(targets, catalog, bullets)
  const starred = new Set(stars)
  const ranked = all
    .filter(({ its }) => its.length === reached)
    .map(({ d, its }) => {
      const { over, full, broken, parts } = programmeFit(d, its, catalog.faces, shotsOf)
      const isOther = otherHoles.has(d.id)
      const at = shot.ids.indexOf(d.id)
      const near = isOwnDiscipline(d) || isNear(d.federation) ? 0 : 1
      const unshot = starred.has(d.id) ? 1 : 2
      const regional = at < 0 && isRegional(d) ? 1 : 0
      const byUser = [at < 0 ? unshot : 0, -(shot.sessions.get(d.federation) ?? 0), near, regional]
      const against = over + (isOther ? 1 : 0)
      const isAllowed = forIt.get(d.id)?.allowed || ofOwn.has(d.id)
      const bySheets = [against, -full, isAllowed ? 0 : 1]
      const onOther = its.filter((g) => d.targets.every((t) => t.faceId !== g.faceId)).length
      const place = forIt.get(d.id)?.i ?? forIt.size
      const order = [against, ...byUser, -full, isAllowed ? 0 : 1, onOther, broken, at, parts, place]
      return { d, its, over, isOther, against, byUser, at, bySheets, order }
    })
    .toSorted((a, b) => compareAll(a.order, b.order) || compareDisciplines(a.d, b.d))
  const [first] = ranked
  // of those without another target one cannot say the same
  const alike = ranked.filter(({ its }) => its.every((g) => first?.its.includes(g)))
  // not with more shots over its programme than when it was shot
  const again = alike.filter(({ d, over, isOther }) => {
    const last = shot.last.get(d.id)
    return last && !isOther && over <= programmeFit(d, goingWith(last, catalog)(d), catalog.faces, shotsOf).over
  })
  // a federation that is neither near nor shot before is not named past one that is
  const isHome = (d: Discipline) => isOwnDiscipline(d) || isNear(d.federation) || shot.sessions.has(d.federation)
  const best = bestOf(again.length > 0 ? again : alike)
  const isNamed = best && best === first && !best.isOther && (isHome(best.d) || !alike.some((a) => isHome(a.d)))
  return {
    ids: alike.map(({ d }) => d.id),
    isClear: isNamed === true,
    without: targets.filter((g) => !first?.its.includes(g)),
    wasShot,
    known: alike.filter(({ d, at, against }) => at >= 0 || (starred.has(d.id) && against === 0)).map(({ d }) => d.id),
    usual: usualOf(alike)?.d.id,
  }
}

/** The disciplines that the one set on `session` stood for, those only that fit its targets the best: first the best of each number, then its others. None where it stands for itself. */
export function moreExactly(session: Session, catalog: FitCatalog): Discipline[] {
  const [id = session.disciplineId, ...others] = disciplinesIn(session)
  const exact = others.length > 0 ? [] : exactFor(id, catalog.disciplines)
  if (exact.length === 0) return []
  const targets = session.groups.filter((g) => g.faceId !== undefined)
  const goes = goingWith(targets, catalog)
  const shotsOf = shotsIn(catalog)
  const ranked = exact
    .map((d) => {
      const its = goes(d)
      const { extra, full } = programmeFit(d, its, catalog.faces, shotsOf)
      // a programme without a number of shots says the least
      const isOpen = d.targets.some((t) => t.shots === undefined)
      return { d, misfit: [targets.length - its.length, extra], order: [isOpen ? 1 : 0, -full] }
    })
    .toSorted((a, b) => compareAll(a.misfit, b.misfit) || compareAll(a.order, b.order) || compareDisciplines(a.d, b.d))
  const best = ranked.filter((r) => compareAll(r.misfit, ranked[0]?.misfit ?? []) === 0).map(({ d }) => d)
  const ofNumber = [...Map.groupBy(best, (d) => d.number).values()].flatMap(([first]) => first ?? [])
  return [...new Set([...ofNumber, ...best])]
}

/** What stands below: that the one named is not set yet, or the `names` of the targets that several do not go with. */
function markOf(names: string, isClear: boolean, t: Translate): string | undefined {
  if (!isClear) return names ? t('setup.notWith', { names }) : undefined
  return names ? t('setup.from.targetsBut', { names }) : t('setup.from.targets')
}

/** What the targets of `session` say of its discipline, for its picker: the one that clearly leads to confirm, else up to three programmes as `buttons`, for who has set or starred a discipline or where no more fit; and all of them first in its list. Undefined while the catalogue loads, and where they say nothing. */
export function useSaidByTargets(
  session: Session,
  { bullets, stars }: Omit<Signs, 'isNear'>,
):
  | (Pick<CatalogPickerProps, 'suggestion' | 'mark' | 'empty' | 'top'> & { buttons?: Programme[] | undefined })
  | undefined {
  const t = useText()
  const { file } = useBook()
  const [cartridges, faces] = [useCartridges(), useTargetFaces()]
  const [disciplines, rules] = [useDisciplines(), useCartridgeRules()]
  const federations = useCatalogue()?.federations
  const { language } = t
  const suggests = useSuggestsFor()
  const starred = stars?.join(' ')
  const of = useMemo(() => {
    if (!cartridges || !faces || !disciplines || !rules || !federations) return null
    const region = regionOf(language)
    const near = new Set(federations.filter((f) => f.country === region).map((f) => f.id))
    const catalog = { cartridges, faces, disciplines, rules }
    const said = disciplineOfTargets(file, session, catalog, {
      isNear: (f) => near.has(f),
      bullets,
      stars: starred?.split(' '),
    })
    const programmes = said && programmesOf(said, catalog)
    return said && { ...said, buttons: programmes && tellApart(programmes, { disciplines, federations }, t) }
  }, [file, session, t, language, cartridges, faces, disciplines, rules, federations, bullets, starred])
  if (!of) return undefined
  const { ids, without, buttons } = of
  // one of a foreign federation is to pick, but not named
  const isClear = of.isClear && disciplines?.some((d) => d.id === ids[0] && suggests(d.federation)) === true
  if (ids.length === 0) return { suggestion: ids[0] }
  const names = without.map((g) => g.name).join(', ')
  const n = ids.length
  const title = names ? t('setup.goWithBut', { names, n }) : t('setup.goWithAll', { n })
  return {
    suggestion: isClear ? ids[0] : undefined,
    mark: markOf(names, isClear, t),
    // the mark stands below it
    empty: names ? t('choose') : undefined,
    top: { title, ids },
    buttons: isClear ? undefined : buttons,
  }
}
