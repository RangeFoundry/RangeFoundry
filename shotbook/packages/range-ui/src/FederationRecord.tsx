import type { Federation } from '@rangefoundry/range-catalog'
import type { ReactElement, ReactNode } from 'react'
import { countryNames } from './catalogue-lists.ts'
import { ExternalLink, Facts } from './RecordParts.tsx'
import { useText } from './text.ts'

/** A federation of the catalogue: its country, its site and its rules, and links to the lists of what it has here. */
export function FederationRecord(props: {
  federation: Federation
  disciplines: ReactNode
  faces: ReactNode
}): ReactElement {
  const t = useText()
  const { federation: f, disciplines, faces } = props
  return (
    <Facts
      label={f.name}
      facts={[
        [t('library.country'), countryNames(t)(f.country)],
        [t('library.website'), f.website && <ExternalLink href={f.website} />],
        [t('library.rules'), f.rules && <ExternalLink href={f.rules} />],
        [t('library.disciplines'), disciplines],
        [t('library.faces'), faces],
      ]}
    />
  )
}
