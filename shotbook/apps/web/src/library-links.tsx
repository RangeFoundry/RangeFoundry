/** Links between the lists and the pages of the Library. */
import { type RecordKind, useText } from '@rangefoundry/range-ui'
import type { ReactElement, ReactNode } from 'react'
import { CatalogueLoading } from './CatalogueState.tsx'
import { addressOf, type LibraryKind, listBefore, statsBefore } from './library-address.ts'
import type { PrintablePage } from './PrintPages.tsx'
import type { StatsAddress } from './stats-address.ts'
import { AnchorLink, ButtonLink, PageHead, PrintButton } from './ui.tsx'

/** The page of a record; that of a cartridge, a weapon or an ammunition narrowed `by` what the statistics are. */
export const recordLink = (
  kind: LibraryKind,
  { id, name }: { id: string; name: string },
  by: StatsAddress = {},
): ReactElement => {
  if (kind === 'cartridges')
    return (
      <AnchorLink to="/library/cartridges/$cartridgeId" params={{ cartridgeId: id }} search={by}>
        {name}
      </AnchorLink>
    )
  if (kind === 'faces')
    return (
      <AnchorLink to="/library/faces/$faceId" params={{ faceId: id }}>
        {name}
      </AnchorLink>
    )
  if (kind === 'disciplines')
    return (
      <AnchorLink to="/library/disciplines/$disciplineId" params={{ disciplineId: id }}>
        {name}
      </AnchorLink>
    )
  if (kind === 'weapons')
    return (
      <AnchorLink to="/library/weapons/$weaponId" params={{ weaponId: id }} search={by}>
        {name}
      </AnchorLink>
    )
  if (kind === 'ammunition')
    return (
      <AnchorLink to="/library/ammunition/$ammunitionId" params={{ ammunitionId: id }} search={by}>
        {name}
      </AnchorLink>
    )
  return (
    <AnchorLink to="/library/federations/$federationId" params={{ federationId: id }}>
      {name}
    </AnchorLink>
  )
}

/** A list with filters set, such as the disciplines of a federation. */
export const filteredLink = (kind: RecordKind, filters: Record<string, string>, text: ReactNode): ReactElement => (
  <AnchorLink
    to="/library"
    search={addressOf(kind, { chosen: Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, [v]])) })}
  >
    {text}
  </AnchorLink>
)

/** The page of one record under its name; a line while the records load, or `unknown` when there is no such one. */
export function RecordPage<T extends { name: string }>(props: {
  kind: LibraryKind
  /** Whether the records have loaded. */
  loaded: boolean
  record: T | undefined
  unknown: string
  children: (record: T) => ReactNode
  /** What the printer gets of it, where it has a page of its own on paper. */
  print?: ((record: T) => PrintablePage) | undefined
  /** Beside the title, in place of `print`. */
  actions?: ReactNode
}): ReactElement {
  const t = useText()
  const { kind, loaded, record, unknown, children, print, actions } = props
  if (!loaded) return <CatalogueLoading />
  const stats = statsBefore()
  const back = stats ? (
    <AnchorLink to="/stats" search={stats}>
      {t('nav.stats')}
    </AnchorLink>
  ) : (
    <AnchorLink to="/library" search={listBefore(kind)}>
      {t('nav.library')}
    </AnchorLink>
  )
  return (
    <>
      <PageHead
        title={record?.name ?? unknown}
        back={back}
        actions={record && (print ? <PrintButton of={print(record)} /> : actions)}
      />
      {record ? (
        children(record)
      ) : (
        <ButtonLink className="words-wrap" to="/library" search={addressOf(kind)}>
          {t('library.go')}
        </ButtonLink>
      )}
    </>
  )
}
