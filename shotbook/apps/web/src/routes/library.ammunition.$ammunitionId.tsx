import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, useText } from '@rangefoundry/range-ui'
import { ammunitionOf, isListedId, lotsOf, type OwnAmmunition } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useMemo } from 'react'
import { weightLabel } from '../ammunition-text.ts'
import { Batches } from '../BatchSheet.tsx'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { useListedAmmunition, withOneId } from '../listed-ammunition.ts'
import { useSizeText } from '../load-text.ts'
import { ListedAmmunitionActions, OwnAmmunitionActions } from '../OwnAmmunitionSheet.tsx'
import { OwnRecord, useOwnStats } from '../OwnStats.tsx'
import { useSettings } from '../settings.tsx'
import { readStats } from '../stats-address.ts'
import { UndoNotice } from '../UndoNotice.tsx'

export const Route = createFileRoute('/library/ammunition/$ammunitionId')({
  component: AmmunitionScreen,
  validateSearch: readStats,
})

/** One of the user's own, or of the list, which also knows the maker. */
type Shown = OwnAmmunition & { maker?: string }

/** Gives all that is known of ammunition, but for its name, each value under what it is. */
function useAmmunitionFacts(): (ammunition: Shown, link: RecordLink) => [string, ReactNode][] {
  const t = useText()
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  return (ammunition, link) => {
    const { maker, kind, cartridgeId, bullet, bulletWeight, headSize, lot, notes, load = {} } = ammunition
    const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
    return [
      [t('list.maker'), maker],
      [t('ammunition.kind'), t(`ammunition.kind.${kind}`)],
      [t('setup.cartridge'), cartridge ? link('cartridges', cartridge) : cartridgeId],
      [t('ammunition.bullet'), bullet],
      [t(weightLabel(kind)), sizeText('bulletWeight', bulletWeight)],
      [t('ammunition.bulletDiameter'), sizeText('bulletDiameter', ammunition.bulletDiameter)],
      [t('ammunition.bulletForm'), ammunition.bulletForm],
      [t('ammunition.headSize'), sizeText('headSize', headSize)],
      [t('ammunition.powder'), load.powder],
      [t('ammunition.charge'), sizeText('charge', load.charge)],
      [t('ammunition.overallLength'), sizeText('overallLength', load.overallLength)],
      [t('ammunition.baseToOgive'), sizeText('baseToOgive', load.baseToOgive)],
      [t('ammunition.primer'), load.primer],
      [t('ammunition.case'), load.case],
      [t('ammunition.caseLength'), sizeText('caseLength', load.caseLength)],
      [t('ammunition.crimp'), load.crimp],
      [t('ammunition.neckTension'), load.neckTension],
      // those of an own load have a list of their own
      [t('ammunition.lot'), kind === 'load' ? undefined : lot],
      [t('weapon.notes'), notes && <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{notes}</span>],
    ]
  }
}

function AmmunitionScreen(): ReactElement {
  const t = useText()
  const { ammunitionId } = Route.useParams()
  const address = Route.useSearch()
  const navigate = Route.useNavigate()
  const book = useBook()
  const { ready } = book
  const { language } = useSettings().display
  const cartridges = useCartridges()
  const knownOf = useAmmunitionFacts()
  const stats = useOwnStats('ammunition', {
    id: ammunitionId,
    address,
    onChange: (search) => void navigate({ search, state: true, replace: true, resetScroll: false }),
  })
  const { listed, isLoading } = useListedAmmunition(ammunitionId)
  // with what was shot of it under an id it had before
  const file = useMemo(
    () => withOneId(book.file, listed ? [listed] : [], ammunitionId),
    [book.file, listed, ammunitionId],
  )
  const isOfList = isListedId(ammunitionId)
  // before the list has loaded, and once it has no such one, by what the file says
  const found: Shown | undefined = listed ? { ...listed, id: ammunitionId } : ammunitionOf(file, { ammunitionId })
  // a deleted one has its page while groups name it
  const record = !isOfList && found?.retired && !stats.isUsed ? undefined : found
  const factsOf = (ammunition: Shown, link: RecordLink) => {
    // that of the list has those the sessions say
    const lot = isOfList && lotsOf(file, ammunition.id).join(', ')
    return (
      <Facts
        label={ammunition.name}
        facts={[
          ...knownOf({ ...ammunition, ...(lot && { lot }) }, link),
          [t('stat.shotsInAll'), formatNumber(stats.shotsInAll, 0, language)],
        ]}
      />
    )
  }
  return (
    <>
      <RecordPage
        kind="ammunition"
        loaded={ready && (record !== undefined || !isLoading)}
        record={record}
        unknown={t('ammunition.unknown')}
        print={(own) => ({
          own,
          ...stats.printed,
          // on paper a name leads nowhere
          facts: factsOf(own, (_, { name }) => name),
          whole: stats.isNamed && (own.cartridgeId === undefined || cartridges !== undefined),
        })}
      >
        {(own) => (
          <OwnRecord
            stats={stats}
            line={[
              t(isOfList ? `ammunition.kind.${own.kind}` : 'ammunition.isOwn'),
              findById(cartridges ?? [], own.cartridgeId ?? '')?.name,
            ]}
            facts={factsOf(own, recordLink)}
            section={own.kind === 'load' ? { title: t('batch.all'), content: <Batches ammunition={own} /> } : undefined}
            actions={
              isOfList ? (
                <ListedAmmunitionActions listed={own} />
              ) : (
                !own.retired && <OwnAmmunitionActions ammunition={own} />
              )
            }
          />
        )}
      </RecordPage>
      <UndoNotice undo={book} />
    </>
  )
}
