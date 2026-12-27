/** Target faces a user enters by hand: round rings around one centre. Their lengths are in m, as a session file holds them. */
import type { Discipline, TargetFace } from './catalog.ts'

export interface RoundFace {
  id: string
  name: string
  /** From the outermost in; `white` for a white zone inside the black. */
  rings: readonly { value: number; diameter: number; white?: boolean }[]
  /** Its diameter. */
  innerTen?: number
  blackDiameter: number
  paper?: { width: number; height: number }
}

/** What stands for the federation of a face or a discipline the user entered. */
export const ownFederation = 'own'

export const isOwnFace = ({ federation }: Pick<TargetFace, 'federation'>): boolean => federation === ownFederation

export const isOwnDiscipline = ({ federation }: Pick<Discipline, 'federation'>): boolean => federation === ownFederation

/** `m` in mm, without the noise of the factor. */
const length = (m: number) => ({ value: Number((m * 1000).toFixed(6)) })

/** `face` as a record like those of the catalogue. No event is shot on it, so a hole counts by the ring it touches. */
export const ownTargetFace = ({ id, name, rings, innerTen, blackDiameter, paper }: RoundFace): TargetFace => ({
  id,
  name,
  federation: ownFederation,
  rings: rings.map(({ value, diameter, white }) => ({
    value,
    diameter: length(diameter),
    // a zone without a fill would show that of the zone around it
    ...(length(diameter).value <= length(blackDiameter).value && { fill: white ? 'white' : 'black' }),
  })),
  ...(innerTen !== undefined && { innerTen: { diameter: length(innerTen) } }),
  blackDiameter: length(blackDiameter),
  ...(paper && { paper: { width: length(paper.width), height: length(paper.height) } }),
  events: [],
})
