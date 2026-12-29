/** A gun of the list, to read, and to copy into a weapon of the user's own. */
import { Button } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, useText } from '@rangefoundry/range-ui'
import { useNavigate } from '@tanstack/react-router'
import { Fragment, type ReactElement, useState } from 'react'
import { amountText } from './amounts.ts'
import { useCartridges } from './catalog.ts'
import { RecordPage, recordLink } from './library-links.tsx'
import { anyVariant, barrelText, type ListedGun, useGunList } from './listed-guns.ts'
import { OwnWeaponSheet } from './OwnWeaponSheet.tsx'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'

/** Each of `rows` on a line of its own; nothing without one, as the list leaves out what it does not know. */
const lines = (rows: readonly (string | ReactElement)[]): ReactElement[] | undefined =>
  rows.length === 0
    ? undefined
    : rows.map((row, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the lines of a gun do not change
        <Fragment key={i}>
          {i > 0 && <br />}
          {row}
        </Fragment>
      ))

function GunFacts({ gun }: { gun: ListedGun }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const nameOf = (id: string) => findById(cartridges ?? [], id)?.name ?? id
  const { cartridgeIds = [] } = anyVariant(gun)
  const barrels = gun.variants.flatMap(({ barrelLength, cartridgeIds: own = [] }) => {
    if (barrelLength === undefined) return []
    const names = cartridgeIds.length > 1 && own.length > 0 && `: ${own.map(nameOf).join(', ')}`
    return [`${barrelText(barrelLength, display)}${names || ''}`]
  })
  const clicks = new Set(gun.variants.flatMap((v) => v.click ?? []))
  return (
    <Facts
      label={gun.name}
      facts={[
        [t('list.maker'), gun.maker],
        [t('ammunition.kind'), gun.type && t(`gun.${gun.type}`)],
        [t('setup.cartridge'), lines(cartridgeIds.map((id) => recordLink('cartridges', { id, name: nameOf(id) })))],
        [t('weapon.barrelLength'), lines(barrels)],
        [t('weapon.click'), lines([...clicks].map((c) => amountText(c, clickUnits(display), display.language)))],
      ]}
    />
  )
}

export function GunPage({ id }: { id: string }): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const list = useGunList(true)
  const [adding, setAdding] = useState(false)
  return (
    <RecordPage
      kind="weapons"
      loaded={list.note === undefined}
      record={list.find(id)}
      unknown={t('weapon.unknown')}
      print={({ name }) => ({ screen: name })}
    >
      {(gun) => (
        <>
          <GunFacts gun={gun} />
          <Button className="words-wrap" onClick={() => setAdding(true)}>
            {t('weapon.copy')}
          </Button>
          <OwnWeaponSheet
            opened={adding}
            onClose={() => setAdding(false)}
            listed={gun}
            onSaved={(weapon) => void navigate({ to: '/library/weapons/$weaponId', params: { weaponId: weapon.id } })}
          />
        </>
      )}
    </RecordPage>
  )
}
