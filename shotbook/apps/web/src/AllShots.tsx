/** Where the hits lie over time: the shots of several sessions on their target, how close together, and how their centre went. */
import { NativeSelect, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import {
  aboutText,
  type Display,
  forSizes,
  hasBulls,
  shown,
  shownOffset,
  Tally,
  TargetView,
  tallyText,
  unbroken,
  useText,
} from '@rangefoundry/range-ui'
import {
  changeFrom,
  countedShots,
  fewForEllipse,
  groupTotal,
  type HitPosition,
  hitPosition,
  type PlacedGroup,
  type ScoringRecords,
  type ShotGroup,
  shotScores,
  spotsOf,
  statsOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useMemo, useState } from 'react'
import { useSettings } from './settings.tsx'

addEnglish(enProgress)

/** One bull of a sheet of several, on which the shots of all of them are drawn. */
const oneBull = ({ bulls: _, paper: __, ...face }: TargetFace): TargetFace => face

/** Whether the centre moved from the older sessions to the newer ones, or from how many on that shows. */
function Moved({ of, d }: { of: HitPosition; d: Display }): ReactElement {
  const t = useText()
  const { moved, several, stats } = of
  if (!moved)
    return (
      <Text size="sm" {...(!several && { c: 'dimmed' })}>
        {several ? t(`position.${several}`) : t('position.tooFew', { n: changeFrom })}
      </Text>
    )
  const place = shownOffset('length', d, moved, t)
  const isSame = !/[1-9]/.test(place)
  return (
    <>
      <Text size="sm">
        {t(isSame ? 'position.same' : 'position.moved', { n: moved.n, place: aboutText(place, stats.estimated) })}
      </Text>
      {!isSame && (
        <Text size="sm" c="dimmed">
          {t('position.rare')}
        </Text>
      )}
    </>
  )
}

/** The shots of `placed`, which are of one spot, on `face`, or on a grid around the point of aim, with their density, their centre and those of the sessions. */
function OnFace(props: {
  placed: readonly PlacedGroup[]
  records: ScoringRecords
  face: TargetFace | undefined
  name: string
}): ReactElement {
  const { placed, records, face, name } = props
  const t = useText()
  const { display } = useSettings()
  const of = useMemo(() => hitPosition(placed, records), [placed, records])
  const { shots, stats, offset, trail, moved, several } = of
  const { shape } = stats
  const d = forSizes(display, true)
  const isOff = offset && (offset.x !== 0 || offset.y !== 0)
  const sessions = [...new Set(placed.map((p) => p.session))]
  // the newest first
  const days = [...new Set([sessions.at(-1), sessions[0]].flatMap((s) => s?.date ?? []))]
  return (
    <div>
      <Text fw={700}>{unbroken(name)}</Text>
      <Text size="sm" mb={4}>
        {[
          t('results.sessions', { n: sessions.length }),
          t('count.shots', { n: shots.length }),
          days.map((day) => dayText(day, display.language)).join(' – '),
        ].join(' · ')}
      </Text>
      <TargetView
        label={name}
        display={display}
        face={face && hasBulls(face) ? oneBull(face) : face}
        overlays={[{ label: t('stat.shots'), shots }]}
        // the cross alone: a line to it, or its distance, would say a direction; the shots are drawn already
        stats={{ ...stats, aimOffset: undefined, shape: shape && { ...shape, shots: [], aim: shape.centre } }}
        show={offset ? ['density', 'offset'] : ['density']}
        trail={trail?.centres}
      />
      {offset && (
        <Text size="sm">
          {isOff
            ? t('results.centre', { place: aboutText(shownOffset('length', d, offset, t), stats.estimated) })
            : t('results.centreOpen')}
        </Text>
      )}
      {/* many sessions in one month have no trail, but may have moved */}
      {(trail || moved || several) && <Moved of={of} d={d} />}
      {trail && (
        <Text size="sm" c="dimmed">
          {t(`position.${trail.step}`)}
        </Text>
      )}
      {shots.length < fewForEllipse && <Text size="sm">{t('overlay.few', { n: fewForEllipse })}</Text>}
    </div>
  )
}

/** What the shots scored, in tenths where all of the groups count them; nothing where some of them have no score, or lie around their point of aim, where there are no rings. */
function Scores(props: { of: readonly PlacedGroup[]; records: ScoringRecords }): ReactElement | null {
  const { of, records } = props
  const { display } = useSettings()
  if (of.some((p) => p.faceId === undefined)) return null
  const groups = of.map((p) => p.group)
  // every shot, as in the picture, also where only the best of a match count
  const scores = shotScores({ groups }, records)
  const isAll = scores.length === groups.reduce((n, g) => n + countedShots(statsOf(g, records)), 0)
  const inTenths = groups.every((g) => groupTotal(g, records)?.countsTenths)
  return <Tally of={isAll ? tallyText(scores, inTenths, display) : undefined} />
}

/** So many targets stand side by side; of more one is chosen. */
const mostBeside = 2

/** Which of the groups `of` show: those of the `picked` spot, where there are more than fit beside each other. */
function shownOf(of: readonly PlacedGroup[], picked: string) {
  const spots = spotsOf(of).flatMap(([first]) => first ?? [])
  const isChoice = spots.length > mostBeside
  const one = spots.find((p) => p.spot === picked) ?? spots[0]
  const shows = isChoice ? spots.filter((p) => p === one) : spots
  const by = Map.groupBy(of, (p) => p.spot)
  return { choices: isChoice ? spots : [], one, drawn: shows.map((p) => ({ p, placed: by.get(p.spot) ?? [] })) }
}

/** How many groups are `left` out, and how the pictures are read, unless there `isNone`. */
function Notes({ left, isNone }: { left: number; isNone: boolean }): ReactElement {
  const t = useText()
  return (
    <>
      {left > 0 && (
        <Text size="sm" c="dimmed">
          {t('position.open', { groups: t('count.groups', { n: left }) })}
        </Text>
      )}
      {!isNone && (
        <Text size="sm" c="dimmed">
          {`${t('position.sight')} ${t('overlay.densityMeaning')}`}
        </Text>
      )}
    </>
  )
}

/** The hits of the groups `of`, newest first, by their target. Nothing without two sessions on one: a single one has its shots on its own page. Where nothing is drawn for want of `open` groups, it says what they wait for. */
export function AllShots(props: {
  of: readonly PlacedGroup[]
  /** Those left out until their distance or their face is known. */
  open?: readonly ShotGroup[]
  title?: string
  records: ScoringRecords
  /** Those of `records`, to draw. */
  faces: readonly TargetFace[]
  /** The groups are of several distances, which stand beside the names of the targets. */
  byDistance?: boolean
}): ReactElement | null {
  const { of, open = [], records, faces, byDistance = false } = props
  const t = useText()
  const { display } = useSettings()
  const nameOf = ({ faceId, distance }: PlacedGroup) => {
    const name = faceId === undefined ? t('position.aim') : (findById(faces, faceId)?.name ?? faceId)
    return byDistance && distance !== undefined ? `${name}, ${shown('range', display, distance)}` : name
  }
  const [picked, setPicked] = useState('')
  const { choices, one, drawn } = useMemo(() => shownOf(of, picked), [of, picked])
  const all = useMemo(() => drawn.flatMap((d) => d.placed), [drawn])
  const isNone = drawn.length === 0
  const sessions = new Set([...of, ...open].map((p) => p.session))
  if (isNone && (open.length === 0 || sessions.size < 2)) return null
  return (
    <Stack component="section" gap="xs" maw={drawn.length > 1 ? 960 : 480}>
      <Title order={2} size="h4">
        {props.title ?? t('position.title')}
      </Title>
      {choices.length > 0 && (
        <NativeSelect
          label={t('setup.face')}
          value={one?.spot}
          onChange={(e) => setPicked(e.currentTarget.value)}
          data={choices.map((p) => ({ value: p.spot, label: nameOf(p) }))}
          maw="100%"
          style={{ alignSelf: 'start' }}
        />
      )}
      <Scores of={all} records={records} />
      <SimpleGrid cols={{ base: 1, sm: Math.max(drawn.length, 1) }}>
        {drawn.map(({ p, placed }) => (
          <OnFace
            key={p.spot}
            placed={placed}
            records={records}
            face={p.faceId === undefined ? undefined : findById(faces, p.faceId)}
            name={nameOf(p)}
          />
        ))}
      </SimpleGrid>
      <Notes left={open.length} isNone={isNone} />
    </Stack>
  )
}
