/** Pure edits of the working file: each returns a new file and leaves the old one as it was. */
import { si } from '@rangefoundry/units'
import type { Group, Reading, Session, ShotbookFile } from './model.ts'

const pad = (n: number) => String(n).padStart(2, '0')

/** Today in the device's time zone, YYYY-MM-DD. */
export function today(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * A random version 4 UUID. Built from getRandomValues, because crypto.randomUUID exists only in a secure context
 * and the app may be opened over plain http on a LAN address at the range.
 */
export function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** A session of `date`, with no groups. */
export const newSession = (id: string, date: string = today()): Session => ({ id, date, groups: [] })

/** An empty group, aimed at the face centre. */
export const newGroup = (id: string, name: string): Group => ({
  id,
  name,
  aim: { x: si(0), y: si(0) },
  shots: [],
})

export const findSession = (file: ShotbookFile, id: string): Session | undefined =>
  file.sessions.find((s) => s.id === id)

/** `file` with session `id` replaced by `edit` of it; the same file when there is no such session. */
export function withSession(file: ShotbookFile, id: string, edit: (s: Session) => Session): ShotbookFile {
  return { ...file, sessions: file.sessions.map((s) => (s.id === id ? edit(s) : s)) }
}

/** `group`; once none of its shots is left, without the hole read from their photo: those entered next are others. */
function withoutOldHole(group: Group): Group {
  const { holeFromPhoto, ...rest } = group
  return holeFromPhoto === undefined || group.shots.length > 0 ? group : rest
}

/** `session` with group `id` replaced by `edit` of it. */
export const inGroup = (session: Session, id: string, edit: (g: Group) => Group): Session => ({
  ...session,
  groups: session.groups.map((g) => (g.id === id ? withoutOldHole(edit(g)) : g)),
})

/** `item` with `key` set to `value`, or without `key` when `value` is undefined or empty text: the file holds no empty optional fields. */
export function withField<T extends object, K extends keyof T>(item: T, key: K, value: T[K] | undefined): T {
  const { [key]: _, ...rest } = item
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the optional `key` is left out, and set back when given
  return value === undefined || value === '' ? (rest as T) : ({ ...rest, [key]: value } as T)
}

/** `group` with `velocities` as its velocities; no field when there is none. */
export const withVelocities = (group: Group, velocities: Reading[]): Group =>
  withField(group, 'velocities', velocities.length > 0 ? velocities : undefined)

/** How many shots `group` says were fired: those on the target and the misses. */
export const shotsFired = ({ shots, misses = 0 }: Pick<Group, 'shots' | 'misses'>): number => shots.length + misses

/** `group` with `n` more misses, shots that left no hole, or fewer where `n` is negative. */
export const withMisses = (group: Group, n: number): Group =>
  withField(group, 'misses', Math.max(0, (group.misses ?? 0) + n) || undefined)
