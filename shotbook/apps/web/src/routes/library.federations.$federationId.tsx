import { faceFederations, findById } from '@rangefoundry/range-catalog'
import { FederationRecord, useText } from '@rangefoundry/range-ui'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useCatalogue } from '../catalog.ts'
import { filteredLink, RecordPage } from '../library-links.tsx'

export const Route = createFileRoute('/library/federations/$federationId')({ component: FederationScreen })

function FederationScreen(): ReactElement {
  const t = useText()
  const { federationId } = Route.useParams()
  const catalogue = useCatalogue()
  const record = catalogue && findById(catalogue.federations, federationId)
  return (
    <RecordPage
      kind="federations"
      loaded={catalogue !== undefined}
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
          <FederationRecord
            federation={federation}
            disciplines={own > 0 ? filteredLink('disciplines', { federation: federation.id }, own) : own}
            faces={on > 0 ? filteredLink('faces', { federation: federation.id }, on) : on}
          />
        )
      }}
    </RecordPage>
  )
}
