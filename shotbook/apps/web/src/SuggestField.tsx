/** Text fields that suggest products of the lists while the user types. */
import { Autocomplete, Text } from '@mantine/core'
import { findById, search } from '@rangefoundry/range-catalog'
import { type Choice, useText } from '@rangefoundry/range-ui'
import { type ReactElement, useMemo, useState } from 'react'
import { recordsHook, useCartridges } from './catalog.ts'
import { useSizeText } from './load-text.ts'
import { type ListedBullet, loadListedBullets, loadListedPowders } from './product-lists.ts'

const useBullets = recordsHook(loadListedBullets)
const usePowders = recordsHook(loadListedPowders)

/** So many suggestions at most: more letters find the rest. */
const most = 20

interface FieldProps {
  label: string
  value: string
  onChange: (text: string) => void
}

/** Any text may stay: nothing has to be picked. The choices may load once the field `onFocus` has the focus. */
function SuggestField(
  props: FieldProps & {
    choices: readonly Choice[] | undefined
    onFocus: () => void
    onPick?: (id: string) => void
  },
): ReactElement {
  const { label, value, onChange, choices = [], onFocus, onPick } = props
  const t = useText()
  const found = useMemo(() => search(choices, value, (c) => c.near ?? 0).slice(0, most), [choices, value])
  return (
    <Autocomplete
      label={label}
      placeholder={t('weapon.optional')}
      autoComplete="off"
      value={value}
      onChange={onChange}
      onFocus={onFocus}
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
  )
}

export function PowderField(props: FieldProps): ReactElement {
  const [wanted, setWanted] = useState(false)
  return <SuggestField {...props} choices={usePowders(wanted)} onFocus={() => setWanted(true)} />
}

/** How far the diameter of a bullet may be from that of its cartridge, mm: a .308 bullet has 7.82 mm, C.I.P. gives 7.85. */
const calibreSlack = 0.1

/** The bullets of the calibre of `cartridgeId` come first. */
export function BulletField(
  props: FieldProps & { cartridgeId: string | undefined; onPick: (bullet: ListedBullet) => void },
): ReactElement {
  const { cartridgeId = '', onPick, ...field } = props
  const [wanted, setWanted] = useState(false)
  const bullets = useBullets(wanted)
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  const calibre = findById(cartridges ?? [], cartridgeId)?.bulletDiameter?.value
  const choices = useMemo(
    () =>
      bullets?.map((b): Choice => {
        const detail = [sizeText('bulletWeight', b.weight), sizeText('overallLength', b.diameter)].join(' · ')
        return {
          id: b.id,
          name: b.name,
          detail,
          aliases: [b.name, ...b.aliases].map((name) => `${name} ${detail}`),
          near: calibre === undefined || Math.abs(b.diameter * 1000 - calibre) < calibreSlack ? 0 : 1,
        }
      }),
    [bullets, calibre, sizeText],
  )
  return (
    <SuggestField
      {...field}
      choices={choices}
      onFocus={() => setWanted(true)}
      onPick={(id) => {
        const bullet = findById(bullets ?? [], id)
        if (bullet) onPick(bullet)
      }}
    />
  )
}
