import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, useText } from '@rangefoundry/range-ui'
import { newestFirst, type OwnAmmunition, ownAmmunition } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'
import { weightLabel } from '../ammunition-text.ts'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { useSizeText } from '../load-text.ts'
import { OwnAmmunitionActions } from '../OwnAmmunitionSheet.tsx'
import { SessionRows } from '../SessionRows.tsx'
import { useSettings } from '../settings.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { shotsWith } from '../weapon-use.ts'

addEnglish(enAmmunition)

export const Route = createFileRoute('/library/ammunition/$ammunitionId')({ component: AmmunitionScreen })

/** Gives all that is known of ammunition, but for its name, each value under what it is. */
function useAmmunitionFacts(): (ammunition: OwnAmmunition, link: RecordLink) => [string, ReactNode][] {
  const t = useText()
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  return ({ kind, cartridgeId, bullet, bulletWeight, headSize, lot, notes, load = {} }, link) => {
    const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
    return [
      [t('ammunition.kind'), t(`ammunition.kind.${kind}`)],
      [t('setup.cartridge'), cartridge ? link('cartridges', cartridge) : cartridgeId],
      [t('ammunition.bullet'), bullet],
      [t(weightLabel(kind)), sizeText('bulletWeight', bulletWeight)],
      [t('ammunition.headSize'), sizeText('headSize', headSize)],
      [t('ammunition.powder'), load.powder],
      [t('ammunition.charge'), sizeText('charge', load.charge)],
      [t('ammunition.overallLength'), sizeText('overallLength', load.overallLength)],
      [t('ammunition.baseToOgive'), sizeText('baseToOgive', load.baseToOgive)],
      [t('ammunition.primer'), load.primer],
      [t('ammunition.case'), load.case],
      [t('ammunition.lot'), lot],
      [t('weapon.notes'), notes && <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{notes}</span>],
    ]
  }
}

function AmmunitionScreen(): ReactElement {
  const t = useText()
  const { ammunitionId } = Route.useParams()
  const book = useBook()
  const { file, ready } = book
  const { language } = useSettings().display
  const cartridges = useCartridges()
  const knownOf = useAmmunitionFacts()
  const factsOf = (ammunition: OwnAmmunition, link: RecordLink) => {
    const n = shotsWith(file.sessions, ammunition.id, 'ammunitionId')
    return (
      <Facts
        label={ammunition.name}
        facts={[...knownOf(ammunition, link), [t('stat.shots'), formatNumber(n, 0, language)]]}
      />
    )
  }
  return (
    <>
      <RecordPage
        kind="ammunition"
        loaded={ready}
        record={ownAmmunition(file).find((a) => a.id === ammunitionId)}
        unknown={t('ammunition.unknown')}
        print={(own) => ({
          own,
          usedAs: 'ammunitionId',
          // on paper a name leads nowhere
          facts: factsOf(own, (_, { name }) => name),
          whole: own.cartridgeId === undefined || cartridges !== undefined,
        })}
      >
        {(own) => (
          <>
            {factsOf(own, recordLink)}
            <OwnAmmunitionActions ammunition={own} />
            <SessionRows
              sessions={newestFirst(file).filter((s) => s.groups.some((g) => g.ammunitionId === own.id))}
              none={t('weapon.noSessions')}
              shots={(s) => shotsWith([s], own.id, 'ammunitionId')}
            />
          </>
        )}
      </RecordPage>
      <UndoNotice undo={book} />
    </>
  )
}
