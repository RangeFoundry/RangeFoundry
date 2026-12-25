import { Paper, SimpleGrid, Title } from '@mantine/core'
import {
  type Discipline,
  type DisciplineTarget,
  distanceText,
  type Federation,
  findById,
  type Sighters,
  scoringOf,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import type { ReactElement } from 'react'
import { shotsOf } from './catalogue-lists.ts'
import { type Display, shown } from './format.ts'
import { ExternalLink, Facts, type RecordLink } from './RecordParts.tsx'
import { useText } from './text.ts'

/** One stage of a discipline: its face, its shots and how a hole counts there. */
function Target(props: {
  discipline: Discipline
  target: DisciplineTarget
  faces: readonly TargetFace[]
  display: Display
  link: RecordLink
}): ReactElement {
  const t = useText()
  const { discipline, target, faces, display, link } = props
  const face = findById(faces, target.faceId)
  const gauge = face?.events.find((e) => e.id === target.eventId)?.gauge
  const scoring = face ? scoringOf({ ...discipline, targets: [target] }, new Map([[face.id, face]])) : []
  return (
    <Paper withBorder p="sm">
      <Title order={3} size="h5" mb="xs">
        {target.stage ?? t('setup.face')}
      </Title>
      <Facts
        label={target.stage ?? t('setup.face')}
        facts={[
          [t('library.face'), face ? link('faces', face) : target.faceId],
          [t('stat.shots'), target.shots],
          [t('discipline.series'), target.seriesShots],
          [t('discipline.sighters'), target.sighters === 'unlimited' ? t('discipline.unlimited') : target.sighters],
          [
            t('library.scoring'),
            [
              ...scoring.map((s) => t(`library.scoring.${s}`)),
              ...(discipline.tenths ? [t('score.inTenths')] : []),
            ].join(', ') || undefined,
          ],
          [t('discipline.gauge'), gauge && shown('length', display, gauge.value / 1000)],
        ]}
      />
    </Paper>
  )
}

/** A discipline of the catalogue: what its rules state, and each stage with its face. */
export function DisciplineRecord(props: {
  discipline: Discipline
  federation: Federation | undefined
  faces: readonly TargetFace[]
  display: Display
  link: RecordLink
}): ReactElement {
  const t = useText()
  const { discipline: d, federation, faces, display, link } = props
  const count = (s: Sighters | undefined) => (s === 'unlimited' ? t('discipline.unlimited') : s)
  return (
    <>
      <Facts
        label={d.name}
        facts={[
          [t('library.federation'), federation ? link('federations', federation) : d.federation],
          [t('discipline.number'), d.number],
          [t('setup.distance'), distanceText(d.distance)],
          [t('library.firearm'), d.firearm && t(`library.firearm.${d.firearm}`)],
          [t('stat.shots'), shotsOf(d) || undefined],
          [t('discipline.series'), d.seriesShots],
          [t('discipline.sighters'), count(d.sighters)],
          [t('library.rules'), federation?.rules && <ExternalLink href={federation.rules} />],
        ]}
      />
      <Title order={2} size="h4" mb="xs">
        {t('library.faces')}
      </Title>
      <SimpleGrid cols={{ base: 1, md: 2 }} mb="lg">
        {d.targets.map((target) => (
          <Target
            key={`${target.faceId} ${target.eventId} ${target.stage}`}
            discipline={d}
            target={target}
            faces={faces}
            display={display}
            link={link}
          />
        ))}
      </SimpleGrid>
    </>
  )
}
