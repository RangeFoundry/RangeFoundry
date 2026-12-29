/** The ammunition the user entered; what changes it is in `own-ammunition-edit.ts`, which the first screen does not load. */
import type { Group, OwnAmmunition, ShotbookFile } from './model.ts'
import { weaponOf } from './own-weapon.ts'

/** Bought, a pellet of an air gun, or loaded by the user; here, apart from the schemas, as `setupKeys` are. */
export const ammunitionKinds = ['factory', 'pellet', 'load'] as const

type Ammunition = Pick<ShotbookFile, 'ammunition'>

const listPrefix = 'list:'

/** The id in a file of what the lists of the app call `id`: none of the user's own starts like it. */
export const listedId = (id: string): string => `${listPrefix}${id}`

/** The ammunition to offer. */
export const ownAmmunition = ({ ammunition = [] }: Ammunition): OwnAmmunition[] => ammunition.filter((a) => !a.retired)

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
