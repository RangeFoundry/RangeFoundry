/** Changes of a weapon out of what the user typed: in the form of the weapon, or as a change of its own. */
import type { DatedKey, DatedValues, OwnWeapon, Session, WeaponChange } from './model.ts'
import { datedKeys, valuesAfter, weaponOn, withChange } from './weapon-history.ts'

type Part = WeaponChange['parts'][number]

/** The values each part of a weapon has; the first one of a part is what it is known by. */
export const partKeys: Readonly<Record<Part, readonly DatedKey[]>> = {
  optic: ['optic', 'click', 'clickAcross'],
  trigger: ['triggerPull'],
  barrel: ['barrelLength', 'twist'],
  muzzle: ['muzzle'],
  stock: [],
  other: [],
}

const parts: readonly Part[] = ['optic', 'trigger', 'barrel', 'muzzle', 'stock', 'other']

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The values of `before` that are others in `next`, or gone: from when that holds has to be asked. One filled in for the first time was only not noted before, unless another of its part is asked for: it came with that one. A suppressor was not there. */
export function askingKeys(before: OwnWeapon, next: OwnWeapon): DatedKey[] {
  const changed = datedKeys.filter((key) => key !== 'otherShots' && !isSame(before[key], next[key]))
  const asks = changed.filter((key) => before[key] !== undefined || key === 'muzzle')
  const parted = Object.values(partKeys).filter((keys) => keys.some((key) => asks.includes(key)))
  return changed.filter((key) => parted.some((keys) => keys.includes(key)))
}

/** Whether a session with the weapon `id` is on `date`: nobody but the user knows on which side of a change of that day it is. */
export const isShotOn = (sessions: readonly Session[], id: string, date: string): boolean =>
  sessions.some((s) => s.date === date && s.groups.some((g) => g.weaponId === id))

/** What the form changed, as a change to keep. */
interface Edited extends Pick<WeaponChange, 'id' | 'date' | 'counts'> {
  /** Also where it is as long as the one before. */
  isNewBarrel: boolean
}

/** The values that go into a change from `before` to `next`; with a barrel all that is counted or measured of it. */
function movedKeys(before: OwnWeapon, next: OwnWeapon, isNewBarrel: boolean): DatedKey[] {
  const keys = new Set(askingKeys(before, next))
  if (isNewBarrel || partKeys.barrel.some((key) => keys.has(key)))
    for (const key of ['barrelLength', 'twist', 'otherShots'] as const)
      if (before[key] !== undefined || next[key] !== undefined) keys.add(key)
  return [...keys]
}

/** Whether no later change is about the same as one from `before` to `next` on `date`: today's values came with the last one. */
export const canStartOn = (before: OwnWeapon, next: OwnWeapon, { date, isNewBarrel }: Omit<Edited, 'id'>): boolean =>
  !before.changes?.some((c) => c.date > date && movedKeys(before, next, isNewBarrel).some((key) => key in c.was))

/** `before` as `next` has it, from the day of the change on; what was only filled in, and all that has no days, holds always. */
export function withEdit(before: OwnWeapon, next: OwnWeapon, { isNewBarrel, ...change }: Edited): OwnWeapon {
  const keys = movedKeys(before, next, isNewBarrel)
  const was: DatedValues = Object.fromEntries(keys.map((key) => [key, before[key] ?? null]))
  const now: DatedValues = Object.fromEntries(keys.map((key) => [key, next[key] ?? null]))
  // the shots counted so far are those of the old barrel
  if ('otherShots' in now && isSame(before.otherShots, next.otherShots)) now.otherShots = null
  const about = parts.filter(
    (part) => (isNewBarrel && part === 'barrel') || partKeys[part].some((k) => keys.includes(k)),
  )
  const base: Partial<OwnWeapon> = { ...next }
  for (const key of keys) delete base[key]
  const kept = Object.fromEntries(keys.flatMap((key) => (before[key] === undefined ? [] : [[key, before[key]]])))
  return withChange({ ...base, ...kept, id: before.id, name: next.name }, { ...change, parts: about, was }, now)
}

/**
 * `weapon` with `change`, new or in place of the one with its id, as the user said what held `before` and after it. Where
 * nothing is said of the time before, it is what held that day if that is something else, and else not known. A value
 * nobody said anything of is not a part of it; where that is all of them, the first one of what was changed is.
 */
export function withEntered(
  weapon: OwnWeapon,
  change: Omit<WeaponChange, 'was'>,
  { before, now }: { before: DatedValues; now: DatedValues },
): OwnWeapon {
  const old = weapon.changes?.find((c) => c.id === change.id)
  const held: DatedValues = { ...weaponOn(weapon, change.date), ...(old && valuesAfter(weapon, change.id)) }
  const isSaid = (key: DatedKey) => before[key] !== undefined || !isSame(now[key] ?? null, held[key] ?? null)
  const keys = change.parts.flatMap((part) => {
    const own = partKeys[part]
    const said = own.filter((key) => isSaid(key) || (old !== undefined && key in old.was))
    return said.length > 0 || part === 'barrel' ? said : own.slice(0, 1).filter((key) => now[key] !== undefined)
  })
  const wasOf = (key: DatedKey) => before[key] ?? (old || isSame(now[key], held[key]) ? null : (held[key] ?? null))
  const was: DatedValues = Object.fromEntries(keys.map((key) => [key, wasOf(key)]))
  const after: DatedValues = Object.fromEntries(keys.map((key) => [key, now[key] ?? null]))
  const shots = old ? old.was.otherShots : held.otherShots
  // a count from after that day is one of the new barrel
  if (change.parts.includes('barrel') && shots && (old || shots.date <= change.date)) {
    was.otherShots = shots
    if (!old) after.otherShots = null
  }
  return withChange(weapon, { ...change, was }, after)
}
