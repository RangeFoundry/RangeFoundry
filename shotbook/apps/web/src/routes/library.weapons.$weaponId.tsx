import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, useText } from '@rangefoundry/range-ui'
import { newestFirst, ownWeapons } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnWeaponActions } from '../OwnWeaponSheet.tsx'
import { SessionRows } from '../SessionRows.tsx'
import { useSettings } from '../settings.tsx'
import { clickText } from '../sight.ts'
import { shotsWith } from '../weapon-use.ts'

export const Route = createFileRoute('/library/weapons/$weaponId')({ component: WeaponScreen })

function WeaponScreen(): ReactElement {
  const t = useText()
  const { weaponId } = Route.useParams()
  const { file, ready } = useBook()
  const { display } = useSettings()
  const cartridges = useCartridges()
  return (
    <RecordPage
      kind="weapons"
      loaded={ready}
      record={ownWeapons(file).find((w) => w.id === weaponId)}
      unknown={t('weapon.unknown')}
    >
      {(weapon) => {
        const { cartridgeId, notes } = weapon
        const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
        return (
          <>
            <Facts
              label={weapon.name}
              facts={[
                [t('setup.cartridge'), cartridge ? recordLink('cartridges', cartridge) : cartridgeId],
                [t('weapon.click'), weapon.click && clickText(weapon.click, display)],
                [
                  t('weapon.notes'),
                  notes && <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{notes}</span>,
                ],
                [t('stat.shots'), formatNumber(shotsWith(file.sessions, weapon.id), 0, display.language)],
              ]}
            />
            <OwnWeaponActions weapon={weapon} />
            <SessionRows
              sessions={newestFirst(file).filter((s) => s.groups.some((g) => g.weaponId === weapon.id))}
              none={t('weapon.noSessions')}
              shots={(s) => shotsWith([s], weapon.id)}
            />
          </>
        )
      }}
    </RecordPage>
  )
}
