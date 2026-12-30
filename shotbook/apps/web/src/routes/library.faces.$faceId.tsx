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
import { useBook } from '../book.tsx'
import { useCatalogue } from '../catalog.ts'
import { filteredLink, RecordPage, recordLink } from '../library-links.tsx'
import { OwnFaceActions } from '../OwnFaceSheet.tsx'
import { faceNow, OwnRecord, type OwnStats, useOwnStats } from '../OwnStats.tsx'
import { useSettings } from '../settings.tsx'
import { readStats } from '../stats-address.ts'

export const Route = createFileRoute('/library/faces/$faceId')({
  component: FaceScreen,
  validateSearch: readStats,
})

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
        <Text className="link-line">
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

/** The page of a face, with what was shot on it where there is any. */
function FacePage({ id, stats }: { id: string; stats?: OwnStats }): ReactElement {
  const t = useText()
  const { ready } = useBook()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const record = catalogue && findById(catalogue.faces, id)
  return (
    <RecordPage
      kind="faces"
      loaded={ready && catalogue !== undefined}
      record={record}
      unknown={t('face.unknown')}
      print={(face) => ({ face, shot: stats?.printed })}
    >
      {(face) => {
        if (!catalogue) return null
        const facts = (
          <>
            {isOwnFace(face) && <OwnFaceActions id={face.id} name={face.name} />}
            <FaceRecord
              face={face}
              federation={findById(catalogue.federations, face.federation)}
              display={display}
              link={recordLink}
            />
            {!isOwnFace(face) && <Disciplines face={face} catalogue={catalogue} />}
          </>
        )
        const owner = isOwnFace(face) ? t('face.own') : ownerText(catalogue.federations, face.federation, t)
        return stats ? <OwnRecord stats={stats} line={[owner]} facts={facts} /> : facts
      }}
    </RecordPage>
  )
}

function ShotFacePage({ id }: { id: string }): ReactElement {
  const navigate = Route.useNavigate()
  const stats = useOwnStats('face', {
    id,
    address: Route.useSearch(),
    onChange: (search) => void navigate({ search, state: true, replace: true, resetScroll: false }),
  })
  return <FacePage id={id} stats={stats} />
}

function FaceScreen(): ReactElement {
  const { faceId } = Route.useParams()
  const { file } = useBook()
  // one never shot has no use for the cartridges, 66 kB, that a score needs
  const isShot = file.sessions.some((s) => s.groups.some((g) => faceNow(file, g) === faceId))
  return isShot ? <ShotFacePage key={faceId} id={faceId} /> : <FacePage id={faceId} />
}
