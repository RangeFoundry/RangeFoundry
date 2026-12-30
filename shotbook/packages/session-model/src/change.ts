import type { Group } from './model.ts'
import { type SetupKey, setupKeys } from './setup.ts'

/** What an edit of a group changed, but for what only goes along with that; `shots` when it is more than one shot, or a value of one, and `setup` for several values of it at once. */
export type GroupChange =
  Exclude<keyof Group, 'id' | 'leftOpen' | 'holeFromPhoto'> | 'addShot' | 'moveShot' | 'deleteShot' | 'flyer' | 'setup'

function shotChange(before: Group['shots'], after: Group['shots']): GroupChange {
  const added = after.filter((s) => !before.includes(s)).length
  const gone = before.filter((s) => !after.includes(s)).length
  if (added + gone === 1) return added === 1 ? 'addShot' : 'deleteShot'
  if (after.length !== before.length) return 'shots'
  const [index, ...others] = after.flatMap((s, i) => (s === before[i] ? [] : [i]))
  const [was, is] = [before, after].map((shots) => shots[index ?? -1])
  if (!was || !is || others.length > 0) return 'shots'
  if (was.x !== is.x || was.y !== is.y) return 'moveShot'
  return was.excluded === is.excluded ? 'shots' : 'flyer'
}

const isOpen = (group: Group, key: SetupKey) => group.leftOpen?.includes(key) ?? false

/** Names the edit that made `after` of `before`; undefined when it changed nothing. Its shots come first: a photo may set a face with them. */
export function changeOf(before: Group, after: Group): GroupChange | undefined {
  const differs = (key: keyof Group) => before[key] !== after[key]
  if (differs('shots')) return shotChange(before.shots, after.shots)
  // a value that has none may be left open, or be asked for again
  const setup = setupKeys.filter((key) => differs(key) || isOpen(before, key) !== isOpen(after, key))
  if (setup.length > 1) return 'setup'
  return (
    setup[0] ??
    (
      [
        'lot',
        'position',
        'rest',
        'loadChange',
        'velocities',
        'misses',
        'aim',
        'name',
        'suggestedFaceId',
        'step',
      ] as const
    ).find(differs)
  )
}
