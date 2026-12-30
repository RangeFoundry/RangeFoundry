/** What the sessions already say about the face on a photo. */
import {
  type Discipline,
  type Federation,
  faceFederations,
  faceIn,
  findById,
  isWideBore,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  ownTargetFace,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import type { Group, OwnFace } from '@rangefoundry/session-model'
import { type Catalog, disciplineOf } from './used-federations.ts'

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

/** The shots the photo is expected to show: the velocities measured for the group, else the series its discipline states for its face. A series of the whole discipline is no count for one target, nor are two stages that differ. */
export function statedShots(group: Group, disciplines: readonly Discipline[]): number | undefined {
  if (group.velocities?.length) return group.velocities.length
  const targets = findById(disciplines, group.disciplineId ?? '')?.targets.filter((t) => t.faceId === group.faceId)
  const counts = new Set(targets?.map((t) => t.seriesShots))
  return counts.size === 1 ? [...counts][0] : undefined
}

/** What a search needs to know of the catalogue and of what the sessions say. */
export interface Said {
  faces: readonly TargetFace[]
  stated: TargetFace[]
  prefer: readonly string[]
  /** All faces, the ones the most federations of the user's country shoot first, then the most of all. */
  common: string[]
  insist: boolean
  /** Ids of the faces on which the holes may be those of a musket or a shotgun. */
  wide: string[]
  shots: number | undefined
}

/** The ids of the faces that only muskets and shotguns shoot; of all where the discipline of `group` is one for these. */
function wideFaces(group: Group, catalog: Catalog): string[] {
  const own = disciplineOf(group, catalog)
  const isWide = ({ id }: TargetFace) => {
    const uses = catalog.disciplines.filter((d) => d.targets.some((t) => t.faceId === id))
    return uses.length > 0 && uses.every(isWideBore)
  }
  return catalog.faces.filter((f) => (own ? isWideBore(own) : isWide(f))).map((f) => f.id)
}

/** The records of a list; none when it does not load, as the photo can be searched without them. */
const ifLoaded = <T>(records: Promise<readonly T[]>) =>
  records.catch((e: unknown): T[] => {
    console.error(e)
    return []
  })

/** `own` are the targets the user entered; `before` is the face of the target before in the session; `favourites` are face ids; `chosen`: the user chose the group's face with the photo in view; the faces are named in `language`. */
export async function loadSaid(from: {
  group: Group
  own?: readonly OwnFace[] | undefined
  before?: string | undefined
  favourites: readonly string[]
  chosen: boolean
  region: string | undefined
  language: string
}): Promise<Said> {
  const [known, disciplines, federations] = await Promise.all([
    loadTargetFaces(),
    ifLoaded(loadDisciplines()),
    ifLoaded(loadFederations()),
  ])
  // one the user edited or deleted since is only looked for where the group has it
  const own = from.own?.filter((f) => !f.retired || f.id === from.group.faceId) ?? []
  const faces = [...known.map((f) => faceIn(f, from.language)), ...own.map(ownTargetFace)]
  const catalog = { faces, disciplines }
  return {
    faces,
    stated: statedFaces(from.group, catalog),
    // they only order faces that look the same: the photo tells its face
    prefer: [...(from.before === undefined ? [] : [from.before]), ...from.favourites],
    // of two that as many shoot the one with more rings: its shots outside those of the other count
    common: offeredFaces(
      faces.toSorted((a, b) => b.rings.length - a.rings.length),
      [],
      { disciplines, federations, region: from.region },
    ).map((f) => f.id),
    insist: from.chosen,
    wide: wideFaces(from.group, catalog),
    shots: statedShots(from.group, disciplines),
  }
}
