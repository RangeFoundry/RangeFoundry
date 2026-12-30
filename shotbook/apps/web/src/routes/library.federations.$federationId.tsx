import { faceFederations, findById } from '@rangefoundry/range-catalog'
import { FederationRecord, useText } from '@rangefoundry/range-ui'
import { newestFirst } from '@rangefoundry/session-model'
import { cutTo, usesOf } from '@rangefoundry/session-stats'
import { createFileRoute } from '@tanstack/react-router'
import { type ReactElement, useMemo } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCatalogue } from '../catalog.ts'
import { useDetails } from '../DetailsLine.tsx'
import { filteredLink, RecordPage } from '../library-links.tsx'
import { Disciplines, rowsOf } from '../RecordStats.tsx'
import { useResults } from '../Results.tsx'
import { useIdsOf } from '../StatsFilter.tsx'
import { useDisciplinesOf } from '../shot-disciplines.ts'

export const Route = createFileRoute('/library/federations/$federationId')({ component: FederationScreen })

/** The disciplines of a federation, by the ids `of`, that the user has shot, over all sessions, as their own pages have them. */
function Yours({ of }: { of: ReadonlySet<string> }): ReactElement {
  const t = useText()
  const { file } = useBook()
  const results = useResults()
  const idsOf = useIdsOf()
  const rows = useMemo(() => {
    const sessions = cutTo(newestFirst(file), () => true)
    const groups = new Set(sessions.flatMap((s) => s.groups))
    return results ? rowsOf(results, { sessions, groups, chosen: {} }, idsOf).filter((row) => of.has(row.id)) : []
  }, [file, results, idsOf, of])
  if (!results) return <CatalogueLoading />
  return (
    <Disciplines title={t('library.yours')} {...{ rows, results }} left={{ linkTo: () => ({}), mixedIn: () => [] }} />
  )
}

function FederationScreen(): ReactElement {
  const t = useText()
  const { federationId } = Route.useParams()
  const catalogue = useCatalogue()
  const { file, ready } = useBook()
  const idsOf = useDisciplinesOf()
  const details = useDetails()
  const yours = useMemo(() => {
    const shot = usesOf(file.sessions, idsOf)
    const its = catalogue?.disciplines.filter((d) => d.federation === federationId && shot.has(d.id)) ?? []
    return new Set(its.map((d) => d.id))
  }, [file, idsOf, catalogue, federationId])
  const record = catalogue && findById(catalogue.federations, federationId)
  return (
    <RecordPage
      kind="federations"
      loaded={ready && catalogue !== undefined}
      record={record}
      unknown={t('federation.unknown')}
      print={(federation) => ({ federation })}
    >
      {(federation) => {
        if (!catalogue) return null
        const { disciplines, faces } = catalogue
        const own = disciplines.filter((d) => d.federation === federation.id).length
        const on = [...faceFederations(faces, disciplines).values()].filter((f) => f.includes(federation.id)).length
        return (
          <>
            {yours.size > 0 && (
              <>
                {details.line()}
                <Yours of={yours} />
                {details.heading}
              </>
            )}
            <FederationRecord
              federation={federation}
              disciplines={own > 0 ? filteredLink('disciplines', { federation: federation.id }, own) : own}
              faces={on > 0 ? filteredLink('faces', { federation: federation.id }, on) : on}
            />
          </>
        )
      }}
    </RecordPage>
  )
}
