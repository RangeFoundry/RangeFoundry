/** Adding, changing, deleting and joining the weapons the user entered. A change keeps the id: no score depends on a weapon. */
import type { OwnWeapon, ShotbookFile } from './model.ts'
import { joinedAmmunition } from './own-ammunition-edit.ts'
import { joinedOwn, withFaces } from './own-face-edit.ts'

/** `file` with `weapon`, in place of the one with its id. */
export function withOwnWeapon(file: ShotbookFile, weapon: OwnWeapon): ShotbookFile {
  const { weapons = [] } = file
  const isKnown = weapons.some((w) => w.id === weapon.id)
  return { ...file, weapons: isKnown ? weapons.map((w) => (w.id === weapon.id ? weapon : w)) : [...weapons, weapon] }
}

/** `file` that no longer offers the weapon `id`. */
export const withoutOwnWeapon = (file: ShotbookFile, id: string): ShotbookFile => ({
  ...file,
  weapons: (file.weapons ?? []).map((w) => (w.id === id ? { ...w, retired: true } : w)),
})

/** `file` with the faces, the weapons and the ammunition of `other` it does not have, and without offering one that is retired there; the same file when that changes nothing. A weapon both have stays as it is in `file`, and so do the values of ammunition, which gets those it lacks. */
export function withOwnWeapons(
  file: ShotbookFile,
  other: Pick<ShotbookFile, 'faces' | 'weapons' | 'ammunition'>,
): ShotbookFile {
  const next = withFaces(file, other.faces)
  const weapons = joinedOwn(file.weapons, other.weapons)
  const ammunition = joinedAmmunition(file.ammunition, other.ammunition)
  return weapons || ammunition ? { ...next, ...(weapons && { weapons }), ...(ammunition && { ammunition }) } : next
}
