import { findById } from '@rangefoundry/range-catalog'
import { type RecordLink, useText } from '@rangefoundry/range-ui'
import { isListedId, type OwnWeapon, weaponOf } from '@rangefoundry/session-model'
import { createFileRoute, Outlet, useParams } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { GunPage } from '../GunPage.tsx'
import { useBeside } from '../layout.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { OwnRecord, useOwnStats } from '../OwnStats.tsx'
import { OwnWeaponActions } from '../OwnWeaponSheet.tsx'
import { readStats } from '../stats-address.ts'
import { UndoNotice } from '../UndoNotice.tsx'
import { PrintButton } from '../ui.tsx'
import { WeaponChanges } from '../WeaponChanges.tsx'
import { WeaponFacts } from '../WeaponFacts.tsx'

export const Route = createFileRoute('/library/weapons/$weaponId')({
  component: WeaponScreen,
  validateSearch: readStats,
})

function WeaponScreen(): ReactElement {
  const { weaponId } = Route.useParams()
  const { changeId } = useParams({ strict: false })
  const { file, ready } = useBook()
  const undo = <UndoNotice undo={useBook()} />
  const isBeside = useBeside()
  if (isListedId(weaponId)) return <GunPage id={weaponId} />
  const page = <OwnWeaponPage id={weaponId} />
  if (changeId === undefined || !ready || !weaponOf(file, { weaponId }))
    return (
      <>
        {page}
        {undo}
      </>
    )
  return (
    <>
      <div className={isBeside ? 'weapon-beside' : undefined}>
        {isBeside ? <div>{page}</div> : <OwnWeaponPage id={weaponId} isPaper />}
        <div>
          <Outlet />
        </div>
      </div>
      {undo}
    </>
  )
}

/** The page of a weapon; with `isPaper` only what it prints, for a screen of its own that has none. */
function OwnWeaponPage({ id, isPaper = false }: { id: string; isPaper?: boolean }): ReactElement {
  const t = useText()
  const { file, ready } = useBook()
  const address = Route.useSearch()
  const navigate = Route.useNavigate()
  const cartridges = useCartridges()
  const stats = useOwnStats('weapon', {
    id,
    address,
    onChange: (search) => void navigate({ search, state: true, replace: true, resetScroll: false }),
  })
  // a deleted one has its page while groups name it
  const found = weaponOf(file, { weaponId: id })
  const cartridgeOf = ({ cartridgeId = '' }: OwnWeapon) => findById(cartridges ?? [], cartridgeId)
  const factsOf = (weapon: OwnWeapon, link: RecordLink) => (
    <WeaponFacts {...{ weapon, link }} cartridge={cartridgeOf(weapon)} shotsInAll={stats.shotsInAll} />
  )
  const print = (weapon: OwnWeapon) => ({
    own: weapon,
    ...stats.printed,
    // on paper a name leads nowhere
    facts: factsOf(weapon, (_, { name }) => name),
    whole: stats.isNamed && (weapon.cartridgeId === undefined || cartridges !== undefined),
  })
  if (isPaper) return <div hidden>{found && <PrintButton of={print(found)} />}</div>
  return (
    <>
      <RecordPage
        kind="weapons"
        loaded={ready}
        record={found?.retired && !stats.isUsed ? undefined : found}
        unknown={t('weapon.unknown')}
        print={print}
      >
        {(weapon) => (
          <OwnRecord
            stats={stats}
            line={[t('weapon.isOwn'), cartridgeOf(weapon)?.name]}
            facts={factsOf(weapon, recordLink)}
            section={{ title: t('change.all'), content: <WeaponChanges weapon={weapon} /> }}
            actions={!weapon.retired && <OwnWeaponActions weapon={weapon} />}
          />
        )}
      </RecordPage>
    </>
  )
}
