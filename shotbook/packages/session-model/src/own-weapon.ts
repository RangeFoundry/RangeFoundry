/** The weapons the user entered; what changes and joins them is in `own-weapon-edit.ts`, which the first screen does not load. */
import type { OwnWeapon, ShotbookFile } from './model.ts'

type Weapons = Pick<ShotbookFile, 'weapons'>

/** The weapons to offer. */
export const ownWeapons = ({ weapons = [] }: Weapons): OwnWeapon[] => weapons.filter((w) => !w.retired)

/** The weapon set on a group or a session, also a deleted one. */
export const weaponOf = (
  { weapons = [] }: Weapons,
  { weaponId }: { weaponId?: string | undefined },
): OwnWeapon | undefined => weapons.find((w) => w.id === weaponId)

/** The ids of the weapons, or of the ammunition, set on a session or a group. */
export const idsUsed = (
  { sessions }: Pick<ShotbookFile, 'sessions'>,
  key: 'weaponId' | 'ammunitionId',
): ReadonlySet<string> => new Set(sessions.flatMap((s) => [s, ...s.groups]).flatMap((x) => x[key] ?? []))
