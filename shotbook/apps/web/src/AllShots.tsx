/** Where the hits lie over time: the shots of several sessions on their target, how close together, and how their centre went. */
import { NativeSelect, Stack, Text, Title } from '@mantine/core'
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
  useTargetZoom,
  useText,
} from '@rangefoundry/range-ui'
import type { Point } from '@rangefoundry/session-model'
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

/** The `shots` within 1.25 times the outer ring of `face`, for one far off would make the target too small to read; all where no ring says what is far, or where most of them are. */
function nearOf(shots: readonly Point[], face: TargetFace | undefined): readonly Point[] {
  const [ring] = face?.rings ?? []
  if (!ring) return shots
  const { diameter, height = diameter } = ring
  // from the diameter, mm, to a radius, m
  const reach = 1.25 / 2000
  const near = shots.filter((p) => Math.abs(p.x) <= diameter.value * reach && Math.abs(p.y) <= height.value * reach)
  return near.length * 2 > shots.length ? near : shots
}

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
  const zoom = useTargetZoom(nearOf(shots, face), face)
  const d = forSizes(display, true)
  const isOff = offset && (offset.x !== 0 || offset.y !== 0)
  const sessions = [...new Set(placed.map((p) => p.session))]
  // the newest first
  const days = [...new Set([sessions.at(-1), sessions[0]].flatMap((s) => s?.date ?? []))]
  return (
    <div>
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
        zoom={zoom}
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

/** The groups of each target with hits of two sessions, that with most hits first. */
const byHits = (of: readonly PlacedGroup[], records: ScoringRecords): PlacedGroup[][] => {
  const hitsOn = (placed: readonly PlacedGroup[]) =>
    placed.reduce((n, p) => n + (statsOf(p.group, records).shape?.shots.length ?? 0), 0)
  return spotsOf(of).toSorted((a, b) => hitsOn(b) - hitsOn(a))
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

/** One target, in one piece on paper: its name, its results, then its hits. */
function Spot(
  props: Parameters<typeof OnFace>[0] & {
    /** The field above it says the name. */
    isChoice: boolean
  },
): ReactElement {
  const { isChoice, ...of } = props
  return (
    <Stack gap="xs" style={{ breakInside: 'avoid' }}>
      <Text fw={700} hidden={isChoice}>
        {unbroken(of.name)}
      </Text>
      <Scores of={of.placed} records={of.records} />
      <OnFace {...of} />
    </Stack>
  )
}

/** The hits of the groups `of`, newest first, on one target, that with most hits until another is chosen. Nothing without two sessions on one: a single one has its shots on its own page. Where nothing is drawn for want of `open` groups, it says what they wait for. */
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
  /** The face the page is about: its pictures are chosen by the distance alone. */
  onFace?: string | undefined
  /** All targets, one below the other. */
  onPaper?: boolean
}): ReactElement | null {
  const { of, open = [], records, faces, byDistance = false, onFace, onPaper = false } = props
  const t = useText()
  const { display } = useSettings()
  const faceOf = ({ faceId = '' }: PlacedGroup) => findById(faces, faceId)
  const nameOf = (p: PlacedGroup) => {
    const { faceId, distance } = p
    const name = faceId === undefined ? t('position.aim') : (faceOf(p)?.name ?? faceId)
    return byDistance && distance !== undefined ? `${name}, ${shown('range', display, distance)}` : name
  }
  const optionOf = (p: PlacedGroup) =>
    p.faceId !== undefined && p.faceId === onFace && p.distance !== undefined
      ? shown('range', display, p.distance)
      : nameOf(p)
  const [picked, setPicked] = useState('')
  const spots = useMemo(() => byHits(of, records), [of, records])
  const placed = spots.find(([p]) => p?.spot === picked) ?? spots[0]
  const [one] = placed ?? []
  const isChoice = spots.length > 1 && !onPaper
  const sessions = new Set([...of, ...open].map((p) => p.session))
  if (!placed && (open.length === 0 || sessions.size < 2)) return null
  return (
    <Stack component="section" gap="xs" maw={480}>
      <Title order={2} size="h4">
        {props.title ?? t('position.title')}
      </Title>
      {isChoice && (
        <NativeSelect
          className="hits-target"
          label={t(onFace === undefined ? 'position.target' : 'setup.distance')}
          value={one?.spot}
          onChange={(e) => setPicked(e.currentTarget.value)}
          data={spots.flatMap(([p]) => (p ? [{ value: p.spot, label: unbroken(optionOf(p)) }] : []))}
          maw="100%"
          style={{ alignSelf: 'start' }}
        />
      )}
      {spots.flatMap((all) => {
        const [first] = all
        if (!first || !(onPaper || all === placed)) return []
        // other shots start with a view of their own
        const key = all.map((p) => `${p.session.id} ${p.group.id}`).join()
        return <Spot key={key} {...{ placed: all, records, isChoice }} face={faceOf(first)} name={nameOf(first)} />
      })}
      <Notes left={open.length} isNone={!placed} />
    </Stack>
  )
}
