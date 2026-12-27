/** What the lists filter and sort by that a record does not hold as such. */
import type { Cartridge, Discipline, Length, TargetFace } from './catalog.ts'
import { isOwnDiscipline } from './own-face.ts'

/** Where the primer is, by the C.I.P. table of the sheet; `air` for a pellet, which has none; undefined for a caseless cartridge (table XI), fired electrically. */
export function ignitionOf({ kind, sheet }: Cartridge): 'rimfire' | 'centrefire' | 'shotshell' | 'air' | undefined {
  if (kind === 'air') return 'air'
  if (!sheet || sheet.table === 'XI') return undefined
  if (sheet.table === 'V') return 'rimfire'
  return sheet.table === 'VII' ? 'shotshell' : 'centrefire'
}

/** The shapes the rings of a face have; an oval includes one with straight sides. */
export const ringShapes = ({ rings }: TargetFace): ('round' | 'oval' | 'rectangular')[] => [
  ...new Set(
    rings.map((r) => {
      if (r.shape === 'square' || r.shape === 'arch') return 'rectangular'
      return r.height ? 'oval' : 'round'
    }),
  ),
]

/** The width of the outermost ring of a face, of the sheet on a face without rings. */
export const faceWidth = ({ rings, paper }: TargetFace): Length => ({
  value: rings.length > 0 ? Math.max(...rings.map((r) => r.diameter.value)) : (paper?.width.value ?? 0),
})

/** The band of `edges` (ascending) that holds `value`, as "5-6": from the lower edge up to below the upper one; "-5" and "12-" are open. */
export function bandOf(value: number, edges: readonly number[]): string {
  const above = edges.findIndex((e) => value < e)
  const i = above < 0 ? edges.length : above
  return `${edges[i - 1] ?? ''}-${edges[i] ?? ''}`
}

/** Bands by their lower edge. */
export const compareBands = (a: string, b: string): number => Number(a.split('-')[0]) - Number(b.split('-')[0])

/** How the holes of a discipline count on its faces. */
export function scoringOf(
  { targets }: Discipline,
  faces: ReadonlyMap<string, TargetFace>,
): ('touch' | 'centre' | 'outward')[] {
  return [
    ...new Set(
      targets.flatMap(({ faceId, eventId }) => {
        const event = faces.get(faceId)?.events.find((e) => e.id === eventId)
        return event ? [event.scoring] : []
      }),
    ),
  ]
}

/** The disciplines shot on a face. */
export const disciplinesOn = (faceId: string, disciplines: readonly Discipline[]): Discipline[] =>
  disciplines.filter((d) => d.targets.some((t) => t.faceId === faceId))

/** The federations of each face by its id: its own, then those with an event or a discipline on it, the ones with the most first. A discipline of the user's own is of none. */
export function faceFederations(
  faces: readonly TargetFace[],
  disciplines: readonly Discipline[],
): ReadonlyMap<string, string[]> {
  const uses = new Map(faces.map((f) => [f.id, new Map([[f.federation, Number.POSITIVE_INFINITY]])]))
  const count = (faceId: string, federation: string) => {
    const by = uses.get(faceId)
    by?.set(federation, (by.get(federation) ?? 0) + 1)
  }
  for (const f of faces) for (const { federation } of f.events) if (federation) count(f.id, federation)
  for (const d of disciplines)
    if (!isOwnDiscipline(d)) for (const faceId of new Set(d.targets.map((t) => t.faceId))) count(faceId, d.federation)
  return new Map([...uses].map(([id, by]) => [id, [...by].toSorted((a, b) => b[1] - a[1]).map(([f]) => f)]))
}

/** A distance as its rule book states it: one that is no whole number of yards is in feet; the record holds mm. */
export function distanceText({ value, unit }: Discipline['distance']): string {
  if (unit !== 'yd') return `${Math.round(value / 1000)} ${unit}`
  const feet = Math.round(value / 304.8)
  return feet % 3 === 0 ? `${feet / 3} yd` : `${feet} ft`
}

const isWhole = (x: number) => Math.abs(x - Math.round(x)) < 0.001

/** The distance of a stage of an own discipline, `value` in mm, in yards where it is a whole number of them and not of metres. */
export const ownDistance = (value: number): Discipline['distance'] => ({
  value,
  unit: !isWhole(value / 1000) && isWhole(value / 914.4) ? 'yd' : 'm',
})

/** The distances a discipline is found under: one stated as "50 m/yd" under 50 m and under 50 yd, an own one under that of each stage. */
export const distancesOf = (d: Discipline): string[] => {
  const { distance, targets } = d
  if (isOwnDiscipline(d))
    return [...new Set(targets.map((t) => distanceText(ownDistance((t.distance ?? distance).value))))]
  const text = distanceText(distance)
  return distance.unit === 'm/yd' ? [text.replace('/yd', ''), text.replace('m/', '')] : [text]
}

/** `face` under its name in `language`, or its usual one where there is none; it is found by all of them. */
export const faceIn = (face: TargetFace, language: string): TargetFace =>
  face.names
    ? {
        ...face,
        name: face.names[language] ?? face.name,
        aliases: [face.name, ...(face.aliases ?? []), ...Object.values(face.names)],
      }
    : face

/** `face` with the short name of its federation, which tells apart those of one name; "issf" finds it too. */
export const faceChoice = (
  face: TargetFace,
  federation: string,
): TargetFace & { abbreviation: string; detail: string } => ({
  ...face,
  abbreviation: federation,
  detail: federation,
})

/** A discipline as lists and pickers show and search it. */
export interface DisciplineChoice {
  id: string
  name: string
  own?: true
  number?: string
  aliases: string[]
  detail: string
}

/** `d` with its federation, distance and number, which tell apart those of one name; "issf 300m" finds it too. */
export function disciplineChoice(d: Discipline, federation: string): DisciplineChoice {
  const distance = isOwnDiscipline(d) ? distancesOf(d).join(', ') : distanceText(d.distance)
  return {
    id: d.id,
    name: d.name,
    ...(isOwnDiscipline(d) && { own: true }),
    ...(d.number !== undefined && { number: d.number }),
    aliases: [`${federation} ${d.name} ${distance}`],
    detail: [federation, distance, d.number].filter(Boolean).join(' · '),
  }
}
