import { Box } from '@mantine/core'
import { findById, isOwnDiscipline } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { newSession } from '@rangefoundry/session-model'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { useCatalogue, useTargetFaces } from '../catalog.ts'
import { DisciplineDesigner } from '../DisciplineDesigner.tsx'
import { listBefore } from '../library-address.ts'
import { readAddress } from '../read-address.ts'
import { DisciplinePicker } from '../SetupBar.tsx'
import { AnchorLink, PageHead } from '../ui.tsx'

/** `from` is the discipline to copy, `edit` the user's own one to change. */
export const Route = createFileRoute('/library/design')({ component: DesignScreen, validateSearch: readAddress })

const nowhere = { session: newSession('') }

/** A discipline to start from. */
function Template(): ReactElement {
  const t = useText()
  const navigate = Route.useNavigate()
  return (
    <Box mb="md">
      <DisciplinePicker
        place={nowhere}
        label={t('discipline.fromTemplate')}
        action={t('discipline.fromTemplate')}
        value={undefined}
        onChange={(from) => from !== undefined && void navigate({ search: { from }, replace: true })}
      />
    </Box>
  )
}

function DesignScreen(): ReactElement {
  const t = useText()
  const { from, edit } = Route.useSearch()
  const { ready } = useBook()
  const catalogue = useCatalogue()
  const faces = useTargetFaces()
  if (!ready || !catalogue || !faces) return <CatalogueLoading />
  const id = edit ?? from
  const known = edit === undefined ? catalogue.disciplines : catalogue.disciplines.filter(isOwnDiscipline)
  const start = findById(known, String(id ?? ''))
  const isUnknown = id !== undefined && !start
  const title = t(edit === undefined ? 'discipline.add' : 'discipline.edit')
  return (
    <>
      <PageHead
        title={isUnknown ? t('discipline.unknown') : title}
        back={
          <AnchorLink to="/library" search={listBefore('disciplines')}>
            {t('nav.library')}
          </AnchorLink>
        }
      />
      {id === undefined && <Template />}
      {!isUnknown && (
        <DisciplineDesigner
          key={id ?? ''}
          id={edit === undefined ? undefined : start?.id}
          start={start}
          disciplines={catalogue.disciplines}
          faces={faces}
        />
      )}
    </>
  )
}
