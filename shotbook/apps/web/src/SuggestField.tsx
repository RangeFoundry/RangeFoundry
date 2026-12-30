/** Text fields that suggest products of the lists while the user types. */
import { Autocomplete, Box, Text } from '@mantine/core'
import { fixedNumber } from '@rangefoundry/locale-format'
import { findById, search } from '@rangefoundry/range-catalog'
import { type Choice, unbroken, useText } from '@rangefoundry/range-ui'
import { conversions } from '@rangefoundry/units'
import { type ReactElement, useMemo, useState } from 'react'
import { amountText } from './amounts.ts'
import { askedRecordsHook, useCartridges, useCatalogueFailed } from './catalog.ts'
import { useSizeText } from './load-text.ts'
import {
  type ListedBullet,
  loadListedBullets,
  loadListedCases,
  loadListedOptics,
  loadListedPowders,
  loadListedPrimers,
  stepsFrom,
} from './product-lists.ts'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'

const useBullets = askedRecordsHook(loadListedBullets)
const usePowders = askedRecordsHook(loadListedPowders)
const usePrimers = askedRecordsHook(loadListedPrimers)
const useCases = askedRecordsHook(loadListedCases)
const useOptics = askedRecordsHook(loadListedOptics)

/** So many suggestions at most: more letters find the rest. */
const most = 20

interface FieldProps {
  label: string
  value: string
  onChange: (text: string) => void
  /** Typed by hand, not picked. */
  onTyped?: () => void
}

/** Stands for the word that there are more. */
const more = 'more'

/** Any text may stay: nothing has to be picked. The choices may load once the field `onFocus` has the focus. */
function SuggestField(
  props: FieldProps & {
    choices: readonly Choice[] | undefined
    /** Whether they did not load. */
    isFailed: boolean
    onFocus: () => void
    onPick?: (id: string) => void
  },
): ReactElement {
  const { label, value, onChange, choices = [], isFailed, onFocus, onPick, onTyped } = props
  const t = useText()
  const [isIn, setIn] = useState(false)
  // one letter is in most names: it finds nothing of use, and slowly
  const isAsked = value.trim().length >= 2
  const all = useMemo(() => (isAsked ? search(choices, value, (c) => c.near ?? 0) : []), [choices, value, isAsked])
  const found = all.slice(0, most)
  const data = [
    ...found.map(({ id, name }) => ({ value: id, label: name })),
    // no choice, only a word at the end of them
    ...(all.length > most ? [{ value: more, label: t('list.more'), disabled: true }] : []),
  ]
  return (
    <Box>
      <Autocomplete
        label={label}
        placeholder={t('weapon.optional')}
        autoComplete="off"
        value={value}
        onChange={onChange}
        onFocus={() => {
          setIn(true)
          onFocus()
        }}
        onBlur={() => setIn(false)}
        onInput={onTyped}
        openOnFocus={false}
        // placed on the page it would widen it on a phone, and all of the app with it
        comboboxProps={{ floatingStrategy: 'fixed' }}
        {...(onPick && { onOptionSubmit: onPick })}
        data={data}
        // they are what the search found, in its order
        filter={({ options }) => options}
        renderOption={({ option }) => {
          const choice = findById(found, option.value)
          if (!choice)
            return (
              <Text component="span" size="sm">
                {t('list.more')}
              </Text>
            )
          return (
            <span>
              {choice.name}
              {choice.detail && (
                <Text component="span" display="block" size="sm" c="dimmed">
                  {choice.detail}
                </Text>
              )}
            </span>
          )
        }}
      />
      <Text size="sm" role="status">
        {isFailed && t('list.failed')}
        {isIn && isAsked && choices.length > 0 && all.length === 0 && t('list.none')}
      </Text>
    </Box>
  )
}

export function PowderField(props: FieldProps): ReactElement {
  const { records, ask } = usePowders()
  return <SuggestField {...props} choices={records} isFailed={useCatalogueFailed(loadListedPowders)} onFocus={ask} />
}

