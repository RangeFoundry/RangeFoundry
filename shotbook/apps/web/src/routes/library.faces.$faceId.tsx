import { Text, Title } from '@mantine/core'
import {
  compareDisciplines,
  disciplineChoice,
  disciplinesOn,
  findById,
  isOwnFace,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import { type Catalogue, FaceRecord, ownerText, pageSize, RecordRows, shown, useText } from '@rangefoundry/range-ui'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useCatalogue } from '../catalog.ts'
import { filteredLink, RecordPage, recordLink } from '../library-links.tsx'
import { OwnFaceActions } from '../OwnFaceSheet.tsx'
import { useSettings } from '../settings.tsx'

export const Route = createFileRoute('/library/faces/$faceId')({ component: FaceScreen })

/** The disciplines shot on the face; one has hundreds, so past a page of them a link leads to the whole list. Without one, the events it states itself. */
function Disciplines({ face, catalogue }: { face: TargetFace; catalogue: Catalogue }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const on = disciplinesOn(face.id, catalogue.disciplines).toSorted(compareDisciplines)
  const events = on.length === 0 ? face.events : []
  return (
    <>
      <Title order={2} size="h4" mt="lg" mb="xs">
        {t('face.disciplines')}
      </Title>
      {on.length + events.length === 0 && <Text>{t('face.noDisciplines')}</Text>}
      {on.length > pageSize && (
        <Text py={10}>
          {filteredLink('disciplines', { face: face.id }, `${t('library.disciplines')} (${on.length})`)}
        </Text>
      )}
      <RecordRows
        label={t('face.disciplines')}
        rows={[
          ...on.slice(0, pageSize).map((d) => ({
            id: d.id,
            name: recordLink('disciplines', d),
            facts: disciplineChoice(d, ownerText(catalogue.federations, d.federation, t)).detail,
          })),
          ...events.map((e) => ({ id: e.id, name: e.name, facts: shown('range', display, e.distance.value / 1000) })),
        ]}
      />
    </>
  )
}

function FaceScreen(): ReactElement {
  const t = useText()
  const { faceId } = Route.useParams()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const record = catalogue && findById(catalogue.faces, faceId)
  return (
    <RecordPage
      kind="faces"
      loaded={catalogue !== undefined}
      record={record}
      unknown={t('face.unknown')}
      print={(face) => ({ face })}
    >
      {(face) =>
        catalogue && (
          <>
            <FaceRecord
              face={face}
              federation={findById(catalogue.federations, face.federation)}
              display={display}
              link={recordLink}
            />
            {isOwnFace(face) ? (
              <OwnFaceActions id={face.id} name={face.name} />
            ) : (
              <Disciplines face={face} catalogue={catalogue} />
            )}
          </>
        )
      }
    </RecordPage>
  )
}
