import { Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, RecordRows, useMoreRows, useText } from '@rangefoundry/range-ui'
import { newestFirst, ownWeapons, shownName } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnWeaponActions } from '../OwnWeaponSheet.tsx'
import { useSettings } from '../settings.tsx'
import { clickText } from '../sight.ts'
import { AnchorLink } from '../ui.tsx'
import { shotsWith } from '../weapon-use.ts'

export const Route = createFileRoute('/library/weapons/$weaponId')({ component: WeaponScreen })

/** The sessions with the weapon, newest first, each with the shots fired with it. */
function Sessions({ weaponId }: { weaponId: string }): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const sessions = newestFirst(file).filter((s) => s.groups.some((g) => g.weaponId === weaponId))
  const [shown, end] = useMoreRows(sessions.length)
  return (
    <>
      <Title order={2} size="h4" mt="lg" mb="xs">
        {t('nav.sessions')} ({formatNumber(sessions.length, 0, display.language)})
      </Title>
      {sessions.length === 0 && <Text>{t('weapon.noSessions')}</Text>}
      <RecordRows
        label={t('nav.sessions')}
        rows={sessions.slice(0, shown).map((s) => {
          const [day, name] = [dayText(s.date, display.language), shownName(s)]
          return {
            id: s.id,
            name: (
              <AnchorLink to="/sessions/$sessionId" params={{ sessionId: s.id }}>
                {name ?? day}
              </AnchorLink>
            ),
            facts: [name && day, s.place, t('count.shots', { n: shotsWith([s], weaponId) })]
              .filter(Boolean)
              .join(' · '),
          }
        })}
      />
      {end}
    </>
  )
}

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
            <Sessions weaponId={weapon.id} />
          </>
        )
      }}
    </RecordPage>
  )
}
