/** Whose disciplines and faces the user shot; apart from stated.ts, as the first screen loads it. */
import { type Discipline, type Federation, findById, ownFederation, type TargetFace } from '@rangefoundry/range-catalog'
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

/** Gives whether a discipline of a federation may be suggested to this user: their own, one of their country, an international one, or of a federation whose discipline they shot. A face alone is no such sign, as the photo suggests it. */
export function suggestsFor(
  file: ShotbookFile,
  catalog: Catalog & { federations: readonly Federation[] },
  region: string | undefined,
): (federation: string) => boolean {
  const near = new Set([
    ownFederation,
    ...catalog.federations.flatMap((f) => (f.country === region || f.country === 'international' ? [f.id] : [])),
    ...recent(file, (s) => [...s.groups, s].map((x) => disciplineOf(x, catalog)?.federation)),
  ])
  return (federation) => near.has(federation)
}

/** A federation and how near it is to the user: 0 they shot by it, 1 it is of their country, 2 international, 3 any other. */
export interface FederationPlace {
  id: string
  near: number
}

/** All federations in the order for this user: the nearest first; those they shot by with the last one first, the others with the members of the ISSF first, then the one with the most disciplines. */
export function federationsFirst(
  file: ShotbookFile,
  catalog: Catalog & { federations: readonly Federation[] },
  region: string | undefined,
): FederationPlace[] {
  const size = Map.groupBy(catalog.disciplines, (d) => d.federation)
  const nearOf = ({ country }: Federation) => [region, 'international', country].indexOf(country) + 1
  const used = usedFederations(file, catalog)
  const others = catalog.federations
    .filter((f) => !used.includes(f.id))
    .toSorted(
      (a, b) =>
        nearOf(a) - nearOf(b) ||
        Number(b.issf ?? false) - Number(a.issf ?? false) ||
        (size.get(b.id)?.length ?? 0) - (size.get(a.id)?.length ?? 0),
    )
  return [...used.map((id) => ({ id, near: 0 })), ...others.map((f) => ({ id: f.id, near: nearOf(f) }))]
}
