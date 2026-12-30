import { message } from '@rangefoundry/shotbook-texts'
import { ShotbookFileError } from './error.ts'

type FileData = Record<string, unknown>

export const isRecord = (value: unknown): value is FileData =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const hasEntries = (list: unknown) => Array.isArray(list) && list.length > 0

/** What a group of version 4 was shot with. */
const setupKeys = ['cartridgeId', 'faceId', 'distance', 'disciplineId']

/** `group` with the values it was shot without marked as left open: an older app gave nothing to confirm. */
function withGapsLeftOpen(group: FileData): FileData {
  const leftOpen = setupKeys.filter((key) => group[key] === undefined)
  const shot = hasEntries(group['shots']) || hasEntries(group['velocities'])
  return shot && leftOpen.length > 0 ? { ...group, leftOpen } : group
}

/** `session` with its cartridge, discipline and distance in each group that has none of its own. */
function withOwnSetup(session: unknown): unknown {
  if (!isRecord(session) || !Array.isArray(session['groups'])) return session
  const keys = ['cartridgeId', 'disciplineId', 'distance'].filter((key) => session[key] !== undefined)
  const setup = Object.fromEntries(keys.map((key) => [key, session[key]]))
  return {
    ...session,
    groups: session['groups'].map((g: unknown) => (isRecord(g) ? withGapsLeftOpen({ ...g, ...setup, ...g }) : g)),
  }
}

/**
 * `upgrades[n - 1]` turns a version n file into version n + 1; they end at the model's `fileVersion`. The v1
 * fixture test fails when the model moves on without a step here.
 */
const upgrades: readonly ((data: FileData) => FileData)[] = [
  // version 2 only adds the optional `velocities` of a group; the model moves the velocities of shots there, in a file of any version
  (data) => data,
  // version 3 only adds the optional `name` of a session
  (data) => data,
  // before version 4 a group was shot with what its session says
  ({ sessions, ...data }) => ({ ...data, sessions: Array.isArray(sessions) ? sessions.map(withOwnSetup) : sessions }),
  // version 5 only adds the optional `faces`, the user's own targets
  (data) => data,
  // version 6 only adds the optional `weapons`, the user's own, the `weaponId` of a session and a group, and the `misses` of a group
  (data) => data,
  // version 7 only adds the optional `disciplines`, the user's own
  (data) => data,
  // version 8 only adds the optional `ammunition`, the user's own, the `ammunitionId` of a session and a group, the `loadChange` of a group, and the `barrelLength` and the `variant` of a weapon
  (data) => data,
  // version 9 only adds the optional `lot` of a session and a group, and the `test` of a session
  (data) => data,
  // version 10 only adds: the `batches`, the bullet's diameter and form and more of the load of ammunition, a `lot` beside an own load, the `position` and the `rest` of a session and a group, and the `optic`, the barrel, the trigger, the muzzle and the `changes` of a weapon
  (data) => data,
  // version 11 only adds the optional `holeFromPhoto` of a group
  (data) => data,
]

/** Checks the format and version of parsed JSON and brings it forward to version `upgrades.length + 1`; the result still needs validation. */
export function migrate(data: unknown, steps: readonly ((data: FileData) => FileData)[] = upgrades): unknown {
  if (!isRecord(data) || data['format'] !== 'shotbook') {
    throw new ShotbookFileError([message('file.notShotbook')])
  }
  const version = data['version']
  const latest = steps.length + 1
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw new ShotbookFileError([message('file.badVersion')])
  }
  if (version > latest) {
    throw new ShotbookFileError([message('file.newer', { version, latest })])
  }
  return steps.slice(version - 1).reduce((file, step, i) => ({ ...step(file), version: version + i + 1 }), data)
}
