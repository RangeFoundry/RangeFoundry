/** Where the hits lie over time: the shots of several sessions on their target, how close together, and how their centre went. */
import { Box, NativeSelect, SegmentedControl, Stack, Text, Title } from '@mantine/core'
import { useWindowEvent } from '@mantine/hooks'
import { dayText } from '@rangefoundry/locale-format'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import {
  aboutText,
  forSizes,
  HeatLegend,
  hasBulls,
  isWindowOpen,
  isX,
  RingBars,
  ringCounts,
  shown,
  shownOffset,
  Tally,
  TargetView,
  type TargetViewProps,
  tallyText,
  unbroken,
  useTargetZoom,
  useText,
} from '@rangefoundry/range-ui'
import type { Group, Point } from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  changeFrom,
  countedShots,
  fewForEllipse,
  type GroupStats,
  groupTotal,
  type HitMap,
  type HitPosition,
  type HitStep,
  hitMap,
  hitPosition,
  hitScores,
  type PlacedGroup,
  type ScoringRecords,
  type ShotGroup,
  scoreOf,
  shotScores,
  spotsOf,
  statsOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enHeat, enHoles, enProgress } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, type ReactNode, useMemo, useState } from 'react'
import { useBook } from './book.tsx'
import { ringsOf } from './group-result.ts'
import { HitsTimeline, StepTargets } from './HitsTimeline.tsx'
import { useOnPaper } from './print-page.tsx'
import { useSettings } from './settings.tsx'

addEnglish(enProgress)
addEnglish(enHeat)
// what the bars are called
addEnglish(enHoles)

/** One bull of a sheet of several, on which the shots of all of them are drawn; any other face as it is. */
function oneBull(face: TargetFace): TargetFace {
  const { bulls: _, paper: __, ...bull } = face
  return hasBulls(face) ? bull : face
}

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

/** What the picture starts at: the densest three quarters of many hits and the whole black, else the shots near the face. */
function viewedOf(shots: readonly Point[], face: TargetFace | undefined, map: HitMap | undefined): readonly Point[] {
  if (!map) return nearOf(shots, face)
  const w = face?.blackDiameter.value ?? 0
  const h = face?.blackHeight?.value ?? w
  const black = [-1, 1].map((side) => ({ x: si<'length'>((side * w) / 2000), y: si<'length'>((side * h) / 2000) }))
  return [...map.most.flat(), ...black]
}

