/** The setup a session says for all: its distance, which its targets follow unless they have their own, and what its next target is offered. */
import type { Group, Session } from './model.ts'
import { partOf, placeKeys, plainText, type Setup, type SetupChange, withGroupSetup, withSetup } from './setup.ts'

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

/** What a session shares with its groups by an id, or in words. */
type SharedId = 'cartridgeId' | 'weaponId' | 'ammunitionId' | 'position' | 'rest'

/** The cartridge, the weapon, the ammunition, the position or the rest of `session`: what most of its groups have, none where more of them have none; without a group what it offers the first one. What it says itself is that of the last group. */
export function sharedOf(session: Session, key: SharedId | 'lot'): string | undefined {
  const { groups } = session
  if (groups.length === 0) return session[key]
  const most = mostUsed(groups, key)
  const countOf = (value: string | undefined) => groups.filter((g) => g[key] === value).length
  return countOf(undefined) > countOf(most) ? undefined : most
}

type SharedKey = SharedId | 'distance'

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

/** `session` with this cartridge, weapon, ammunition, position or rest, and all its groups but those that have one of their own, or had when it was `opened`. */
export function withShared(
  session: Session,
  key: SharedId,
  value: string | undefined,
  opened: Session = session,
): Session {
  const goesWith = follows(opened, key)
  return {
    ...withSetup(session, { [key]: value }),
    groups: session.groups.map((g) => (goesWith(g) ? withGroupSetup(g, { [key]: value }) : g)),
  }
}

/** The ammunition of `session`, and the groups that take its lot: those that went with it when it was `opened`, and had no other lot of it then. */
function takingLot(session: Session, opened: Session): { ammunitionId: string | undefined; groups: Group[] } {
  const going = followingIn(session, opened, 'ammunitionId')
  const ammunitionId = sharedOf(going, 'ammunitionId')
  const before = opened.groups.filter((g) => g.ammunitionId === ammunitionId)
  const shared = sharedOf({ ...opened, groups: before }, 'lot')
  const hadOwn = (id: string) =>
    before.some((g) => g.id === id && g.lot !== undefined && plainText(g.lot) !== plainText(shared))
  return { ammunitionId, groups: going.groups.filter((g) => g.ammunitionId === ammunitionId && !hadOwn(g.id)) }
}

/** The ammunition that `session` has for all its groups, and its lot, by those that went with it when it was `opened`. */
export function sharedAmmunition(
  session: Session,
  opened: Session = session,
): { ammunitionId: string | undefined; lot: string | undefined } {
  const { ammunitionId, groups } = takingLot(session, opened)
  return { ammunitionId, lot: sharedOf({ ...session, groups }, 'lot') }
}

/** `session` with the lot of `values` where it has their ammunition, and all its groups with that but those that have another lot, or had when it was `opened`. */
export function withLot(session: Session, values: SetupChange, opened: Session = session): Session {
  const { ammunitionId, groups } = takingLot(session, opened)
  if (ammunitionId === undefined || ammunitionId !== values.ammunitionId) return session
  return {
    ...(session.ammunitionId === ammunitionId ? withSetup(session, partOf(values, ['ammunitionId'])) : session),
    groups: session.groups.map((g) => (groups.includes(g) ? withGroupSetup(g, partOf(values, ['ammunitionId'])) : g)),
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
const nextKeys = ['cartridgeId', 'disciplineId', 'weaponId', 'ammunitionId'] as const

/** `after`, where its last group was just given another setup than in `before`, with that as its own setup: it is offered to the next group. A value the group does not have stays on offer, unless it is that of a group before it; one taken away there stays too. Its distance is that of the session, as {@link withDistance} says. */
export function withNextSetup(before: Session, after: Session): Session {
  const [was, now] = [before.groups.at(-1), after.groups.at(-1)]
  if (!was || !now || was.id !== now.id) return after
  // a lot typed letter by letter is taken away again too
  const isOtherLot = now.ammunitionId !== undefined && now.lot !== was.lot
  const place = placeKeys.filter((key) => now[key] !== was[key])
  const isGiven = (['distance', ...nextKeys] as const).some((key) => now[key] !== undefined && was[key] !== now[key])
  if (!isGiven && !isOtherLot) {
    return place.length === 0 ? after : withSetup(after, Object.fromEntries(place.map((key) => [key, now[key]])))
  }
  const isOfAnother = (key: (typeof nextKeys)[number]) => after.groups.some((g) => g !== now && g[key] === after[key])
  const values = nextKeys.map((key) => [key, now[key] ?? (isOfAnother(key) ? undefined : after[key])])
  const { lot } = now.ammunitionId === undefined ? after : now
  return withSetup(after, {
    ...Object.fromEntries([...values, ...place.map((key) => [key, now[key]] as const)]),
    lot,
    distance: distanceAfter(before, after),
  })
}

/** What one group was given that the others of its session may take over too. */
export interface Given {
  groupId: string
  /** The session before: what goes with it there takes the values over. */
  before: Session
  values: Pick<Setup, SharedKey | 'lot'>
}

const givenKeys = ['cartridgeId', 'weaponId', 'ammunitionId', 'distance'] as const

/** The cartridge, the weapon, the ammunition and the distance that the group `groupId` got from `before` to `after`; undefined without a new one. */
export function givenIn(before: Session, after: Session, groupId: string): Given | undefined {
  const [was, now] = [before, after].map((s) => s.groups.find((g) => g.id === groupId))
  if (!was || !now) return undefined
  const keys = givenKeys.filter((key) => now[key] !== undefined && now[key] !== was[key])
  const values = Object.fromEntries(keys.map((key) => [key, now[key]]))
  return keys.length > 0 ? { groupId, before, values } : undefined
}

/** `group` with what of `given` it lacks, or had as the session did; its own values stay, and so does the distance of one shot at `several`. */
function withGiven(group: Group, { groupId, before, values }: Given, several: boolean): Group {
  if (group.id === groupId) return group
  const keys = givenKeys.filter(
    (key) =>
      values[key] !== undefined &&
      values[key] !== group[key] &&
      follows(before, key)(group) &&
      !(key === 'distance' && several),
  )
  if (keys.length === 0) return group
  return withGroupSetup(group, partOf(values, keys))
}

/** `values` with the lot that `group` has of the ammunition among them: it is typed after that is chosen. */
export const withLotOf = (group: Group, values: Given['values']): Given['values'] =>
  withSetup({}, { ...values, lot: group.lot })

/** `session` with `given` for its other groups too, and how many of them that changes: none once the first one has another value again. */
export function withOthers(
  session: Session,
  asked: Given,
  several: (group: Group) => boolean = () => false,
): { session: Session; n: number } {
  const first = session.groups.find((g) => g.id === asked.groupId)
  if (!first || givenKeys.some((key) => key in asked.values && first[key] !== asked.values[key]))
    return { session, n: 0 }
  const given = { ...asked, values: withLotOf(first, asked.values) }
  const groups = session.groups.map((g) => withGiven(g, given, several(g)))
  const n = groups.filter((g, i) => g !== session.groups[i]).length
  const { distance, ...offered } = given.values
  // the session is no longer shot at a distance that none of its groups has
  const isGone = groups.every((g) => g.distance !== session.distance)
  const after = withSetup(session, { ...offered, ...(distance !== undefined && isGone && { distance }) })
  return { session: { ...after, groups }, n }
}
