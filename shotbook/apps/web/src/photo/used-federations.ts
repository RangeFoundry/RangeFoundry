/** Whose disciplines and faces the user shot; apart from stated.ts, as the first screen loads it. */
import { type Discipline, findById, type TargetFace } from '@rangefoundry/range-catalog'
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
