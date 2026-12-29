/** The guns to copy into weapons of the user's own (lists/guns/README.md), for the pickers that offer them. */
import { plainNumber } from '@rangefoundry/locale-format'
import { type Display, rounded, unbroken, useText } from '@rangefoundry/range-ui'
import { listedId, type OwnWeapon } from '@rangefoundry/session-model'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { conversions, si } from '@rangefoundry/units'
import { useMemo } from 'react'
import { askedRecordsHook, useCatalogueFailed } from './catalog.ts'
import type { ProductChoice } from './listed-ammunition.ts'
import { byName, type Listed, listedOf } from './product-lists.ts'

addEnglish(enWeapon)

export const gunTypes = ['pistol', 'revolver', 'rifle', 'air-pistol', 'air-rifle', 'shotgun'] as const

/** One barrel length of a gun, with the cartridges it comes in. */
export interface GunVariant {
  cartridgeIds?: string[]
  /** m */
  barrelLength?: number
  /** rad */
  click?: number
}

export interface ListedGun extends Listed {
  type: (typeof gunTypes)[number] | undefined
  isCommon: boolean
  variants: readonly GunVariant[]
}

/** What the list says of a weapon. */
export type CopiedGun = {
  [K in keyof Pick<OwnWeapon, 'name' | 'cartridgeId' | 'barrelLength' | 'click'>]: OwnWeapon[K] | undefined
}

interface GunTables {
  guns: { id: string; makerId: string; name: string; type: string; aliases?: string[]; common?: boolean }[]
  gunVariants: (GunVariant & { gunId: string })[]
}

export async function loadListedGuns(): Promise<readonly ListedGun[]> {
  const [{ default: makers }, { default: tables }] = await Promise.all([
    import('./lists/guns/makers.json'),
    import('./lists/guns/guns.json'),
  ])
  const { guns, gunVariants }: GunTables = tables
  const makersById = new Map(makers.makers.map((m) => [m.id, m]))
  const variants = Map.groupBy(gunVariants, (v) => v.gunId)
  return guns
    .map((gun) => ({
      ...listedOf(gun, makersById),
      id: listedId(gun.id),
      type: gunTypes.find((type) => type === gun.type),
      isCommon: gun.common ?? false,
      variants: variants.get(gun.id) ?? [],
    }))
    .toSorted(byName)
}

const useListed = askedRecordsHook(loadListedGuns)

/** The list as a picker takes it; it loads once the picker opens, or `atOnce`. */
export function useGunList(atOnce = false): {
  choices: readonly ProductChoice[]
  /** Why the list is not there. */
  note: string | undefined
  onOpen: () => void
  find: (id: string | undefined) => ListedGun | undefined
} {
  const t = useText()
  const { records, ask } = useListed(atOnce)
  const isFailed = useCatalogueFailed(loadListedGuns)
  const choices = useMemo(
    () =>
      (records ?? []).map(
        (gun): ProductChoice => ({
          id: gun.id,
          name: gun.name,
          aliases: gun.aliases,
          detail: gun.type && t(`gun.${gun.type}`),
          opensForm: true,
          ...(gun.isCommon && { common: 1 }),
          cartridgeIds: anyVariant(gun).cartridgeIds ?? [],
        }),
      ),
    [records, t],
  )
  return {
    choices,
    note: records ? undefined : t(isFailed ? 'list.failed' : 'loading.shown'),
    onOpen: ask,
    find: (id) => records?.find((gun) => gun.id === id),
  }
}

/** The variant to go by before the user has said which: the only one, or for a gun without one none. */
export const onlyVariant = ({ variants }: ListedGun): GunVariant | undefined =>
  variants.length > 1 ? undefined : (variants[0] ?? {})

/** Any barrel of `gun`, for one of another length. */
export const anyVariant = ({ variants }: ListedGun): GunVariant => ({
  cartridgeIds: [...new Set(variants.flatMap((v) => v.cartridgeIds ?? []))],
})

export const hasSeveral = ({ cartridgeIds = [] }: GunVariant): boolean => cartridgeIds.length > 1

/** What `gun` is as `variant`, in the cartridge chosen or in its only one. In inches its barrel is as long as `barrelText` says. */
export function copiedGun(gun: ListedGun, variant: GunVariant, { units }: Display, chosen?: string): CopiedGun {
  const { cartridgeIds = [], click } = variant
  const length = variant.barrelLength
  const inInches = length !== undefined && units.barrelLength.symbol === 'in'
  const barrelLength = inInches ? inchesOf(length) * conversions.in.factor : length
  return {
    name: gun.name,
    cartridgeId: chosen ?? (hasSeveral(variant) ? undefined : cartridgeIds[0]),
    barrelLength: barrelLength === undefined ? undefined : si(barrelLength),
    click: click === undefined ? undefined : si(click),
  }
}

/** What `gun` is where there is nothing to ask of it. */
export function settledGun(gun: ListedGun, display: Display): CopiedGun | undefined {
  const only = onlyVariant(gun)
  return only && !hasSeveral(only) ? copiedGun(gun, only, display) : undefined
}

/** Inches as shooters name them: to a quarter where that is what is meant, else to a tenth. */
function inchesOf(length: number): number {
  const inches = length / conversions.in.factor
  const quarters = Math.round(inches * 4) / 4
  return Math.abs(inches - quarters) < 0.02 ? quarters : rounded(inches, 1)
}

/** "102 mm · 4″", first in the unit of the user. */
export function barrelText(length: number, { units, language }: Display): string {
  const inches = unbroken(`${plainNumber(inchesOf(length), language)}″`)
  const mm = unbroken(`${plainNumber(Math.round(length * 1000), language)} mm`)
  return (units.barrelLength.symbol === 'in' ? [inches, mm] : [mm, inches]).join(' · ')
}
