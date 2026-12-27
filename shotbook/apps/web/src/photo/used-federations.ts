/** Whose disciplines and faces the user shot; apart from stated.ts, as the first screen loads it. */
import { type Discipline, type Federation, findById, type TargetFace } from '@rangefoundry/range-catalog'
import { recent, type Setup, type ShotbookFile } from '@rangefoundry/session-model'

export interface Catalog {
  faces: readonly TargetFace[]
  disciplines: readonly Discipline[]
}

export const disciplineOf = ({ disciplineId }: Setup, { disciplines }: Catalog): Discipline | undefined =>
  disciplineId === undefined ? undefined : findById(disciplines, disciplineId)

/** Ids of the federations whose disciplines and faces the user shot, the last ones first. */
export const usedFederations = (file: ShotbookFile, catalog: Catalog): string[] =>
  recent(file, (s) => [
    ...[...s.groups, s].map((x) => disciplineOf(x, catalog)?.federation),
    ...s.groups.map((g) => catalog.faces.find((f) => f.id === g.faceId)?.federation),
  ])

/** Ids of all federations in the order for this user: those they shot by, the last one first, then those of their country, then the international ones, then the rest; within each the one with the most disciplines first. */
export function federationsFirst(
  file: ShotbookFile,
  catalog: Catalog & { federations: readonly Federation[] },
  region: string | undefined,
): string[] {
  const size = Map.groupBy(catalog.disciplines, (d) => d.federation)
  const farOf = ({ country }: Federation) => [region, 'international', country].indexOf(country)
  const others = catalog.federations.toSorted(
    (a, b) => farOf(a) - farOf(b) || (size.get(b.id)?.length ?? 0) - (size.get(a.id)?.length ?? 0),
  )
  return [...new Set([...usedFederations(file, catalog), ...others.map((f) => f.id)])]
}
