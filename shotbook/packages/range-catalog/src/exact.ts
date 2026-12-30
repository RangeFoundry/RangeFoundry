/** What stands now for an entry that stood for several disciplines at once. */
import type { Discipline } from './catalog.ts'

/** The entries that `id`, one that is hidden, stood for: offered ones with a number of its own, shot on its faces by the same rings. */
export function exactFor(id: string | undefined, disciplines: readonly Discipline[]): Discipline[] {
  const old = disciplines.find((d) => d.id === id)
  if (!old?.hidden || old.number === undefined) return []
  const numbers = old.number.split('/')
  return disciplines.filter(
    (d) =>
      !d.hidden &&
      d.federation === old.federation &&
      d.number !== undefined &&
      numbers.includes(d.number) &&
      old.targets.every((t) => d.targets.some((o) => o.faceId === t.faceId && o.eventId === t.eventId)),
  )
}
