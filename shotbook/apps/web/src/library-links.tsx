/** Links between the lists and the pages of the Library. */
import { dayText } from '@rangefoundry/locale-format'
import { type RecordKind, useText } from '@rangefoundry/range-ui'
import { findSession, shownName } from '@rangefoundry/session-model'
import { useLocation } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { addressOf, type LibraryKind, listBefore, statsBefore } from './library-address.ts'
import type { PrintablePage } from './PrintPages.tsx'
import { useSettings } from './settings.tsx'
import type { StatsAddress } from './stats-address.ts'
import { AnchorLink, ButtonLink, PageHead, PrintButton } from './ui.tsx'

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** The session whose page led to that of a record, which leads back to it. */
    session?: string
  }
}

/** The page of a record; that of a cartridge, a weapon or an ammunition narrowed `by` what the statistics are, or with the way back to the `session` it is linked from. */
export const recordLink = (
  kind: LibraryKind,
  { id, name }: { id: string; name: string },
  by: StatsAddress = {},
  session?: string,
): ReactElement => {
  const more = { search: by, ...(session !== undefined && { state: { session } }) }
  if (kind === 'cartridges')
    return (
      <AnchorLink to="/library/cartridges/$cartridgeId" params={{ cartridgeId: id }} {...more}>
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
      <AnchorLink to="/library/weapons/$weaponId" params={{ weaponId: id }} {...more}>
        {name}
      </AnchorLink>
    )
  if (kind === 'ammunition')
    return (
      <AnchorLink to="/library/ammunition/$ammunitionId" params={{ ammunitionId: id }} {...more}>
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

/** Back to the session whose page led here, else to the statistics or the list last shown. */
function Back({ kind }: { kind: LibraryKind }): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { language } = useSettings().display
  const state = useLocation({ select: (l) => l.state.session })
  // as the page opened: while the next one loads, the address is that of the next
  const [from] = useState(state)
  const session = from === undefined ? undefined : findSession(file, from)
  if (session)
    return (
      <AnchorLink to="/sessions/$sessionId" params={{ sessionId: session.id }}>
        {shownName(session) ?? dayText(session.date, language)}
      </AnchorLink>
    )
  const stats = statsBefore()
  return stats ? (
    <AnchorLink to="/stats" search={stats}>
      {t('nav.stats')}
    </AnchorLink>
  ) : (
    <AnchorLink to="/library" search={listBefore(kind)}>
      {t('nav.library')}
    </AnchorLink>
  )
}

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
  return (
    <>
      <PageHead
        title={record?.name ?? unknown}
        back={<Back kind={kind} />}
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
