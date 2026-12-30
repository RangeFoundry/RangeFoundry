/**
 * What a weapon was on a day. The weapon has the values of today; each change keeps in `was` what held before it. What
 * came after a change stands in the next change of the same value, or in the weapon.
 */
import type { DatedKey, DatedValues, OwnWeapon, WeaponChange } from './model.ts'

/** The values of a weapon that hold from a day on; here, apart from the schemas, as `setupKeys` are. */
export const datedKeys = [
  'optic',
  'click',
  'clickAcross',
  'triggerPull',
  'barrelLength',
  'twist',
  'otherShots',
  'muzzle',
] as const

/** What a change can be about. */
export const weaponParts = ['optic', 'trigger', 'barrel', 'muzzle', 'stock', 'other'] as const

/** The changes of `weapon` in their order; of one day, the one entered last comes last. */
export const changesOf = ({ changes = [] }: Pick<OwnWeapon, 'changes'>): WeaponChange[] =>
  changes.toSorted((a, b) => a.date.localeCompare(b.date))

/** `weapon` with each of `values`, without those that are `null`. */
function withValues(weapon: OwnWeapon, values: DatedValues): OwnWeapon {
  const next: Omit<OwnWeapon, DatedKey> & DatedValues = { ...weapon, ...values }
  for (const key of datedKeys) if (next[key] === null) delete next[key]
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- none is null any more
  return next as OwnWeapon
}

/** `weapon` as it was on `date`, YYYY-MM-DD: with the values from before the first change after it. On the day of a change those after it hold, unless the user said that its sessions were before it. */
export function weaponOn(weapon: OwnWeapon, date: string): OwnWeapon {
  if (!weapon.changes) return weapon
  const later = changesOf(weapon).filter((c) => c.date > date || (c.date === date && c.counts === 'before'))
  // the first one has the last word
  return withValues(weapon, Object.assign({}, ...later.toReversed().map((c) => c.was)))
}

/** `weapon` as it is at the end of `date`, whatever its sessions of that day: without the changes that are still to come. */
export function weaponBy(weapon: OwnWeapon, date: string): OwnWeapon {
  const isToCome = (c: WeaponChange) => c.date > date
  const changes = weapon.changes ?? []
  const then = weaponOn({ ...weapon, changes: changes.filter(isToCome) }, date)
  return withChanges(
    then,
    changes.filter((c) => !isToCome(c)),
  )
}

const has = (change: WeaponChange, key: DatedKey) => key in change.was

/** `weapon` with `changes`, or without the field where there is none. */
function withChanges({ changes: _, ...weapon }: OwnWeapon, changes: WeaponChange[]): OwnWeapon {
  return changes.length > 0 ? { ...weapon, changes } : weapon
}

/** `weapon` with `values` as what holds after its change `id`: each goes into the next change of the same, or into the weapon where there is none. */
function withAfter(weapon: OwnWeapon, id: string, values: DatedValues): OwnWeapon {
  const changes = changesOf(weapon)
  const at = changes.findIndex((c) => c.id === id)
  const own: DatedValues = {}
  for (const key of datedKeys) {
    if (values[key] === undefined) continue
    const value = { [key]: values[key] }
    const next = changes.findIndex((c, i) => i > at && has(c, key))
    const later = changes[next]
    if (later) changes[next] = { ...later, was: { ...later.was, ...value } }
    else Object.assign(own, value)
  }
  return withChanges(withValues(weapon, own), changes)
}

/** `weapon` with `change`, after which `now` holds, in place of the one with its id. The days before it and after the next change of the same keep their values. */
export function withChange(weapon: OwnWeapon, change: WeaponChange, now: DatedValues): OwnWeapon {
  const all = weapon.changes ?? []
  const isKnown = all.some((c) => c.id === change.id)
  const changes = isKnown ? all.map((c) => (c.id === change.id ? change : c)) : [...all, change]
  return withAfter(withChanges(weapon, changesOf({ changes })), change.id, now)
}

/** What {@link withoutChange} makes hold again: the values from before the change `id`. One that was empty is left out: deleting a change never takes a value away. */
export function valuesBefore(weapon: OwnWeapon, id: string): DatedValues {
  const was = weapon.changes?.find((c) => c.id === id)?.was ?? {}
  return Object.fromEntries(Object.entries(was).filter(([, value]) => value !== null))
}

/** `weapon` without its change `id`: what held before it holds after it too. */
export function withoutChange(weapon: OwnWeapon, id: string): OwnWeapon {
  const next = withAfter(weapon, id, valuesBefore(weapon, id))
  return withChanges(
    next,
    (next.changes ?? []).filter((c) => c.id !== id),
  )
}

/** The values that hold after the change `id` of `weapon`, of those it changed: `null` for one that was taken away. */
export function valuesAfter(weapon: OwnWeapon, id: string): DatedValues {
  const changes = changesOf(weapon)
  const at = changes.findIndex((c) => c.id === id)
  const change = changes[at]
  if (!change) return {}
  const after = (key: DatedKey) => {
    const next = changes.find((c, i) => i > at && has(c, key))
    return next ? next.was[key] : (weapon[key] ?? null)
  }
  return Object.fromEntries(datedKeys.flatMap((key) => (has(change, key) ? [[key, after(key)]] : [])))
}

/** Whether the change `id` of `weapon` may be on `date`: it stays between the changes of the same before and after it, as their values follow from one another. */
export function canBeOn(weapon: OwnWeapon, id: string, date: string): boolean {
  const changes = changesOf(weapon)
  const at = changes.findIndex((c) => c.id === id)
  const change = changes[at]
  if (!change || change.date === date) return true
  const near = changes.filter((c) => c.id !== id && datedKeys.some((key) => has(c, key) && has(change, key)))
  return near.every((c) => (changes.indexOf(c) < at ? c.date < date : c.date > date))
}
