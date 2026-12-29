import { formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, useText } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  isListedId,
  lotsOf,
  newestFirst,
  type OwnAmmunition,
  ownAmmunition,
} from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useMemo } from 'react'
import { weightLabel } from '../ammunition-text.ts'
import { useBook } from '../book.tsx'
import { useCartridges } from '../catalog.ts'
import { RecordPage, recordLink } from '../library-links.tsx'
import { useListedAmmunition, withOneId } from '../listed-ammunition.ts'
import { useSizeText } from '../load-text.ts'
import { ListedAmmunitionActions, OwnAmmunitionActions } from '../OwnAmmunitionSheet.tsx'
import { OwnHits } from '../OwnHits.tsx'
import { SessionRows } from '../SessionRows.tsx'
import { useSettings } from '../settings.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { shotsWith } from '../weapon-use.ts'

export const Route = createFileRoute('/library/ammunition/$ammunitionId')({ component: AmmunitionScreen })

/** One of the user's own, or of the list, which also knows the maker. */
type Shown = OwnAmmunition & { maker?: string }

/** Gives all that is known of ammunition, but for its name, each value under what it is. */
function useAmmunitionFacts(): (ammunition: Shown, link: RecordLink) => [string, ReactNode][] {
  const t = useText()
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  return ({ maker, kind, cartridgeId, bullet, bulletWeight, headSize, lot, notes, load = {} }, link) => {
    const cartridge = cartridgeId === undefined ? undefined : findById(cartridges ?? [], cartridgeId)
    return [
      [t('list.maker'), maker],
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
  const { ready } = book
  const { language } = useSettings().display
  const cartridges = useCartridges()
  const knownOf = useAmmunitionFacts()
  const { listed, isLoading } = useListedAmmunition(ammunitionId)
  // with what was shot of it under an id it had before
  const file = useMemo(
    () => withOneId(book.file, listed ? [listed] : [], ammunitionId),
    [book.file, listed, ammunitionId],
  )
  // before the list has loaded, and once it has no such one, by what the file says
  const ofList = listed ? { ...listed, id: ammunitionId } : ammunitionOf(file, { ammunitionId })
  const record: Shown | undefined = isListedId(ammunitionId)
    ? ofList
    : ownAmmunition(file).find((a) => a.id === ammunitionId)
  const factsOf = (ammunition: Shown, link: RecordLink) => {
    const n = shotsWith(file.sessions, ammunition.id, 'ammunitionId')
    // that of the list has those the sessions say
    const lot = lotsOf(file, ammunition.id).join(', ')
    return (
      <Facts
        label={ammunition.name}
        facts={[
          ...knownOf({ ...ammunition, ...(lot && { lot }) }, link),
          [t('stat.shots'), formatNumber(n, 0, language)],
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
          usedAs: 'ammunitionId',
          file,
          // on paper a name leads nowhere
          facts: factsOf(own, (_, { name }) => name),
          whole: own.cartridgeId === undefined || cartridges !== undefined,
        })}
      >
        {(own) => (
          <>
            {factsOf(own, recordLink)}
            {isListedId(own.id) ? <ListedAmmunitionActions listed={own} /> : <OwnAmmunitionActions ammunition={own} />}
            <OwnHits of="ammunitionId" id={own.id} file={file} />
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
