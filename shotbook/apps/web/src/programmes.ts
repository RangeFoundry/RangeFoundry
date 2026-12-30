/** The disciplines that fit, one for each programme: many of them are classes that no target tells apart. */
import {
  type Discipline,
  distanceText,
  type Federation,
  type FitCatalog,
  findById,
  isOwnDiscipline,
} from '@rangefoundry/range-catalog'
import { stageDistances } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { OfTargets } from './session-discipline.ts'

/** One discipline to take, or the classes of one programme to choose from. */
export interface Programme {
  /** What all its classes are called, without a distance that all on offer share. */
  name: string
  federation: string
  ids: string[]
}

/** A word without the comma and the space after it, which make it no other. */
const plain = (word: string | undefined): string | undefined => word?.trimEnd().replace(/,$/, '')

const isWord = (text: string) => /[\p{L}\p{N}]/u.test(text)

/** The words at the start that all of `names` share. */
function sharedStart(names: readonly (readonly string[])[]): string[] {
  const [first = []] = names
  const end = first.findIndex((word, i) => names.some((n) => plain(n[i]) !== plain(word)))
  return end < 0 ? [...first] : first.slice(0, end)
}

/** What `names` share at their start or their end, whichever says more; undefined where that is no word. */
export function sharedName(names: readonly string[]): string | undefined {
  // "AV/Terra" and "AV/Appoggio" start alike
  const starts = names.map((n) => n.split(/(?<= )|(?=\/)/))
  const ends = names.map((n) => n.split(/(?<= )/).toReversed())
  return (
    [sharedStart(starts), sharedStart(ends).toReversed()]
      // no dash at its start or end
      .map((w) => plain(w.slice(w.findIndex(isWord), w.findLastIndex(isWord) + 1).join('')) ?? '')
      .filter((name) => /\p{L}{3}/u.test(name))
      .toSorted((a, b) => b.length - a.length)
      .at(0)
  )
}

/** `name` without the `distance` that stands beside it already: "KK-Sportgewehr, 3x20". */
export const withoutDistance = (name: string, { distance }: Discipline): string =>
  name
    .replace(new RegExp(`(?<![\\d.,])${distance.value / 1000}\\s?m\\b`, 'u'), '')
    .replace('  ', ' ')
    .replace(' ,', ',')
    .replace(/^,|,$/, '')
    .trim()

/** What tells the programme of a discipline from another: all but its name, its number and the rules for the gun. */
function keyOf(d: Discipline, { faces, rules }: FitCatalog): string {
  if (isOwnDiscipline(d)) return d.id
  const targets = d.targets.map((t) => {
    const series = t.seriesShots ?? d.seriesShots ?? 1
    return [t.faceId, stageDistances({ id: '', targets: [t] }, faces), t.shots, series, t.choice]
  })
  const rule = rules.findIndex((r) => r.disciplines.includes(d.id))
  return JSON.stringify([d.federation, targets, d.distance, d.firearm, d.best, d.tenths, rule])
}

/** What `classes` are called together; undefined where they share no word. */
const nameOf = (classes: readonly Discipline[]): string | undefined =>
  classes.length > 1 ? sharedName(classes.map((d) => d.name)) : classes[0]?.name

/** So many are offered. */
const most = 3

/** The programmes to offer of what targets say, the likeliest first: the class shot before or starred stands for its programme, and the usual one keeps a place where the photo speaks against it. None for who has set no discipline yet and starred none of these, where more fit than are offered. */
export function programmesOf(
  { ids, wasShot, usual, known }: Pick<OfTargets, 'ids' | 'wasShot' | 'usual' | 'known'>,
  catalog: FitCatalog,
): Programme[] | undefined {
  const all = ids.flatMap((id) => findById(catalog.disciplines, id) ?? [])
  // one looks for its own name: those that share no word stay apart
  const apart = [...Map.groupBy(all, (d) => keyOf(d, catalog)).values()].filter((p) => nameOf(p) === undefined).flat()
  const programmes = [...Map.groupBy(all, (d) => (apart.includes(d) ? d.id : keyOf(d, catalog))).values()]
  if (!wasShot && known.length === 0 && programmes.length > most) return undefined
  const at = programmes.findIndex((p) => p.some((d) => d.id === usual))
  const kept = programmes[at]
  const offered = kept && at >= most ? [...programmes.slice(0, most - 1), kept] : programmes.slice(0, most)
  const isAt = new Set(offered.flatMap(([d]) => d?.distance.value ?? [])).size === 1
  return offered.map((classes) => {
    const own = classes.find((d) => known.includes(d.id))
    const its = own ? [own] : classes
    const [first] = its
    const name = nameOf(its) ?? ''
    return {
      federation: first?.federation ?? '',
      name: first && isAt ? withoutDistance(name, first) : name,
      ids: its.map((d) => d.id),
    }
  })
}

/** The shots of the programme of `d`, of a choice those of the first; undefined where one stage does not say. */
function shotsOf({ targets }: Discipline): number | undefined {
  const its = targets.filter((t) => t.choice === targets[0]?.choice)
  const n = its.reduce((sum, t) => sum + (t.shots ?? Number.NaN), 0)
  return n > 0 ? n : undefined
}

/** `offered` with what tells those of the same name apart: whose they are, else their distance, else their shots, else their numbers. */
export function tellApart(
  offered: readonly Programme[],
  catalog: { disciplines: readonly Discipline[]; federations: readonly Federation[] },
  t: Translate,
): Programme[] {
  const its = (p: Programme) => p.ids.flatMap((id) => findById(catalog.disciplines, id) ?? [])
  const parts: ((p: Programme) => string | undefined)[] = [
    (p) => findById(catalog.federations, p.federation)?.abbreviation,
    (p) => its(p).map((d) => distanceText(d.distance))[0],
    (p) => {
      const n = its(p).map(shotsOf)[0]
      return n === undefined ? undefined : t('count.shots', { n })
    },
    (p) => {
      const [first, ...others] = new Set(its(p).flatMap((d) => d.number ?? []))
      return others.length > 1 ? `${first}, …` : [first, ...others].join(', ')
    },
  ]
  return parts.reduce<Programme[]>(
    (all, part) =>
      all.map((p) => {
        const said = part(p)
        const isTold = all.some((o) => o.name === p.name && part(o) !== said)
        return said && isTold ? { ...p, name: `${p.name} · ${said}` } : p
      }),
    [...offered],
  )
}
