/** What the form of a weapon of the user's own holds. */
import { type OwnWeapon, ownWeapons, today, withField } from '@rangefoundry/session-model'
import { useMemo, useState } from 'react'
import { heldIn, quantity, useAmount } from './AmountField.tsx'
import { inchesFirst, lengthUnits, rangeUnits, triggerUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { useCount } from './CountField.tsx'
import { useCopying } from './copying.tsx'
import { filled } from './filled.ts'
import { type CopiedGun, type ListedGun, settledGun } from './listed-guns.ts'
import type { PickedOptic } from './SuggestField.tsx'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'

export interface WeaponFormProps {
  weapon: OwnWeapon | undefined
  name: string
  listed: ListedGun | undefined
  onTyped: () => void
  /** The gun picked in the form whose barrel or cartridge the user still has to say. */
  picked: ListedGun | undefined
  onPicked: (gun: ListedGun | undefined) => void
}

type Draft = Omit<OwnWeapon, 'id'>

/** What a gun of the list, or an optic, may say. */
type Copied = CopiedGun & { clickAcross: OwnWeapon['clickAcross'] | undefined }

const withCopied = (weapon: Draft, { name, ...values }: Partial<Copied>): Draft => {
  const named = name === undefined ? weapon : { ...weapon, name }
  return 'cartridgeId' in values ? withField(named, 'cartridgeId', values.cartridgeId) : named
}

/** The sizes of a weapon as they are typed. */
function useSizes(first: Partial<OwnWeapon>) {
  const { display } = useSettings()
  const clicks = clickUnits(display)
  return {
    click: useAmount(first.click, clicks),
    clickAcross: useAmount(first.clickAcross, clicks),
    triggerPull: useAmount(first.triggerPull, triggerUnits(display)),
    barrelLength: useAmount(first.barrelLength, lengthUnits(display, 'barrelLength')),
    twist: useAmount(first.twist, inchesFirst),
    zeroDistance: useAmount(first.zeroDistance, rangeUnits(display)),
  }
}

/** `draft` with the sizes as they are typed, without the empty ones. */
const withSizes = (
  draft: Omit<Draft, 'otherShots'> & { otherShots: Draft['otherShots'] | undefined },
  sizes: ReturnType<typeof useSizes>,
  isAcross: boolean,
): Draft =>
  filled<Draft>({
    ...draft,
    click: quantity(sizes.click.size),
    clickAcross: isAcross ? quantity(sizes.clickAcross.size) : undefined,
    triggerPull: quantity(sizes.triggerPull.size),
    barrelLength: quantity(sizes.barrelLength.size),
    twist: quantity(sizes.twist.size),
    zeroDistance: quantity(sizes.zeroDistance.size),
  })

/** The optics of the user's weapons but for `id`, each once. */
export function useOwnOptics(id: string | undefined): readonly PickedOptic[] {
  const { file } = useBook()
  return useMemo(() => {
    const all = ownWeapons(file).flatMap(({ optic, click, clickAcross, ...w }) =>
      optic && w.id !== id ? [{ name: optic, click, across: clickAcross }] : [],
    )
    return [...new Map(all.map((o) => [JSON.stringify(o), o])).values()]
  }, [file, id])
}

/** The count of the barrel as it is typed, and with the day it was counted: today once it is another number. */
function useOtherShots(first: OwnWeapon['otherShots']) {
  const count = useCount(first?.count)
  const [isNewBarrel, setNewBarrel] = useState(false)
  const now = count.n === undefined ? undefined : { count: count.n, date: today() }
  return {
    otherShots: count,
    /** With the day it was counted. */
    shotsNow: first?.count === count.n ? first : now,
    /** The user says that it has another barrel, also one as long as the last. */
    isNewBarrel,
    setNewBarrel: (is: boolean) => {
      setNewBarrel(is)
      // those counted so far were not of this one
      count.setText(is ? '' : `${first?.count ?? ''}`)
    },
  }
}

/** The form's values, first those of `weapon`, or of a new one like `listed` or called `name`. */
export function useWeaponForm({ weapon, name, listed, onTyped }: WeaponFormProps) {
  const { display } = useSettings()
  const [settled] = useState(() => (weapon || !listed ? {} : settledGun(listed, display)))
  const [first] = useState(
    (): Draft => weapon ?? { ...filled<Partial<Draft>>(settled ?? {}), name: listed && settled ? listed.name : name },
  )
  const [draft, setDraft] = useState(first)
  /** `listed` until its barrel and cartridge are said. */
  const [open, setOpen] = useState(settled ? undefined : listed)
  const sizes = useSizes(first)
  const { click, clickAcross, triggerPull, barrelLength, twist, zeroDistance } = sizes
  const [isAcross, setAcross] = useState(first.clickAcross !== undefined)
  /** Whether the clicks came with an optic picked in this form. */
  const [hasPicked, setPicked] = useState(false)
  const barrel = useOtherShots(first.otherShots)
  const change = (next: Draft) => {
    setDraft(next)
    onTyped()
  }
  const { copy, typed, question } = useCopying<Copied>(
    {
      name: draft.name,
      cartridgeId: draft.cartridgeId,
      barrelLength: heldIn<'length'>(barrelLength),
      click: heldIn<'angle'>(click),
      clickAcross: isAcross ? heldIn<'angle'>(clickAcross) : undefined,
    },
    settled ?? {},
    (values) => {
      setDraft((d) => withCopied(d, values))
      onTyped()
      if ('barrelLength' in values) barrelLength.setSize(values.barrelLength)
      if ('click' in values) click.setSize(values.click)
      if (!('clickAcross' in values)) return
      clickAcross.setSize(values.clickAcross)
      setAcross(values.clickAcross !== undefined)
    },
  )
  const asked = [
    click,
    ...(isAcross ? [clickAcross] : []),
    triggerPull,
    barrelLength,
    twist,
    barrel.otherShots,
    zeroDistance,
  ]
  return {
    id: weapon?.id,
    draft,
    change,
    typed,
    open,
    setOpen,
    sizes,
    ...barrel,
    copy,
    question,
    ownOptics: useOwnOptics(weapon?.id),
    /** Its clicks come along. */
    onOptic: ({ click: one, across }: PickedOptic) => {
      setPicked(true)
      copy({ click: quantity(one), clickAcross: quantity(across) })
    },
    /** The clicks of the optic picked before go with its name; those the user entered stay. */
    onOpticTyped: () => {
      if (hasPicked) copy({ click: undefined, clickAcross: undefined })
      setPicked(false)
    },
    isAcross,
    setAcross: (is: boolean) => {
      setAcross(is)
      typed('clickAcross')
      onTyped()
    },
    /** The field of the first one that is wrong. */
    wrong: asked.find((a) => a.error)?.field,
    kept: () => withSizes({ ...draft, otherShots: barrel.shotsNow }, sizes, isAcross),
  }
}

export type WeaponForm = ReturnType<typeof useWeaponForm>
