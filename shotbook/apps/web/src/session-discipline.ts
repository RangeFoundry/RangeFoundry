/** Which discipline a session was, as all its targets together say. */
import {
  compareDisciplines,
  type Discipline,
  disciplinesFor,
  exactFor,
  type FitCatalog,
  findById,
  isOwnDiscipline,
} from '@rangefoundry/range-catalog'
import { type CatalogPickerProps, useText } from '@rangefoundry/range-ui'
import { disciplinesIn, type Group, newestFirst, type Session, type ShotbookFile } from '@rangefoundry/session-model'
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

/** How the targets stand against the programme of `d`: the faces with more shots than it has and how many more in all, those with just as many, and the targets that hold no whole series. `its` are those that go with it, `shotsOf` says how many shots one has. */
function programmeFit(d: Discipline, its: readonly Group[], faces: FitCatalog['faces'], shotsOf: (g: Group) => number) {
  let [over, extra, full, broken] = [0, 0, 0, 0]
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
    }
    if (fired === programme) full++
    broken += shots.filter((n) => n % series > 0).length
  }
  return { over, extra, full, broken }
}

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

/**
 * What the targets of `session` say of its discipline: one that goes with all of them, else with the most, never by the
 * face of the most alone. Shot before comes first, then the user's own, then the federation shot most, or without any one that `isNear`, then
 * what its programme has and which cartridge its rules allow. The federation only orders them: it makes none the one to
 * name. Undefined where none has a face that the user has set and a discipline is shot on, and once a discipline is set.
 */
export function disciplineOfTargets(
  file: ShotbookFile,
  session: Session,
  catalog: FitCatalog,
  isNear: (federation: string) => boolean,
): OfTargets | undefined {
  const targets = targetsOf(session)
  const said = catalog.disciplines.filter(isOwnDiscipline).flatMap((d) => [...d.targets, ...(d.earlier ?? [])])
  // the catalogue says nothing of an own face, but a discipline of the user's own may
  const own = new Set(file.faces?.flatMap((f) => (said.some((s) => s.faceId === f.id) ? [] : [f.id])))
  if (targets.every((g) => own.has(g.faceId ?? ''))) return undefined
  const goes = goingWith(targets, catalog)
  const all = catalog.disciplines.flatMap((d) => (d.hidden ? [] : [{ d, its: goes(d) }]))
  const reached = Math.max(...all.map(({ its }) => its.length))
  if (reached <= targets.length / 2) return { ids: [], isClear: false, without: [] }
  const shotsOf = shotsIn(catalog)
  const shot = shotIn(file, session, catalog.disciplines)
  const cartridge = findById(catalog.cartridges, targets.find((g) => g.cartridgeId !== undefined)?.cartridgeId ?? '')
  const forIt: Fits = cartridge ? fitsOf(cartridge, catalog) : new Map()
  const ranked = all
    .filter(({ its }) => its.length === reached)
    .map(({ d, its }) => {
      const { over, full, broken } = programmeFit(d, its, catalog.faces, shotsOf)
      const at = shot.ids.indexOf(d.id)
      const near = isOwnDiscipline(d) || (shot.sessions.size === 0 && isNear(d.federation)) ? 0 : 1
      const byUser = [at < 0 ? 1 : 0, -(shot.sessions.get(d.federation) ?? 0), near]
      const bySheets = [over, -full, forIt.get(d.id)?.allowed ? 0 : 1]
      const onOther = its.filter((g) => d.targets.every((t) => t.faceId !== g.faceId)).length
      const order = [...byUser, ...bySheets, onOther, broken, at, forIt.get(d.id)?.i ?? forIt.size]
      return { d, its, over, bySheets, order }
    })
    .toSorted((a, b) => compareAll(a.order, b.order) || compareDisciplines(a.d, b.d))
  const [first] = ranked
  // of those without another target one cannot say the same
  const alike = ranked.filter(({ its }) => its.every((g) => first?.its.includes(g)))
  // not with more shots over its programme than when it was shot
  const again = alike.filter(({ d, over }) => {
    const last = shot.last.get(d.id)
    return last && over <= programmeFit(d, goingWith(last, catalog)(d), catalog.faces, shotsOf).over
  })
  // a federation that is neither near nor shot before is not named past one that is
  const isHome = (d: Discipline) => isOwnDiscipline(d) || isNear(d.federation) || shot.sessions.has(d.federation)
  const best = bestOf(again.length > 0 ? again : alike)
  const named = best && (isHome(best.d) || !alike.some((a) => isHome(a.d))) ? best : undefined
  const ids = alike.map(({ d }) => d.id)
  return {
    ids: named ? [named.d.id, ...ids.filter((id) => id !== named.d.id)] : ids,
    isClear: named !== undefined,
    without: targets.filter((g) => !first?.its.includes(g)),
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

/** What the targets of `session` say of its discipline, for its picker: the one that clearly leads to confirm, else how many there are, and all of them first in its list. Undefined while the catalogue loads, and where they say nothing. */
export function useSaidByTargets(
  session: Session,
): Pick<CatalogPickerProps, 'suggestion' | 'mark' | 'empty' | 'top'> | undefined {
  const t = useText()
  const { file } = useBook()
  const [cartridges, faces] = [useCartridges(), useTargetFaces()]
  const [disciplines, rules] = [useDisciplines(), useCartridgeRules()]
  const federations = useCatalogue()?.federations
  const { language } = t
  const suggests = useSuggestsFor()
  const of = useMemo((): OfTargets | undefined => {
    if (!cartridges || !faces || !disciplines || !rules || !federations) return undefined
    const region = regionOf(language)
    const near = new Set(federations.filter((f) => f.country === region).map((f) => f.id))
    return disciplineOfTargets(file, session, { cartridges, faces, disciplines, rules }, (f) => near.has(f))
  }, [file, session, language, cartridges, faces, disciplines, rules, federations])
  if (!of) return undefined
  const { ids, without } = of
  // one of a foreign federation is to pick, but not named
  const isClear = of.isClear && disciplines?.some((d) => d.id === ids[0] && suggests(d.federation)) === true
  if (ids.length === 0) return { suggestion: ids[0] }
  const names = without.map((g) => g.name).join(', ')
  const n = ids.length
  const title = names ? t('setup.goWithBut', { names, n }) : t('setup.goWithAll', { n })
  return {
    suggestion: isClear ? ids[0] : undefined,
    mark: markOf(names, isClear, t),
    empty: t('setup.chooseFitting', { n }),
    top: { title, ids },
  }
}
