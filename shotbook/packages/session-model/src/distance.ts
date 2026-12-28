/** The setup a session says for all: its distance, which its targets follow unless they have their own, and what its next target is offered. */
import type { Group, Session } from './model.ts'
import { type Setup, withGroupSetup, withSetup } from './setup.ts'

/** The value of `key` that most of `groups` have. */
function mostUsed<K extends keyof Setup>(groups: readonly Group[], key: K): NonNullable<Setup[K]> | undefined {
  const by = Map.groupBy(
    groups.flatMap((g: Setup) => g[key] ?? []),
    (value) => value,
  )
  return [...by.values()].toSorted((a, b) => b.length - a.length)[0]?.[0]
}

/** How far away `session` is shot, m: what it says, else what most of its groups have. */
export const distanceOf = ({ distance, groups }: Session): Setup['distance'] => distance ?? mostUsed(groups, 'distance')

/** The cartridge or the weapon of `session`: what most of its groups have, none where more of them have none; without a group what it offers the first one. What it says itself is that of the last group. */
export function sharedOf(session: Session, key: 'cartridgeId' | 'weaponId'): string | undefined {
  const { groups } = session
  if (groups.length === 0) return session[key]
  const most = mostUsed(groups, key)
  const countOf = (value: string | undefined) => groups.filter((g) => g[key] === value).length
  return countOf(undefined) > countOf(most) ? undefined : most
}

type SharedKey = 'cartridgeId' | 'weaponId' | 'distance'

/** Whether a group goes with the session in `key`: in `opened` it has the value of that, or none. */
function follows(opened: Session, key: SharedKey): (group: Group) => boolean {
  const was = key === 'distance' ? distanceOf(opened) : sharedOf(opened, key)
  return (group) => {
    const { [key]: value } = opened.groups.find((g) => g.id === group.id) ?? group
    return value === undefined || value === was
  }
}

/** `session` with only the groups that went with it in `key` when it was `opened`: what they share stays that of the session once it is cleared, when another value is left alone. */
export const followingIn = (session: Session, opened: Session, key: SharedKey): Session => ({
  ...session,
  groups: session.groups.filter(follows(opened, key)),
})

/** `session` with this cartridge or weapon, and all its groups but those that have one of their own, or had when it was `opened`. */
export function withShared(
  session: Session,
  key: 'cartridgeId' | 'weaponId',
  value: string | undefined,
  opened: Session = session,
): Session {
  const goesWith = follows(opened, key)
  return {
    ...withSetup(session, { [key]: value }),
    groups: session.groups.map((g) => (goesWith(g) ? withGroupSetup(g, { [key]: value }) : g)),
  }
}

/** `session` at the `distance`, with all its groups but those that have one of their own, or had when it was `opened`, or were shot at `several`. */
export function withDistance(
  session: Session,
  distance: Setup['distance'],
  several: (group: Group) => boolean = () => false,
  opened: Session = session,
): Session {
  const goesWith = follows(opened, 'distance')
  return {
    ...withSetup(session, { distance }),
    groups: session.groups.map((g) => (goesWith(g) && !several(g) ? withGroupSetup(g, { distance }) : g)),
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
