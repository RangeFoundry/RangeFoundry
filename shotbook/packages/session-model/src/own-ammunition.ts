/** The ammunition the user entered; what changes it is in `own-ammunition-edit.ts`, which the first screen does not load. */
import type { Group, OwnAmmunition, ShotbookFile } from './model.ts'
import { weaponOf } from './own-weapon.ts'

/** Bought, a pellet of an air gun, or loaded by the user; here, apart from the schemas, as `setupKeys` are. */
export const ammunitionKinds = ['factory', 'pellet', 'load'] as const

type Ammunition = Pick<ShotbookFile, 'ammunition'>

const listPrefix = 'list:'

/** The id in a file of what the lists of the app call `id`: none of the user's own starts like it. */
export const listedId = (id: string): string => `${listPrefix}${id}`

/** Whether `id` is one of the lists of the app. Factory ammunition under such an id is no entry of the user's own: a file keeps it `retired`, with the values it had when it was picked, for the groups shot with it. */
export const isListedId = (id: string): boolean => id.startsWith(listPrefix)

/** The ammunition of the user's own to offer. */
export const ownAmmunition = ({ ammunition = [] }: Ammunition): OwnAmmunition[] =>
  ammunition.filter((a) => !a.retired && !isListedId(a.id))

/** The ammunition to suggest for the next group: all but what the user has deleted. */
export const suggestibleAmmunition = ({ ammunition = [] }: Ammunition): OwnAmmunition[] =>
  ammunition.filter((a) => !a.retired || isListedId(a.id))

/** The ammunition set on a group or a session, also a deleted one. */
export const ammunitionOf = (
  { ammunition = [] }: Ammunition,
  { ammunitionId }: { ammunitionId?: string | undefined },
): OwnAmmunition | undefined => ammunition.find((a) => a.id === ammunitionId)

/** The cartridge that the ammunition set on `item` is, else the one its weapon fires, and which of the two says it. */
export function firedIn(
  file: Ammunition & Pick<ShotbookFile, 'weapons'>,
  item: { ammunitionId?: string | undefined; weaponId?: string | undefined },
): { from: 'ammunition' | 'weapon'; cartridgeId: string } | undefined {
  const loaded = ammunitionOf(file, item)?.cartridgeId
  if (loaded !== undefined) return { from: 'ammunition', cartridgeId: loaded }
  const cartridgeId = weaponOf(file, item)?.cartridgeId
  return cartridgeId === undefined ? undefined : { from: 'weapon', cartridgeId }
}

/** What a group was loaded with: its ammunition, with what it changed of the load. */
export const loadOf = ({ ammunitionId, loadChange }: Pick<Group, 'ammunitionId' | 'loadChange'>): string | undefined =>
  ammunitionId && JSON.stringify([ammunitionId, loadChange])
