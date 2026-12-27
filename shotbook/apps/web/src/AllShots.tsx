/** The shots of the last sessions of a discipline on its target: where they lie, how close together, and how many tens and nines they are. */
import { SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import {
  aboutText,
  forSizes,
  hasBulls,
  shownOffset,
  Tally,
  TargetView,
  tallyText,
  useText,
} from '@rangefoundry/range-ui'
import {
  type FaceShots,
  fewForEllipse,
  type PastResult,
  type ScoringRecords,
  shotScores,
  shotsByFace,
} from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { useSettings } from './settings.tsx'

/** So many sessions at most: older ones say little of today. */
const mostSessions = 10

/** One bull of a sheet of several, on which the shots of all of them are drawn. */
const oneBull = ({ bulls: _, paper: __, ...face }: TargetFace): TargetFace => face

/** The shots on `face` with their density and centre. */
function OnFace({ of, face, name }: { of: FaceShots; face: TargetFace | undefined; name: string }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { shots, stats, offset } = of
  const { shape } = stats
  const isOff = offset && (offset.x !== 0 || offset.y !== 0)
  return (
    <div>
      <Text fw={700}>{name}</Text>
      <TargetView
        label={name}
        display={display}
        face={face && hasBulls(face) ? oneBull(face) : face}
        overlays={[{ label: t('stat.shots'), shots }]}
        // the cross alone: a line to it, or its distance, would say a direction
        stats={{ ...stats, aimOffset: undefined, shape: shape && { ...shape, aim: shape.centre } }}
        show={offset ? ['density', 'offset'] : ['density']}
      />
      {offset && (
        <Text size="sm">
          {isOff
            ? t('results.centre', {
                place: aboutText(shownOffset('length', forSizes(display, true), offset, t), stats.estimated),
              })
            : t('results.centreOpen')}
        </Text>
      )}
      {shots.length < fewForEllipse && <Text size="sm">{t('overlay.few', { n: fewForEllipse })}</Text>}
    </div>
  )
}

/** Nothing for a single session, whose own page has its shots; `of` are the results, newest first. */
export function AllShots(props: {
  of: readonly PastResult[]
  records: ScoringRecords
  /** Those of `records`, to draw. */
  faces: readonly TargetFace[]
  inTenths: boolean
}): ReactElement | null {
  const { records, faces, inTenths } = props
  const t = useText()
  const { display } = useSettings()
  const last = props.of.slice(0, mostSessions)
  const onFaces = shotsByFace(last, records)
  if (last.length < 2 || onFaces.length === 0) return null
  // every shot, as in the picture, also where only the best of a match count
  const scores = shotScores({ groups: last.flatMap((r) => r.groups) }, records)
  return (
    <Stack component="section" gap="xs" maw={onFaces.length > 1 ? 960 : 480}>
      <Title order={2} size="h4">
        {t('results.allShots', { n: last.length })}
      </Title>
      <Tally of={tallyText(scores, inTenths, display)} />
      <SimpleGrid cols={{ base: 1, sm: Math.min(onFaces.length, 2) }}>
        {onFaces.map((of) => {
          const face = findById(faces, of.faceId)
          return <OnFace key={of.faceId} of={of} face={face} name={face?.name ?? of.faceId} />
        })}
      </SimpleGrid>
      <Text size="sm" c="dimmed">
        {t('overlay.densityMeaning')}
      </Text>
    </Stack>
  )
}
