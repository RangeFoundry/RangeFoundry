/** The faces that look the same on a photo, and the order to offer them in; apart from the photo screen, as that of a saved group lists them too. */
import {
  type Discipline,
  type Federation,
  faceFederations,
  findById,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import { type ChoiceSection, useText } from '@rangefoundry/range-ui'
import type { Group } from '@rangefoundry/session-model'
import { useFavourites } from './CartridgePicker.tsx'
import { regionOf, useCatalogue } from './catalog.ts'
import { type Catalog, disciplineOf } from './photo/used-federations.ts'

/** The faces the user has said were shot: the group's, else those of its discipline. */
export function statedFaces(group: Group, catalog: Catalog): TargetFace[] {
  const own = catalog.faces.filter((f) => f.id === group.faceId)
  if (own.length > 0) return own
  const ids = disciplineOf(group, catalog)?.targets.map((t) => t.faceId)
  return catalog.faces.filter((f) => ids?.includes(f.id))
}

/** What tells how widely a face is shot: `region` is the user's country. */
interface Uses {
  disciplines: readonly Discipline[]
  federations: readonly Federation[]
  region: string | undefined
}

const rare = (f: TargetFace) => Number(f.photoSearch === false)

/** The rings of a face with their sizes: faces with the same ones score a shot alike. */
const ringsOf = (f: TargetFace | undefined) => f?.rings.map((r) => `${r.value}:${r.diameter.value}`).join(' ')

/** `faces` in the order to offer them: those with the very rings of the `seen` one, then those of the ids in `likely`, then those with a black area as large as that of the seen one, then the common ones, which the most federations of the user's country shoot, then the most of all, and last those kept out of the photo search. */
export function offeredFaces(
  faces: readonly TargetFace[],
  likely: readonly string[],
  { disciplines, federations, region }: Uses,
  seen?: TargetFace,
): TargetFace[] {
  const uses = faceFederations(faces, disciplines)
  const place = ({ id }: TargetFace) => (likely.includes(id) ? likely.indexOf(id) : likely.length)
  const home = new Set(federations.filter((f) => f.country === region).map((f) => f.id))
  const use = ({ id }: TargetFace) => uses.get(id)?.length ?? 0
  const homeUse = ({ id }: TargetFace) => uses.get(id)?.filter((f) => home.has(f)).length ?? 0
  const other = (f: TargetFace) => Number(f.blackDiameter.value !== seen?.blackDiameter.value)
  const differs = (f: TargetFace) => Number(ringsOf(f) !== ringsOf(seen))
  return faces.toSorted(
    (a, b) =>
      differs(a) - differs(b) ||
      place(a) - place(b) ||
      rare(a) - rare(b) ||
      other(a) - other(b) ||
      homeUse(b) - homeUse(a) ||
      use(b) - use(a),
  )
}

/** Puts faces that look the same as `seenId` in the order to offer them for `group`: those of its discipline and the favourites first. */
export function useOfferOrder(
  group: Group,
  seenId: string | undefined,
): (faces: readonly TargetFace[]) => readonly TargetFace[] {
  const { language } = useText()
  const { favourites } = useFavourites('face')
  const catalogue = useCatalogue()
  if (!catalogue) return (faces) => faces
  const likely = [...statedFaces(group, catalogue).map((f) => f.id), ...favourites]
  const seen = findById(catalogue.faces, seenId ?? '')
  return (faces) => offeredFaces(faces, likely, { ...catalogue, region: regionOf(language) }, seen)
}

/** The rings that a photo shows of a face, as shares of its black area, the largest first. */
const lookOf = ({ rings, innerTen, blackDiameter }: TargetFace): number[] =>
  [...new Set([...rings.map((r) => r.diameter.value), ...(innerTen ? [innerTen.diameter.value] : [])])]
    .map((d) => d / blackDiameter.value)
    .filter((share) => share >= 0.15 && share !== 1)
    .toSorted((a, b) => b - a)

/** Whether two faces have the same rings but for their size, as far as the photo search tells them apart. */
function looksLike(a: TargetFace, b: TargetFace): boolean {
  const [p, q] = [lookOf(a), lookOf(b)]
  return p.length === q.length && p.every((share, i) => Math.abs(share / (q[i] ?? 0) - 1) <= 0.03)
}

/** The face of a saved `group` and those that look the same on its photo, to list first; undefined without one of these. */
export function useAlikeFaces(group: Group): ChoiceSection | undefined {
  const t = useText()
  const faces = useCatalogue()?.faces ?? []
  const own = findById(faces, group.faceId ?? '')
  const inOrder = useOfferOrder(group, own?.id)
  if (!own) return undefined
  const alike = inOrder(faces.filter((f) => f.id !== own.id && f.photoSearch !== false && looksLike(f, own)))
  return alike.length > 0 ? { title: t('photo.faces.sameRings'), ids: [own, ...alike].map((f) => f.id) } : undefined
}
