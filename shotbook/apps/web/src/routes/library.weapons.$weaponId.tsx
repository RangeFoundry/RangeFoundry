import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, useText } from '@rangefoundry/range-ui'
import { isListedId, newestFirst, type OwnWeapon, ownWeapons } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { amountText, lengthUnits } from '../amounts.ts'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { GunPage } from '../GunPage.tsx'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnHits } from '../OwnHits.tsx'
import { OwnWeaponActions } from '../OwnWeaponSheet.tsx'
import { SessionRows } from '../SessionRows.tsx'
import { useSettings } from '../settings.tsx'
import { clickUnits } from '../sight.ts'
import { shotsWith } from '../weapon-use.ts'

export const Route = createFileRoute('/library/weapons/$weaponId')({ component: WeaponScreen })

function WeaponScreen(): ReactElement {
  const { weaponId } = Route.useParams()
  return isListedId(weaponId) ? <GunPage id={weaponId} /> : <OwnWeaponPage id={weaponId} />
}

function OwnWeaponPage({ id }: { id: string }): ReactElement {
  const t = useText()
  const { file, ready } = useBook()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const factsOf = (weapon: OwnWeapon, link: RecordLink) => {
    const { cartridgeId, notes, click, barrelLength, variant } = weapon
    const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
    return (
      <Facts
        label={weapon.name}
        facts={[
          [t('setup.cartridge'), cartridge ? link('cartridges', cartridge) : cartridgeId],
          [t('weapon.variant'), variant],
          [
            t('weapon.barrelLength'),
            barrelLength && amountText(barrelLength, lengthUnits(display, 'barrelLength'), display.language),
          ],
          [t('weapon.click'), click && amountText(click, clickUnits(display), display.language)],
          [
            t('weapon.notes'),
            notes && <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{notes}</span>,
          ],
          [t('stat.shots'), formatNumber(shotsWith(file.sessions, weapon.id), 0, display.language)],
        ]}
      />
    )
  }
  return (
    <RecordPage
      kind="weapons"
      loaded={ready}
      record={ownWeapons(file).find((w) => w.id === id)}
      unknown={t('weapon.unknown')}
      print={(weapon) => ({
        own: weapon,
        usedAs: 'weaponId',
        // on paper a name leads nowhere
        facts: factsOf(weapon, (_, { name }) => name),
        whole: weapon.cartridgeId === undefined || cartridges !== undefined,
      })}
    >
      {(weapon) => (
        <>
          {factsOf(weapon, recordLink)}
          <OwnWeaponActions weapon={weapon} />
          <OwnHits of="weaponId" id={weapon.id} />
          <SessionRows
            sessions={newestFirst(file).filter((s) => s.groups.some((g) => g.weaponId === weapon.id))}
            none={t('weapon.noSessions')}
            shots={(s) => shotsWith([s], weapon.id)}
          />
        </>
      )}
    </RecordPage>
  )
}
