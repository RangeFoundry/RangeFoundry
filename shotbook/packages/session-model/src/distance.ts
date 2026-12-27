/** The setup a session says for all: its distance, which its targets follow unless they have their own, and what its next target is offered. */
import type { Group, Session } from './model.ts'
import { type Setup, withGroupSetup, withSetup } from './setup.ts'

/** How far away `session` is shot, m: what it says, else what most of its groups have. */
export function distanceOf({ distance, groups }: Session): Setup['distance'] {
  if (distance !== undefined) return distance
  const by = Map.groupBy(
    groups.flatMap((g) => g.distance ?? []),
    (m) => m,
  )
  return [...by.values()].toSorted((a, b) => b.length - a.length)[0]?.[0]
}

/** `session` at the `distance`, with all its groups but those that have one of their own or were shot at `several`. */
export function withDistance(
  session: Session,
  distance: Setup['distance'],
  several: (group: Group) => boolean = () => false,
): Session {
  const was = distanceOf(session)
  return {
    ...withSetup(session, { distance }),
    groups: session.groups.map((g) =>
      (g.distance === undefined || g.distance === was) && !several(g) ? withGroupSetup(g, { distance }) : g,
    ),
  }
}

/** The distance of `after`: another one of its last group stands for that group alone, unless it was the only one at that of the session. */
function distanceAfter(before: Session, after: Session): Setup['distance'] {
  const [was, now] = [before.groups.at(-1)?.distance, after.groups.at(-1)?.distance]
  if (now === undefined || now === was) return after.distance
  const distance = after.distance ?? distanceOf(before)
  const isAt = (s: Session) => s.groups.some((g) => g.distance === distance)
  return distance !== undefined && (isAt(after) || !isAt(before)) ? distance : now
}

/** The values the next target of a session is offered as its last one has them; the face is the one its photo shows. */
const nextKeys = ['cartridgeId', 'disciplineId', 'weaponId'] as const

/** `after`, where its last group was just given another setup than in `before`, with that as its own setup: it is offered to the next group. A value the group does not have stays on offer, unless it is that of a group before it; one taken away there stays too. Its distance is that of the session, as {@link withDistance} says. */
export function withNextSetup(before: Session, after: Session): Session {
  const [was, now] = [before.groups.at(-1), after.groups.at(-1)]
  if (!was || !now || was.id !== now.id) return after
  if (!(['distance', ...nextKeys] as const).some((key) => now[key] !== undefined && was[key] !== now[key])) return after
  const isOfAnother = (key: (typeof nextKeys)[number]) => after.groups.some((g) => g !== now && g[key] === after[key])
  const values = nextKeys.map((key) => [key, now[key] ?? (isOfAnother(key) ? undefined : after[key])])
  return withSetup(after, { ...Object.fromEntries(values), distance: distanceAfter(before, after) })
}