/** Whether the centre moved from the older sessions to the newer ones, or from how many on that shows. */
function Moved({ of }: { of: HitPosition }): ReactElement | null {
  const t = useText()
  const d = forSizes(useSettings().display, true)
  const { offset, moved, several, stats } = of
  if (!offset) return null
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

/** The diameter of the holes of `placed`, m, the largest where they differ; 0 where nothing says it. */
const holeOf = (placed: readonly PlacedGroup[], records: ScoringRecords) =>
  placed.reduce((most, { group }) => {
    const score = scoreOf(group, records)
    const own = Math.max(0, ...group.shots.map((s) => s.holeDiameter ?? 0))
    return Math.max(most, own, (score && !('issue' in score) && score.hole) || 0)
  }, 0)

/** The groups of several sessions whose rings rest on no assumption, which alone count over time; of one session all, as it says so itself. */
function useSure(placed: readonly PlacedGroup[], records: ScoringRecords): ReadonlySet<Group> {
  const { file } = useBook()
  return useMemo(() => {
    const isOne = placed.every((p) => p.session === placed[0]?.session)
    return new Set(placed.filter((p) => isOne || !cartridgeOpen(file, p.session, p.group, records)).map((p) => p.group))
  }, [placed, records, file])
}

/** What the shots of `placed` scored, without those scored on an assumption: a bar for each ring, of a few in one line. Nothing where some of them have no score, or lie around their point of aim, where there are no rings. */
function useScores(placed: readonly PlacedGroup[], records: ScoringRecords, faces: readonly TargetFace[]) {
  const { display } = useSettings()
  const [litName, onLight] = useState<string>()
  const [one] = placed
  const isOnFace = one?.faceId !== undefined
  const sure = useSure(placed, records)
  const groups = [...sure]
  // every shot, as in the picture, also where only the best of a match count
  const scores = shotScores({ groups }, records)
  const isAll =
    isOnFace && groups.length > 0 && scores.length === groups.reduce((n, g) => n + countedShots(statsOf(g, records)), 0)
  const inTenths = groups.every((g) => groupTotal(g, records)?.countsTenths)
  const misses = groups.reduce((n, g) => n + (g.misses ?? 0), 0)
  const bars = isAll ? ringCounts(scores, ringsOf(faces, one?.faceId), display, misses) : undefined
  const lit = bars?.find((ring) => ring.name === litName)
  useWindowEvent('keydown', (e) => {
    if (e.key === 'Escape' && lit && !e.defaultPrevented && !isWindowOpen()) onLight(undefined)
  })
  // by its place among all shots of the picture
  const each =
    lit &&
    placed.flatMap(({ group: g }) => (hitScores(g, records) ?? []).map((score) => (sure.has(g) ? score : undefined)))
  return {
    tally: isAll ? tallyText(scores, inTenths, display) : undefined,
    bars,
    lit: lit && each && { name: lit.name, has: (i: number) => each[i]?.value === lit.value && isX(each[i]) === lit.x },
    onLight,
  }
}

/** Where the centre of all shots lies. Of `isOne` session nothing says whether that may be chance. */
function Centre({ of, isOne }: { of: HitPosition; isOne: boolean }): ReactElement {
  const t = useText()
  const d = forSizes(useSettings().display, true)
  const { shots, stats, offset } = of
  const clear = offset && (offset.x !== 0 || offset.y !== 0) ? offset : undefined
  const at = isOne ? stats.shape?.centre : clear
  return (
    <>
      {offset && (
        <Text size="sm">
          {at
            ? t('results.centre', { place: aboutText(shownOffset('length', d, at, t), stats.estimated) })
            : t('results.centreOpen')}
        </Text>
      )}
      {shots.length < fewForEllipse && <Text size="sm">{t('overlay.few', { n: fewForEllipse })}</Text>}
    </>
  )
}

/** The bars of the scores, and with `onLight` as buttons; of a few shots what each scored. */
function Scores(
  props: Pick<ReturnType<typeof useScores>, 'bars' | 'tally' | 'lit' | 'onLight'> & { onPaper: boolean },
) {
  const { bars, tally, lit, onLight, onPaper } = props
  const t = useText()
  if (!bars) return <Tally of={tally} />
  return (
    <Box my="xs">
      {onPaper ? (
        <RingBars of={bars} label={tally ?? ''} />
      ) : (
        <RingBars of={bars} label={t('stat.score')} lit={lit?.name} onLight={onLight} />
      )}
    </Box>
  )
}

interface OnFaceProps {
  placed: readonly PlacedGroup[]
  records: ScoringRecords
  faces: readonly TargetFace[]
  name: string
  /** The field above it says the name. */
  isChoice: boolean
  /** There is nothing to tap. */
  onPaper?: boolean | undefined
}

/** The name, how many sessions and shots, and from when to when. */
function Head({
  placed,
  n,
  name,
  isHidden,
}: {
  placed: OnFaceProps['placed']
  n: number
  name: string
  isHidden: boolean
}) {
  const t = useText()
  const { language } = useSettings().display
  const sessions = [...new Set(placed.map((p) => p.session))]
  // the newest first
  const days = [...new Set([sessions.at(-1), sessions[0]].flatMap((s) => s?.date ?? []))]
  const isOne = sessions.length === 1
  return (
    <>
      <Text fw={700} hidden={isHidden}>
        {unbroken(name)}
      </Text>
      <Text size="sm" mb={4}>
        {[
          ...(isOne ? [] : [t('results.sessions', { n: sessions.length })]),
          t('count.shots', { n }),
          ...(isOne ? [] : [days.map((day) => dayText(day, language)).join(' – ')]),
        ].join(' · ')}
      </Text>
    </>
  )
}

/** What the picture of all hits and those of the steps have in common. */
type OfTarget = Pick<TargetViewProps, 'face' | 'zoom' | 'label'>

/** With the cross alone: a line to it, or its distance, would say a direction. */
const crossed = ({ shape, ...rest }: GroupStats): GroupStats => ({
  ...rest,
  aimOffset: undefined,
  shape: shape && { ...shape, aim: shape.centre },
})

/** All hits: where they are densest, their centre, and under them what they scored. */
function Together(props: {
  of: HitPosition
  map: HitMap | undefined
  target: OfTarget
  lit: ReturnType<typeof useScores>['lit']
  isOne: boolean
  /** The screen shows a step in its place. */
  onlyPaper: boolean
  children: ReactNode
}): ReactElement {
  const { of, map, target, lit, isOne, onlyPaper, children } = props
  const { shots, stats, offset } = of
  const t = useText()
  return (
    <div className={onlyPaper ? 'paper-only' : undefined}>
      <TargetView
        {...target}
        display={useSettings().display}
        overlays={[{ label: t('stat.shots'), shots, lit: lit && shots.filter((_, i) => lit.has(i)) }]}
        stats={crossed(stats)}
        // where the lit hits lie, not where all do
        show={[...(lit ? [] : (['density'] as const)), ...(offset ? (['offset'] as const) : [])]}
        heat={map}
        // that of the map says it
        noLegend={map !== undefined}
      />
      {/* its room stays, or the page would jump */}
      <div style={{ visibility: map && lit ? 'hidden' : undefined }}>
        <HeatLegend n={shots.length} />
      </div>
      <Centre of={of} isOne={isOne} />
      {children}
    </div>
  )
}

/** The hits of one step of time, its centre and its CEP, with the centres `before` it. */
function StepTarget(props: {
  step: HitStep | undefined
  /** None of one that is beside all others, on paper. */
  before?: readonly HitStep[]
  all: readonly Point[]
  target: OfTarget
}): ReactElement | null {
  const { step, before = [], all, target } = props
  const t = useText()
  const { display } = useSettings()
  if (!step) return null
  return (
    <TargetView
      {...target}
      display={display}
      overlays={[{ label: t('stat.shots'), shots: step.stats.shape?.shots ?? [] }]}
      stats={crossed(step.stats)}
      show={['cep', 'offset']}
      step={{ before: before.flatMap((s) => s.stats.shape?.centre ?? []), all, isSmall: !props.before }}
      noLegend
    />
  )
}

/** All hits, or those of one step of time. */
function TimeChoice(props: {
  steps: NonNullable<HitPosition['steps']>
  /** Of the step that is picked, at first the last one; none for all hits. */
  at: number | undefined
  onPick: (at: number | undefined) => void
}): ReactElement {
  const { steps, at, onPick } = props
  const t = useText()
  return (
    <SegmentedControl
      className="on-screen"
      fullWidth
      mb="xs"
      aria-label={t('position.title')}
      value={at === undefined ? 'all' : 'steps'}
      onChange={(next) => onPick(next === 'steps' ? steps.all.length - 1 : undefined)}
      data={[
        { value: 'all', label: t('timeline.all') },
        { value: 'steps', label: t(`timeline.${steps.by}`) },
      ]}
    />
  )
}

/** The shots of `placed`, which are of one spot, on their face, or on a grid around the point of aim: all together, with what they scored, or step by step in time. */
function OnFace({ placed, records, faces, name, isChoice, onPaper = false }: OnFaceProps): ReactElement {
  const isPrinted = useOnPaper() || onPaper
  const of = useMemo(() => hitPosition(placed, records), [placed, records])
  const { shots, steps } = of
  /** The step that is picked; none while all hits show. */
  const [at, setAt] = useState<number>()
  const faceId = placed[0]?.faceId
  const face = faceId === undefined ? undefined : findById(faces, faceId)
  const map = useMemo(() => hitMap(shots, holeOf(placed, records)), [shots, placed, records])
  const zoom = useTargetZoom(viewedOf(shots, face, map), face)
  const scores = useScores(placed, records, faces)
  const isOne = new Set(placed.map((p) => p.session)).size === 1
  const isAll = !placed.some((p) => p.session.test)
  const target = { label: name, zoom, face: face && oneBull(face) }
  const show = (next: number | undefined) => {
    scores.onLight(undefined)
    setAt(next)
  }
  return (
    <div className="hits-on-face" style={{ breakInside: 'avoid' }}>
      <div>
        <Head {...{ placed, name }} n={shots.length} isHidden={isChoice} />
        {steps && !onPaper && <TimeChoice steps={steps} at={at} onPick={show} />}
        {steps && at !== undefined && (
          <div className="on-screen">
            <StepTarget step={steps.all[at]} before={steps.all.slice(0, at)} all={shots} target={target} />
            <HitsTimeline steps={steps} at={at} onPick={setAt} isAll={isAll} />
          </div>
        )}
        {/* paper has it beside all steps, whatever the screen shows */}
        {(at === undefined || isPrinted) && (
          <Together {...{ of, map, target, isOne }} lit={scores.lit} onlyPaper={at !== undefined}>
            <Scores {...scores} onPaper={onPaper} />
          </Together>
        )}
        {!isOne && <Moved of={of} />}
      </div>
      {steps && isPrinted && (
        <StepTargets
          steps={steps}
          isAll={isAll}
          target={(step, label) => <StepTarget {...{ step, all: shots }} target={{ ...target, label }} />}
        />
      )}
    </div>
  )
}

/** `spots`, that with most hits first. */
const byHits = (spots: PlacedGroup[][], records: ScoringRecords): PlacedGroup[][] => {
  const hitsOn = (placed: readonly PlacedGroup[]) =>
    placed.reduce((n, p) => n + (statsOf(p.group, records).shape?.shots.length ?? 0), 0)
  return spots.toSorted((a, b) => hitsOn(b) - hitsOn(a))
}

interface SpotsProps {
  /** The groups of each target. */
  spots: PlacedGroup[][]
  records: ScoringRecords
  /** Those of `records`, to draw. */
  faces: readonly TargetFace[]
  /** The groups are of several distances, which stand beside the names of the targets. */
  byDistance?: boolean | undefined
  /** The face the page is about: its pictures are chosen by the distance alone. */
  onFace?: string | undefined
  /** All targets, one below the other. */
  onPaper?: boolean | undefined
}

/** The hits on one of the targets, that with most until another is chosen. */
export function Spots(props: SpotsProps): ReactElement {
  const { spots, records, faces, byDistance = false, onFace, onPaper } = props
  const t = useText()
  const { display } = useSettings()
  const nameOf = ({ faceId, distance }: PlacedGroup) => {
    const name = faceId === undefined ? t('position.aim') : (findById(faces, faceId)?.name ?? faceId)
    return byDistance && distance !== undefined ? `${name}, ${shown('range', display, distance)}` : name
  }
  const optionOf = (p: PlacedGroup) =>
    p.faceId !== undefined && p.faceId === onFace && p.distance !== undefined
      ? shown('range', display, p.distance)
      : nameOf(p)
  const [picked, setPicked] = useState('')
  const sorted = useMemo(() => byHits(spots, records), [spots, records])
  const isChoice = sorted.length > 1 && !onPaper
  const chosen = sorted.find(([p]) => p?.spot === picked) ?? sorted[0] ?? []
  const [one] = chosen
  return (
    <>
      {isChoice && (
        <NativeSelect
          className="hits-target"
          label={t(onFace === undefined ? 'position.target' : 'setup.distance')}
          value={one?.spot}
          onChange={(e) => setPicked(e.currentTarget.value)}
          data={sorted.flatMap(([p]) => (p ? [{ value: p.spot, label: unbroken(optionOf(p)) }] : []))}
          maw="100%"
          style={{ alignSelf: 'start' }}
        />
      )}
      {(onPaper ? sorted : [chosen]).map(
        (placed) =>
          placed[0] && (
            <OnFace
              // other shots start with a view of their own
              key={placed.map((p) => `${p.session.id} ${p.group.id}`).join()}
              {...{ placed, records, faces, isChoice, onPaper }}
              name={nameOf(placed[0])}
            />
          ),
      )}
    </>
  )
}

/** The hits of the groups `of`, newest first, on their targets. Nothing without two sessions on one: a single one has its shots on its own page. Where nothing is drawn for want of `open` groups, it says what they wait for. */
export function AllShots(
  props: Omit<SpotsProps, 'spots'> & {
    of: readonly PlacedGroup[]
    /** Those left out until their distance or their face is known. */
    open?: readonly ShotGroup[]
    title?: string
  },
): ReactElement | null {
  const { of, open = [], title, ...ofSpots } = props
  const t = useText()
  const spots = useMemo(() => spotsOf(of), [of])
  const isNone = spots.length === 0
  const sessions = new Set([...of, ...open].map((p) => p.session))
  if (isNone && (open.length === 0 || sessions.size < 2)) return null
  return (
    <Stack component="section" gap="xs" maw={480}>
      <Title order={2} size="h4">
        {title ?? t('position.title')}
      </Title>
      {!isNone && <Spots spots={spots} {...ofSpots} />}
      {open.length > 0 && (
        <Text size="sm" c="dimmed">
          {t('position.open', { groups: t('count.groups', { n: open.length }) })}
        </Text>
      )}
      {!isNone && (
        <Text size="sm" c="dimmed">
          {t('position.sight')}
        </Text>
      )}
    </Stack>
  )
}
