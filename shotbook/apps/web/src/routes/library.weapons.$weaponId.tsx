import { Box } from '@mantine/core'
import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, useText } from '@rangefoundry/range-ui'
import { newestFirst, type OwnWeapon, ownWeapons } from '@rangefoundry/session-model'
import { placedGroups } from '@rangefoundry/session-stats'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, useMemo } from 'react'
import { AllShots } from '../AllShots.tsx'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnWeaponActions } from '../OwnWeaponSheet.tsx'
import { SessionRows } from '../SessionRows.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { clickText } from '../sight.ts'
import { shotsWith } from '../weapon-use.ts'

export const Route = createFileRoute('/library/weapons/$weaponId')({ component: WeaponScreen })

/** Where the hits of the weapon `id` lie, in any discipline and without one. */
function Hits({ id }: { id: string }): ReactElement | null {
  const { sessions } = useBook().file
  const { faces, disciplines, cartridges } = useScoring()
  const records = useMemo(
    () => faces && disciplines && cartridges && { faces, disciplines, cartridges },
    [faces, disciplines, cartridges],
  )
  const hits = useMemo(
    () => records && placedGroups(sessions, records, (g) => g.weaponId === id),
    [sessions, records, id],
  )
  return records && hits ? (
    <Box mt="lg">
      <AllShots of={hits.placed} open={hits.open} records={records} faces={records.faces} byDistance />
    </Box>
  ) : null
}

function WeaponScreen(): ReactElement {
  const t = useText()
  const { weaponId } = Route.useParams()
  const { file, ready } = useBook()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const factsOf = (weapon: OwnWeapon, link: RecordLink) => {
    const { cartridgeId, notes } = weapon
    const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
    return (
      <Facts
        label={weapon.name}
        facts={[
          [t('setup.cartridge'), cartridge ? link('cartridges', cartridge) : cartridgeId],
          [t('weapon.click'), weapon.click && clickText(weapon.click, display)],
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
      record={ownWeapons(file).find((w) => w.id === weaponId)}
      unknown={t('weapon.unknown')}
      print={(weapon) => ({
        weapon,
        // on paper a name leads nowhere
        facts: factsOf(weapon, (_, { name }) => name),
        whole: weapon.cartridgeId === undefined || cartridges !== undefined,
      })}
    >
      {(weapon) => (
        <>
          {factsOf(weapon, recordLink)}
          <OwnWeaponActions weapon={weapon} />
          <Hits id={weapon.id} />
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
