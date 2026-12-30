/** What the sessions already say about the face on a photo. */
import {
  type Discipline,
  faceIn,
  findById,
  isWideBore,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  ownTargetFace,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import type { Group, OwnFace } from '@rangefoundry/session-model'
import { offeredFaces, statedFaces } from '../alike-faces.ts'
import { bulletOf } from './use-photo.ts'
import { type Catalog, disciplineOf } from './used-federations.ts'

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
  /** The bullet of the cartridge the session says, m: it tells apart faces that look the same but differ in size. */
  bullet?: number | undefined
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

/** `own` are the targets the user entered; `before` is the face of the target before in the session, `cartridgeId` the cartridge it says; `favourites` are face ids; `chosen`: the user chose the group's face with the photo in view; the faces are named in `language`. */
export async function loadSaid(from: {
  group: Group
  own?: readonly OwnFace[] | undefined
  before?: string | undefined
  cartridgeId?: string | undefined
  favourites: readonly string[]
  chosen: boolean
  region: string | undefined
  language: string
}): Promise<Said> {
  const [known, cartridges, disciplines, federations] = await Promise.all([
    loadTargetFaces(),
    from.cartridgeId === undefined ? [] : ifLoaded(loadCartridges()),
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
    bullet: bulletOf(findById(cartridges, from.cartridgeId ?? '')),
    shots: statedShots(from.group, disciplines),
  }
}
