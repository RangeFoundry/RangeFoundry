/** The disciplines that fit, one for each programme: many of them are classes that no target tells apart. */
import { type Discipline, type FitCatalog, findById, isOwnDiscipline } from '@rangefoundry/range-catalog'
import { stageDistances } from '@rangefoundry/session-stats'
import type { OfTargets } from './session-discipline.ts'

/** One discipline to take, or the classes of one programme to choose from. */
export interface Programme {
  /** What all its classes are called, or the first of them where they share no word. */
  name: string
  federation: string
  ids: string[]
}

/** A word without the comma after it, which makes it no other. */
const plain = (word: string | undefined): string | undefined => word?.replace(/,$/, '')

const isWord = (text: string) => /[\p{L}\p{N}]/u.test(text)

/** The words at the start that all of `names` share. */
function sharedStart(names: readonly (readonly string[])[]): string[] {
  const [first = []] = names
  const end = first.findIndex((word, i) => names.some((n) => plain(n[i]) !== plain(word)))
  return end < 0 ? [...first] : first.slice(0, end)
}

/** What `names` share at their start or their end, whichever says more; the first and "…" where that is no word. */
export function sharedName(names: readonly string[]): string {
  const words = names.map((n) => n.split(' '))
  const shared = [sharedStart(words), sharedStart(words.map((w) => w.toReversed())).toReversed()]
    // no dash at its start or end
    .map((w) => plain(w.slice(w.findIndex(isWord), w.findLastIndex(isWord) + 1).join(' ')) ?? '')
    .filter((name) => /\p{L}{3}/u.test(name))
    .toSorted((a, b) => b.length - a.length)
  return shared[0] ?? `${names[0]}, …`
}

/** What tells the programme of a discipline from another: all but its name, its number and the rules for the gun. */
function keyOf(d: Discipline, { faces, rules }: FitCatalog): string {
  if (isOwnDiscipline(d)) return d.id
  const targets = d.targets.map((t) => [t.faceId, stageDistances({ id: '', targets: [t] }, faces), t.shots, t.choice])
  const rule = rules.findIndex((r) => r.disciplines.includes(d.id))
  return JSON.stringify([d.federation, targets, d.distance, d.firearm, d.best, d.tenths, rule])
}

/** So many are offered. */
const most = 3

/** The programmes to offer of what targets say, the likeliest first: the class shot before or starred stands for its programme, and the usual one keeps a place where the photo speaks against it. None for who has set no discipline yet and starred none of these, where more fit than are offered. */
export function programmesOf(
  { ids, wasShot, usual, known }: Pick<OfTargets, 'ids' | 'wasShot' | 'usual' | 'known'>,
  catalog: FitCatalog,
): Programme[] | undefined {
  const all = ids.flatMap((id) => findById(catalog.disciplines, id) ?? [])
  const programmes = [...Map.groupBy(all, (d) => keyOf(d, catalog)).values()]
  if (!wasShot && known.length === 0 && programmes.length > most) return undefined
  const at = programmes.findIndex((p) => p.some((d) => d.id === usual))
  const kept = programmes[at]
  const offered = kept && at >= most ? [...programmes.slice(0, most - 1), kept] : programmes.slice(0, most)
  return offered.map((classes) => {
    const own = classes.find((d) => known.includes(d.id))
    const its = own ? [own] : classes
    return {
      federation: classes[0]?.federation ?? '',
      name: its.length > 1 ? sharedName(its.map((d) => d.name)) : (its[0]?.name ?? ''),
      ids: its.map((d) => d.id),
    }
  })
}
