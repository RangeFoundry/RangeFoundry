/** Text fields that suggest products of the lists while the user types. */
import { Autocomplete, Box, Text } from '@mantine/core'
import { fixedNumber } from '@rangefoundry/locale-format'
import { findById, search } from '@rangefoundry/range-catalog'
import { type Choice, unbroken, useText } from '@rangefoundry/range-ui'
import { conversions } from '@rangefoundry/units'
import { type ReactElement, useMemo } from 'react'
import { askedRecordsHook, useCartridges, useCatalogueFailed } from './catalog.ts'
import { useSizeText } from './load-text.ts'
import { type ListedBullet, loadListedBullets, loadListedPowders } from './product-lists.ts'
import { useSettings } from './settings.tsx'

const useBullets = askedRecordsHook(loadListedBullets)
const usePowders = askedRecordsHook(loadListedPowders)

/** So many suggestions at most: more letters find the rest. */
const most = 20

interface FieldProps {
  label: string
  value: string
  onChange: (text: string) => void
  /** Typed by hand, not picked. */
  onTyped?: () => void
}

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
  const found = useMemo(() => search(choices, value, (c) => c.near ?? 0).slice(0, most), [choices, value])
  return (
    <Box>
      <Autocomplete
        label={label}
        placeholder={t('weapon.optional')}
        autoComplete="off"
        value={value}
        onChange={onChange}
        onFocus={onFocus}
        onInput={onTyped}
        openOnFocus={false}
        // placed on the page it would widen it on a phone, and all of the app with it
        comboboxProps={{ floatingStrategy: 'fixed' }}
        {...(onPick && { onOptionSubmit: onPick })}
        data={found.map(({ id, name }) => ({ value: id, label: name }))}
        // they are what the search found, in its order
        filter={({ options }) => options}
        renderOption={({ option }) => {
          const choice = findById(found, option.value)
          return (
            <span>
              {choice?.name}
              {choice?.detail && (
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
      </Text>
    </Box>
  )
}

export function PowderField(props: FieldProps): ReactElement {
  const { records, ask } = usePowders()
  return <SuggestField {...props} choices={records} isFailed={useCatalogueFailed(loadListedPowders)} onFocus={ask} />
}

/** About a thousandth of an inch, mm: bullets that differ less are of one calibre. */
const calibreStep = 0.03

/** How far a bullet is from `calibre`, the largest one the cartridge allows, both in mm: a .308 bullet has 7.82 mm of 7.85. A thicker one is further off. */
const stepsFrom = (calibre: number, diameter: number) =>
  Math.floor((diameter > calibre ? 2 * (diameter - calibre) : calibre - diameter) / calibreStep)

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
        const inches = fixedNumber(b.diameter / conversions.in.factor, 3, language)
        const detail = [sizeText('bulletWeight', b.weight), unbroken(`${inches} in`)].join(' · ')
        return {
          id: b.id,
          name: b.name,
          detail,
          aliases: [b.name, ...b.aliases].map((name) => `${name} ${detail}`),
          near: calibre === undefined ? 0 : stepsFrom(calibre, b.diameter * 1000),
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
