/** Which discipline a session was, as all its targets together say. */
import {
  compareDisciplines,
  type Discipline,
  disciplinesFor,
  type FitCatalog,
  findById,
} from '@rangefoundry/range-catalog'
import { type CatalogPickerProps, useText } from '@rangefoundry/range-ui'
import { disciplinesIn, type Group, newestFirst, type Session, type ShotbookFile } from '@rangefoundry/session-model'
import { statsOf } from '@rangefoundry/session-stats'
import { addEnglish, enTargets } from '@rangefoundry/shotbook-texts'
import { useMemo } from 'react'
import { useBook } from './book.tsx'
import { regionOf, useCartridgeRules, useCartridges, useCatalogue, useDisciplines, useTargetFaces } from './catalog.ts'
import { goingWith, targetsOf } from './suggestions.ts'

addEnglish(enTargets)

/** What the targets of a session say of its discipline. */
export interface OfTargets {
  /** The disciplines that go with the most of them, the likeliest first; none where no discipline goes with more than half. */
  ids: string[]
  /** Whether the first is likelier than all others by more than the order of a list. */
  isClear: boolean
  /** The targets that these do not go with. */
  without: Group[]
}

/** What the other sessions of `file` were: the disciplines, the last one first, and in how many sessions each federation was shot. */
function shotIn(file: ShotbookFile, session: Session, disciplines: readonly Discipline[]) {
  const before = newestFirst(file).flatMap((s) => (s.id === session.id ? [] : [disciplinesIn(s)]))
  const federationOf = new Map(disciplines.map((d) => [d.id, d.federation]))
  const sessions = new Map<string, number>()
  for (const ids of before)
    for (const f of new Set(ids.flatMap((id) => federationOf.get(id) ?? [])))
      sessions.set(f, (sessions.get(f) ?? 0) + 1)
  return { ids: [...new Set(before.flat())], sessions }
}

/** How the targets stand against the programme of `d`: the faces with more shots than it has, those with just as many, and the targets that hold no whole series. `goes` gives those on a face of it, `shotsOf` how many shots one has. */
function programmeFit(d: Discipline, goes: (d: Discipline) => Group[], shotsOf: (g: Group) => number) {
  let [over, full, broken] = [0, 0, 0]
  for (const [, all] of Map.groupBy(d.targets, (t) => t.faceId)) {
    // of a choice of distance on one face only one is shot
    const stages = all.filter((t) => t.choice === all[0]?.choice)
    const shots = goes({ ...d, targets: stages, earlier: [] }).map(shotsOf)
    const fired = shots.reduce((a, b) => a + b, 0)
    const programme = stages.reduce((n, t) => n + (t.shots ?? Number.NaN), 0)
    const series = stages[0]?.seriesShots ?? d.seriesShots ?? 1
    if (fired > programme) over++
    if (fired === programme) full++
    broken += shots.filter((n) => n % series > 0).length
  }
  return { over, full, broken }
}

/** The first difference of two lists of numbers, the lower one first. */
const compareAll = (a: readonly number[], b: readonly number[]) =>
  a.map((n, i) => n - (b[i] ?? 0)).find((n) => n !== 0) ?? 0

/** What the targets of `session` say of its discipline: one that goes with all of them, else with the most, never by the face of the most alone. Shot before comes first, then the federation shot most, or without any one that `isNear`, then what its programme has and which cartridge its rules allow. That a federation is near, or a face is only like that of the discipline, makes none clearly the likeliest. Undefined where none has a face the user has set, and once a discipline is set. */
export function disciplineOfTargets(
  file: ShotbookFile,
  session: Session,
  catalog: FitCatalog,
  isNear: (federation: string) => boolean,
): OfTargets | undefined {
  const targets = targetsOf(session)
  if (targets.length === 0) return undefined
  const goes = goingWith(targets, catalog)
  const all = catalog.disciplines.flatMap((d) => (d.hidden ? [] : [{ d, its: goes(d) }]))
  const reached = Math.max(...all.map(({ its }) => its.length))
  if (reached <= targets.length / 2) return { ids: [], isClear: false, without: [] }
  const shots = new Map(targets.map((g) => [g, statsOf(g, catalog).shotCount]))
  const shot = shotIn(file, session, catalog.disciplines)
  const cartridge = findById(catalog.cartridges, targets.find((g) => g.cartridgeId !== undefined)?.cartridgeId ?? '')
  const forIt = new Map(cartridge && disciplinesFor(cartridge, catalog).map((f, i) => [f.discipline.id, { ...f, i }]))
  const ranked = all
    .filter(({ its }) => its.length === reached)
    .map(({ d, its }) => {
      const { over, full, broken } = programmeFit(d, goes, (g) => shots.get(g) ?? 0)
      const at = shot.ids.indexOf(d.id)
      const near = shot.sessions.size === 0 && isNear(d.federation) ? 0 : 1
      const byUser = [at < 0 ? 1 : 0, -(shot.sessions.get(d.federation) ?? 0)]
      const bySheets = [over, -full, forIt.get(d.id)?.allowed ? 0 : 1]
      const onOther = its.filter((g) => d.targets.every((t) => t.faceId !== g.faceId)).length
      const order = [...byUser, near, ...bySheets, onOther, broken, at, forIt.get(d.id)?.i ?? forIt.size]
      return { d, its, signs: [...byUser, ...bySheets], order }
    })
    .toSorted((a, b) => compareAll(a.order, b.order) || compareDisciplines(a.d, b.d))
  const [first] = ranked
  // of those without another target one cannot say the same
  const alike = ranked.filter(({ its }) => its.every((g) => first?.its.includes(g)))
  return {
    ids: alike.map(({ d }) => d.id),
    isClear: alike.slice(1).every(({ signs }) => compareAll(first?.signs ?? [], signs) < 0),
    without: targets.filter((g) => !first?.its.includes(g)),
  }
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
  const of = useMemo((): OfTargets | undefined => {
    if (!cartridges || !faces || !disciplines || !rules || !federations) return undefined
    const region = regionOf(language)
    const near = new Set(federations.filter((f) => f.country === region).map((f) => f.id))
    return disciplineOfTargets(file, session, { cartridges, faces, disciplines, rules }, (f) => near.has(f))
  }, [file, session, language, cartridges, faces, disciplines, rules, federations])
  if (!of) return undefined
  const { ids, isClear, without } = of
  if (ids.length === 0) return { suggestion: ids[0] }
  const names = without.map((g) => g.name).join(', ')
  const n = ids.length
  const title = names ? t('setup.goWithBut', { names, n }) : t('setup.goWithAll', { n })
  return {
    suggestion: isClear ? ids[0] : undefined,
    mark: names ? t('setup.from.targetsBut', { names }) : t('setup.from.targets'),
    empty: title,
    top: { title, ids },
  }
}
