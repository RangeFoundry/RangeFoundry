/** The ammunition of a group, or of all groups of a session: one of the user's own, factory ammunition of the list, or none. */
import { CatalogPicker, type CatalogPickerProps, useText } from '@rangefoundry/range-ui'
import { isListedId, lotToOffer, ownAmmunition, recent, weaponOf, withOwnAmmunition } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { useAmmunitionList } from './listed-ammunition.ts'
import { OwnAmmunitionSheet } from './OwnAmmunitionSheet.tsx'
import { type OwnPickerProps, sharedIn, useOwnChoice } from './use-own-choice.ts'

addEnglish(enAmmunition)

/** What the file has of ammunition, to choose from: the user's own, and that of the list; one that is deleted only where it is set, as `value`. */
function useKept(value: string | undefined) {
  const { file } = useBook()
  const textOf = useAmmunitionText()
  const offered = new Set(ownAmmunition(file))
  return (
    (file.ammunition ?? [])
      // a deleted one stays where it is set, and that of the list is there before the list
      .filter((a) => offered.has(a) || a.id === value || isListedId(a.id))
      .map((a) => {
        const detail = textOf(a)
        const isOwn = !isListedId(a.id)
        return {
          id: a.id,
          name: a.name,
          detail,
          aliases: [`${a.name} ${detail}`],
          ...(isOwn && { own: true as const }),
        }
      })
  )
}

/** The user's own ammunition, that used last first, then the list, what is for another cartridge after what fits, and at the end the way to enter some; `lot` is suggested with it; while none is set it says that none is needed. */
export function AmmunitionPicker(
  props: OwnPickerProps & {
    lot: string | undefined
    label?: string | undefined
    /** The list alone, which stays open while one after the other is picked, as {@link CatalogPicker} has it. */
    list?: CatalogPickerProps['list']
    /** Hears of the one picked, with its lot, in place of the group. */
    onPick?: (id: string | undefined, made?: unknown, lot?: string) => void
  },
): ReactElement {
  const { place, change: _, opened, lot, onPick, list: alone, ...button } = props
  const t = useText()
  const { file, update } = useBook()
  const [adding, setAdding] = useState(false)
  /** What was searched for in vain is most likely its name. */
  const [searched, setSearched] = useState('')
  const { value, used, pick: pickOwn } = useOwnChoice('ammunitionId', props)
  const pick: typeof pickOwn = onPick ?? pickOwn
  const shotWith = place.group ?? sharedIn(place.session, opened)
  const cartridgeId = shotWith.cartridgeId ?? weaponOf(file, shotWith)?.cartridgeId
  const list = useAmmunitionList(cartridgeId)
  const kept = useKept(value)
  const own = kept.flatMap((a) => (a.own ? [a.id] : []))
  const cartridges = new Map(file.ammunition?.map((a) => [a.id, a.cartridgeId]))
  /** One that does not say its cartridge may fit. */
  const isOther = (id = '') => cartridgeId !== undefined && (cartridges.get(id) ?? cartridgeId) !== cartridgeId
  const fitting = recent(file, (s) =>
    [...s.groups.map((g) => g.ammunitionId).toReversed(), s.ammunitionId].filter((id) => !isOther(id)),
  )
  // the one chosen is always on top, whatever it is for
  const isAdded = cartridgeId !== undefined && value !== undefined && !fitting.includes(value)
  return (
    <>
      <CatalogPicker
        {...button}
        list={alone}
        label={props.label ?? t('setup.ammunition')}
        empty={t('weapon.optional')}
        value={value}
        onChange={(id) => {
          const from = list.find(id)
          // one loaded again is most likely shot from the lot loaded last
          if (!from)
            return pick(
              id,
              undefined,
              id === undefined || isListedId(id) ? undefined : lotToOffer(file, place.session, id),
            )
          const { maker: _maker, aliases: _aliases, formerIds: _formerIds, ...values } = from
          const referred = { ...values, retired: true as const }
          update((f) => withOwnAmmunition(f, referred))
          pick(id, referred)
        }}
        onConfirm={(id) => pick(id, undefined, lot)}
        records={[...kept, ...list.choices]}
        first={[
          { title: t('setup.recent'), ids: isAdded ? [value, ...fitting] : fitting },
          { title: t('ammunition.own'), ids: own.filter((id) => !isOther(id)) },
          list.fits,
          { title: t('ammunition.otherCartridges'), ids: [...used, ...kept.map((a) => a.id)].filter(isOther) },
        ]}
        note={list.note}
        onOpen={list.onOpen}
        add={{
          text: t('ammunition.add'),
          run: (query) => {
            setSearched(query)
            setAdding(true)
          },
          // the foot of the list goes on to the next one
          isLast: !alone,
          takesName: true,
        }}
      />
      <OwnAmmunitionSheet
        opened={adding}
        onClose={() => setAdding(false)}
        name={searched}
        likely={cartridgeId}
        onSaved={(ammunition) => pick(ammunition.id, ammunition, ammunition.batches?.[0]?.lot)}
      />
    </>
  )
}