/** The bullets come by how near they are to the calibre of `cartridgeId`; for a pellet there are none. */
export function BulletField(
  props: FieldProps & { cartridgeId: string | undefined; onPick: (bullet: ListedBullet) => void },
): ReactElement {
  const { cartridgeId = '', onPick, ...field } = props
  const { language } = useSettings().display
  const { records: bullets, ask } = useBullets()
  const isFailed = useCatalogueFailed(loadListedBullets)
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  const cartridge = findById(cartridges ?? [], cartridgeId)
  const calibre = cartridge?.bulletDiameter?.value
  const choices = useMemo(
    () =>
      bullets?.map((b): Choice => {
        const inches = b.diameter && unbroken(`${fixedNumber(b.diameter / conversions.in.factor, 3, language)} in`)
        const detail = [sizeText('bulletWeight', b.weight), inches, b.form].filter(Boolean).join(' · ')
        return {
          id: b.id,
          name: b.name,
          detail,
          aliases: [b.name, ...b.aliases].map((name) => `${name} ${detail}`),
          near: calibre === undefined ? 0 : stepsFrom(calibre / 1000, b.diameter),
        }
      }),
    [bullets, calibre, language, sizeText],
  )
  return (
    <SuggestField
      {...field}
      choices={cartridge?.kind === 'air' ? [] : choices}
      isFailed={isFailed && cartridge?.kind !== 'air'}
      onFocus={ask}
      onPick={(id) => {
        const bullet = findById(bullets ?? [], id)
        if (bullet) onPick(bullet)
      }}
    />
  )
}

export function PrimerField(props: FieldProps): ReactElement {
  const { records, ask } = usePrimers()
  return <SuggestField {...props} choices={records} isFailed={useCatalogueFailed(loadListedPrimers)} onFocus={ask} />
}

/** The cases for the cartridge come first; each says which one it is for. */
export function CaseField({ cartridgeId, ...field }: FieldProps & { cartridgeId: string | undefined }): ReactElement {
  const { records: cases, ask } = useCases()
  const cartridges = useCartridges()
  const choices = useMemo(
    () =>
      cases?.map(({ cartridgeIds = [], ...c }): Choice => {
        const detail = cartridgeIds.flatMap((id) => findById(cartridges ?? [], id)?.name ?? []).join(' · ')
        return {
          ...c,
          detail,
          aliases: [c.name, ...c.aliases].map((name) => `${name} ${detail}`),
          near: cartridgeId === undefined || cartridgeIds.includes(cartridgeId) ? 0 : 1,
        }
      }),
    [cases, cartridges, cartridgeId],
  )
  return <SuggestField {...field} choices={choices} isFailed={useCatalogueFailed(loadListedCases)} onFocus={ask} />
}

/** What an optic of the list, or of another weapon, says of its clicks. */
export interface PickedOptic {
  name: string
  click?: number | undefined
  across?: number | undefined
}

/** The optics of the user's other weapons, `own`, come first. One made with several clicks is there once for each, as only the user knows which one theirs has. */
export function OpticField({
  own,
  onPick,
  ...field
}: FieldProps & { own: readonly PickedOptic[]; onPick: (optic: PickedOptic) => void }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { records: optics, ask } = useOptics()
  const choices = useMemo(() => {
    const units = clickUnits(display)
    const clickText = ({ click, across }: Omit<PickedOptic, 'name'>, unit?: string) => {
      const named = units.filter((u) => u.name === unit)
      const text = (angle: number) => unbroken(amountText(angle, named.length > 0 ? named : units, display.language))
      return click === undefined
        ? undefined
        : `${t('weapon.click')} ${[click, ...(across === undefined ? [] : [across])].map(text).join(' / ')}`
    }
    const listed = (optics ?? []).flatMap((o) =>
      (o.clicks ?? [undefined]).map((c, i) => ({
        id: `${o.id} ${i}`,
        aliases: o.aliases,
        near: 1,
        optic: { name: o.name, click: c?.click, across: c?.across },
        detail: c && clickText(c, c.unit),
      })),
    )
    const known = own.map((optic, i) => ({
      id: `own ${i}`,
      aliases: [],
      near: 0,
      own: true as const,
      optic,
      detail: clickText(optic),
    }))
    return [...known, ...listed].map(({ detail, ...c }) => ({ ...c, name: c.optic.name, ...(detail && { detail }) }))
  }, [optics, own, display, t])
  return (
    <SuggestField
      {...field}
      choices={choices}
      isFailed={useCatalogueFailed(loadListedOptics)}
      onFocus={ask}
      onPick={(id) => {
        const picked = choices.find((c) => c.id === id)
        if (picked) onPick(picked.optic)
      }}
    />
  )
}
