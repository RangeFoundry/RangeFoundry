/** The panel under the photo, with one thing at a time: the mark selected, then the marks to check, then the shots without one and what is saved with them. */
import { Button, Group, SimpleGrid, Text, UnstyledButton } from '@mantine/core'
import { counted, foundNothing, type HoleMark, isOffRings, leftOutOf, placer } from '@rangefoundry/photo-marks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { ShotCut, shownPlace, useText } from '@rangefoundry/range-ui'
import type { Session, SetupChange, Group as ShotGroup } from '@rangefoundry/session-model'
import { canScore, timesAt } from '@rangefoundry/session-stats'
import type { Point } from '@rangefoundry/shot-groups'
import { si } from '@rangefoundry/units'
import { type MouseEvent, type ReactElement, useState } from 'react'
import { AssumedLine } from '../AssumedLine.tsx'
import { CheckScale } from '../CheckScale.tsx'
import { type Fewer, FewerAnswers } from '../FewerShots.tsx'
import type { GroupResult } from '../group-result.ts'
import { useGroupLayout } from '../layout.ts'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import type { MainStep, Saving } from './AddShots.tsx'
import { Values } from './Asked.tsx'
import { CheckResult } from './CheckResult.tsx'
import { needsScale } from './CheckRows.tsx'
import { foundNone, useSizeList } from './HoleSize.tsx'
import { type BullsNote, PerBull } from './PerBull.tsx'
import { missesOf, missingShots, ShotCount } from './ShotCount.tsx'
import type { Torn } from './torn.ts'
import { holePx, type PhotoState } from './use-photo.ts'

/** The selected mark, and what the next tap on the photo does where that is not to set or select one; each step of Undo and each edit lets go of both. */
export function useMarkEditing({ marking }: PhotoState) {
  const [picked, setPicked] = useState<{ id: string; beside?: Point | undefined; stays?: boolean }>()
  const [tap, setTap] = useState<'move' | 'aim'>()
  const { future } = marking
  const [seen, setSeen] = useState(future)
  if (future !== seen) {
    setSeen(future)
    setPicked(picked?.stays ? { id: picked.id } : undefined)
    setTap(undefined)
  }
  return {
    selected: picked?.id,
    /** Where a finger tapped that took the selected mark from beside it. */
    beside: picked?.beside,
    setSelected: (id: string | undefined, beside?: Point) => {
      setPicked(id === undefined ? undefined : { id, beside })
      setTap(undefined)
    },
    /** The selected mark stays so after the next edit. */
    keepSelected: () => setPicked(picked && { ...picked, stays: true }),
    tap,
    setTap: (next: typeof tap) => {
      setTap(next)
      if (next === 'aim') setPicked(undefined)
    },
  }
}
export type Editing = ReturnType<typeof useMarkEditing>

interface PanelProps {
  p: PhotoState
  photo: NonNullable<PhotoState['photo']>
  group: ShotGroup
  editing: Editing
  saving: Saving
  /** The other shots, where they may lie in the one torn hole. */
  torn: Torn | undefined
}

/** What stands above the button that saves needs. */
interface ReadyProps extends PanelProps {
  session: Session
  /** What the marks give; none while something of it is still to say. */
  result: GroupResult | undefined
  /** The question whether a shot is missing, where the other targets have more. */
  fewer: Fewer | undefined
  isExample: boolean
  /** What to say of several bulls with shots. */
  bullsNote: BullsNote | undefined
  /** The user wants a group for each bull. */
  onSplit: () => void
  onPickFace: (face: TargetFace) => void
  onDistance: (m: number | undefined) => void
  onSet: (values: SetupChange) => void
  onSetup: () => void
}

/** Names the mark `m`, the one at `i`, with its place. */
export function useMarkLabel(p: PhotoState, group: ShotGroup): (m: HoleMark, i: number) => string {
  const t = useText()
  const { display } = useSettings()
  const place = p.scale && placer(p.scale, group, p.marking.aim)
  return (m, i) =>
    [t(`photo.mark.${m.look}`, { n: i + 1 }), ...(place ? [shownPlace(place(m), display, t)] : [])].join(': ')
}

/** The mark on whose hole a point lies: one placed there is a second hole in it. */
const markUnder = ({ marking }: PhotoState, at: Point): string | undefined =>
  marking.marks.find((m) => Math.hypot(m.x - at.x, m.y - at.y) < m.d / 2)?.id

/** The diameter of a new mark, px. */
export const newHole = (p: PhotoState, photo: PanelProps['photo']): number =>
  holePx(p.scale, p.found?.holeSize ?? p.hole, photo)

/** A new mark where the user points. */
export const placeAt = (p: PhotoState, at: Point, photo: PanelProps['photo']) =>
  p.edit({ do: 'place', at, d: newHole(p, photo), on: markUnder(p, at) })

/** So many marks are asked about at a time: more are not looked at one by one. */
export const atOnce = 4

/** The marks to check next: first those on the rings, and only then the ones off them, which are seldom holes: no answer is about both. */
function toCheckNow({ marking, scale }: PhotoState): { marks: HoleMark[]; areOff: boolean; n: number } {
  const all = marking.marks.filter((m) => m.look === 'unsure')
  const isOff = (m: HoleMark) => scale !== undefined && isOffRings(m, scale)
  const on = all.filter((m) => !isOff(m))
  const areOff = on.length === 0
  return { marks: (areOff ? all : on).slice(0, atOnce), areOff, n: all.length }
}

/** The answer on the marks to check, those of `now`: one on the rings is a hole unless the user crosses it out, one off them only when the user says so. */
export function useAnswer(p: PhotoState, now = toCheckNow(p)) {
  const t = useText()
  const [said, setSaid] = useState<ReadonlyMap<string, boolean>>(new Map())
  // the marks of another photo have the same ids
  const keyOf = (m: HoleMark) => `${p.photo?.src} ${m.id}`
  const { marks, areOff, n } = now
  const isHole = (m: HoleMark) => said.get(keyOf(m)) ?? !areOff
  const holes = marks.filter(isHole)
  const none = marks.length - holes.length
  const one = marks.length === 1 ? marks[0] : undefined
  const keep = (m: HoleMark, isOne: boolean) => () =>
    p.edit({ do: 'keep', ids: isOne ? [m.id] : [], gone: isOne ? [] : [m.id] })
  const words = () => {
    if (holes.length === 0) return t('photo.noneHoles', { n: none })
    if (none > 0) return t('photo.someHoles', { n: holes.length, none })
    return holes.length === 1 ? t('photo.isHole') : t('photo.allHoles', { n: holes.length })
  }
  return {
    marks,
    areOff,
    n,
    isHole,
    flip: (m: HoleMark) => setSaid(new Map(said).set(keyOf(m), !isHole(m))),
    /** Takes the holes, and deletes the others. */
    give: {
      words: words(),
      onClick: () =>
        p.edit({
          do: 'keep',
          ids: holes.map((m) => m.id),
          gone: marks.filter((m) => !isHole(m)).map((m) => m.id),
        }),
    } satisfies MainStep,
    /** Of one mark: yes, and no, of which the likelier is `isMain`. */
    ofOne: one && {
      yes: { words: t('photo.isHole'), isMain: !areOff, onClick: keep(one, true) } satisfies MainStep,
      no: { words: t('photo.noneHoles', { n: 1 }), isMain: areOff, onClick: keep(one, false) } satisfies MainStep,
    },
  }
}
type Answer = ReturnType<typeof useAnswer>

/** A photo px as a mm of the target. */
const mm = (px: number) => si<'length'>(px / 1000)

/** The marks past the edge of the paper or off the rings, which are no shots on the target, or a miss: a tap brings them to check. */
export function LeftOut({ p }: Pick<PanelProps, 'p'>): ReactElement | null {
  const t = useText()
  const n = leftOutOf(p.marking).length
  if (n === 0) return null
  return (
    <Button
      data-once
      className="photo-check-left-out"
      variant="subtle"
      px={0}
      fz="sm"
      fw={400}
      onClick={() => p.edit({ do: 'show-beside' })}
    >
      {t('photo.leftOut', { n })} · {t('photo.showLeftOut')}
    </Button>
  )
}

/** The marks to check, enlarged: a tap crosses one out, or takes it back; one alone has its two answers in the bar. */
export function ToCheck({
  p,
  photo,
  group,
  saving,
  answer,
}: Pick<PanelProps, 'p' | 'photo' | 'group'> & { saving?: Saving; answer: Answer }): ReactElement {
  const t = useText()
  const labelOf = useMarkLabel(p, group)
  const { marks, areOff, n, isHole, flip } = answer
  const picture = { src: photo.src, left: mm(0), top: mm(0), width: mm(photo.width), height: mm(photo.height) }
  return (
    <>
      <Text role="status" size="sm">
        <CountText p={p} group={group} /> {n > marks.length && `${t('photo.count.unsure', { n })}. `}
        {t(areOff ? 'photo.areHolesBeside' : 'photo.areHoles', { n: marks.length })}
      </Text>
      <LeftOut p={p} />
      <Group gap={6} align="center">
        {answer.ofOne && marks[0] && (
          <span className="photo-check-hole">
            <ShotCut photo={picture} shot={{ x: mm(marks[0].x), y: mm(-marks[0].y) }} hole={mm(marks[0].d)} />
          </span>
        )}
        {(answer.ofOne ? [] : marks).map((m) => (
          <UnstyledButton
            key={m.id}
            className="photo-check-hole"
            role="switch"
            aria-checked={isHole(m)}
            aria-label={`${t('photo.hole')}: ${labelOf(m, p.marking.marks.indexOf(m))}`}
            onClick={() => flip(m)}
          >
            <ShotCut photo={picture} shot={{ x: mm(m.x), y: mm(-m.y), excluded: !isHole(m) }} hole={mm(m.d)} />
            <span>{t(isHole(m) ? 'photo.hole' : 'photo.notHole')}</span>
          </UnstyledButton>
        ))}
        {saving && (
          <Button data-once variant="subtle" px={6} disabled={!saving.ready} onClick={() => saving.ask(true)}>
            {saving.action}
          </Button>
        )}
      </Group>
    </>
  )
}

const markWords: MarkWords = { move: 'photo.moveMark', drag: 'photo.dragMark', delete: 'photo.deleteMark' }
interface MarkWords {
  move: 'photo.moveMark' | 'holes.move'
  drag: 'photo.dragMark' | 'holes.drag'
  delete: 'photo.deleteMark' | 'holes.delete'
}

/** What to do with the selected mark, beside a drag: the button in the bar lets go of it. */
export function MarkTools({
  p,
  photo,
  group,
  editing,
  words = markWords,
}: Pick<PanelProps, 'p' | 'photo' | 'group' | 'editing'> & { words?: MarkWords }): ReactElement | null {
  const { selected, beside, keepSelected, tap, setTap } = editing
  const t = useText()
  const i = p.marking.marks.findIndex((m) => m.id === selected)
  const mark = p.marking.marks[i]
  if (!mark) return null
  const again = () => {
    // several shots in one hole follow each other
    if (missingShots(p, group) > 1) keepSelected()
    p.edit({ do: 'place', at: mark, d: mark.d, on: mark.id })
  }
  return (
    <>
      <Text role="status" size="sm">
        {t(tap === 'move' ? words.move : words.drag, { n: i + 1 })}
        {missingShots(p, group) > 0 && (
          <>
            {' '}
            <CountText p={p} group={group} />
          </>
        )}
      </Text>
      <SimpleGrid className="photo-check-mark" cols={2} spacing={6} verticalSpacing={6}>
        {mark.look === 'unsure' && (
          <Button data-once variant="light" onClick={() => p.edit({ do: 'keep', ids: [mark.id] })}>
            {t('photo.isHole')}
          </Button>
        )}
        {beside ? (
          <Button data-once variant="default" onClick={() => placeAt(p, beside, photo)}>
            {t('photo.newHole')}
          </Button>
        ) : (
          mark.look !== 'unsure' && (
            <Button data-once variant="default" onClick={again}>
              {t('photo.markAgain')}
            </Button>
          )
        )}
        <Button
          variant="default"
          aria-pressed={tap === 'move'}
          onClick={() => setTap(tap === 'move' ? undefined : 'move')}
        >
          {t('photo.move')}
        </Button>
        <Button data-once variant="default" onClick={() => p.edit({ do: 'delete', ids: [mark.id] })}>
          {t(words.delete)}
        </Button>
      </SimpleGrid>
    </>
  )
}

/** Whether the user gave the number of shots. */
const isGiven = ({ shots, marking }: PhotoState) => shots !== undefined && !marking.ofShots

/** Whether the user said that no shot hit the target. */
const allMissed = ({ marking }: PhotoState) =>
  marking.allMissed === true && marking.marks.length === 0 && marking.misses > 0

/** How many holes are marked, of how many shots once the user gave that. */
function CountText({ p, group }: Pick<PanelProps, 'p' | 'group'>): ReactElement {
  const t = useText()
  const { shots = 0, marking } = p
  const n = counted(marking.marks).length
  const misses = missesOf(p, group)
  const missed = misses > 0 && ` ${t('shots.misses', { n: misses })}.`
  if (!isGiven(p))
    return (
      <>
        <b>{t('photo.marked', { n })}</b>
        {missed}
      </>
    )
  const over = n + misses - shots
  const all = { shots: t('count.shots', { n: shots }), over: t('score.tooMany', { n: over }) }
  const tooMany =
    misses > 0 ? t('photo.overMisses', { marked: n, n: misses, ...all }) : t('photo.overCount', { n, ...all })
  return (
    <>
      <ShotCount p={p} missedBy={allMissed(p) ? group : undefined}>
        {over > 0 ? tooMany : t('photo.markedOf', { n, all: shots })}
      </ShotCount>
      {over <= 0 && missed}
    </>
  )
}

/** The other choice for a shot without a mark: it missed the paper; once none is left without, the way to take that back. The scale comes first, as without it nothing scores. */
function Miss({ p, group }: Pick<PanelProps, 'p' | 'group'>): ReactElement | null {
  const t = useText()
  const offers = canScore(group, useScoring()) && !needsScale(p) && missingShots(p, group) > 0
  if (!offers && missesOf(p, group) === 0) return null
  return (
    <Button data-once variant="default" px="sm" onClick={() => p.edit({ do: 'miss', by: offers ? 1 : -1 })}>
      {t(offers ? 'score.miss' : 'shots.missBack')}
    </Button>
  )
}

/** Beside what the shots in a torn hole score: the totals to choose from, and saving without them, where the button in the bar adds them. */
function InTorn({ torn: { totals, add }, saving }: { torn: Torn; saving: Saving }): ReactElement {
  const t = useText()
  return (
    <Group gap={6} align="center">
      <Text size="sm" c="dimmed" w="100%">
        {t('photo.torn.edge')}
      </Text>
      {totals.length > 0 && (
        <>
          <Group role="group" aria-label={t('stat.score')} gap={6}>
            {totals.map(({ rings, onClick }) => (
              <Button key={rings} data-once variant="default" px="sm" onClick={onClick}>
                {rings}
              </Button>
            ))}
          </Group>
          <Text size="sm">{t('photo.torn.unsure')}</Text>
        </>
      )}
      {add && (
        <Button data-once variant="subtle" px={6} disabled={!saving.ready} onClick={() => saving.ask(true)}>
          {saving.action}
        </Button>
      )}
    </Group>
  )
}

/** Whether to offer the way to a hole without a mark: not without any mark. */
const asksShots = (p: PhotoState) => p.marking.marks.length > 0 && !p.marking.ofShots && !isGiven(p)

/** How many holes are marked, and what of the shots without a mark. */
function Said({
  p,
  group,
  torn,
  asks,
  toMark,
}: Pick<PanelProps, 'p' | 'group' | 'torn'> & {
  /** A question in place of the count. */
  asks: string | undefined
  /** How many more the user is about to mark. */
  toMark: number
}): ReactElement {
  const t = useText()
  const { marks, ofShots } = p.marking
  const missing = missingShots(p, group)
  const times = timesAt(marks)
  // also the first of those at a place where no hole was found
  const estimated = marks.filter((m, i) => times[i] === 0 || m.placeless).length
  const none = foundNone(p)
  return (
    <Text role="status" size="sm" flex="1 1 7rem" data-fewer={asks !== undefined || undefined}>
      {none && !allMissed(p) && (
        <>
          <b>{t('photo.noHoles')}</b>{' '}
        </>
      )}
      {asks ? <b>{asks}</b> : (marks.length > 0 || (none ? isGiven(p) : !ofShots)) && <CountText p={p} group={group} />}{' '}
      {missing > 0 && !none && (torn?.says ?? t('photo.tapOthers', { n: missing }))}{' '}
      {missing === 0 && toMark > 0 && t('photo.tapOthers', { n: toMark })}{' '}
      {estimated > 0 && t('stat.estimated', { n: estimated })}
    </Text>
  )
}

/** The face of the group, or the one on the photo, which saving confirms. */
const faceOn = ({ scale }: PhotoState, group: ShotGroup): Pick<ShotGroup, 'faceId'> => {
  const faceId = group.faceId ?? scale?.face?.id
  return faceId === undefined ? {} : { faceId }
}

/** With no hole found, or every mark taken away: the way to give the number of shots that all missed, where a face scores them: that of the group, or the one on the photo, which saving confirms. */
function AllMissed({ p, group }: Pick<PanelProps, 'p' | 'group'>): ReactElement | null {
  const t = useText()
  const scores = canScore({ ...group, ...faceOn(p, group) }, useScoring())
  const hasMarks = p.marking.marks.length > 0 || p.marking.ofShots
  if (!p.scale || foundNothing(p.scale) || hasMarks || allMissed(p) || !scores) return null
  return (
    <Text className="photo-check-missed" size="sm">
      <ShotCount p={p} missedBy={group}>
        {t('photo.allMissed')}
      </ShotCount>
    </Text>
  )
}

/** The ways to a shot without a mark: the answers where the app asks for it, else the buttons. */
function Unmarked(props: Pick<ReadyProps, 'p' | 'group' | 'fewer'> & { onMark: () => void }): ReactElement {
  const { p, group, fewer, onMark } = props
  const scores = canScore({ ...group, ...faceOn(p, group) }, useScoring())
  const onMiss = () => p.edit({ do: 'miss', by: 1 })
  const onFirst = (e: MouseEvent) => {
    // the help for a torn hole comes with the number of shots
    if (fewer?.isTorn) return p.setShots(p.marking.marks.length + missesOf(p, group) + fewer.missing)
    onMark()
    // the button goes, and the hole is to be marked there
    e.currentTarget
      .closest('.photo-check')
      ?.querySelector<SVGElement>('svg[role="group"]')
      ?.focus({ preventScroll: true })
  }
  if (fewer) return <FewerAnswers {...{ fewer, onMiss }} onMark={onFirst} onRight={fewer.onRight} />
  return (
    <>
      {asksShots(p) && <ShotCount p={p} onMiss={scores ? onMiss : undefined} onMark={onMark} />}
      <Miss p={p} group={group} />
    </>
  )
}

/** How many holes there are, with the ways to those without a mark, and what of them stands apart. */
function Holes(props: ReadyProps): ReactElement {
  const { p, group, editing, saving, torn } = props
  const t = useText()
  const { side } = useGroupLayout()
  /** The marks when the user chose to mark one more: the hint goes with the next change of them. */
  const [markingAt, setMarkingAt] = useState<typeof p.marking.marks>()
  const hasScale = p.scale !== undefined && !foundNothing(p.scale)
  const isMarking = markingAt === p.marking.marks
  const fewer = asksShots(p) && !isMarking ? props.fewer : undefined
  return (
    <>
      <Group className="photo-check-status" gap="xs" justify="space-between">
        <Said {...{ p, group, torn }} asks={fewer?.says} toMark={isMarking ? (props.fewer?.missing ?? 1) : 0} />
        <AllMissed p={p} group={group} />
        <Unmarked {...{ p, group, fewer }} onMark={() => setMarkingAt(p.marking.marks)} />
        {/* with the rings of a face the positions count from its centre */}
        {p.scale && !p.scale.face && p.marking.aim && (
          <Button variant="default" px="sm" onClick={() => editing.setTap('aim')}>
            {t('photo.setAim')}
          </Button>
        )}
        {/* beside the photo it is in view, on a phone below; of a guess the button that saves asks */}
        {!side && !hasScale && <CheckScale className="photo-check-scale" />}
      </Group>
      <PerBull note={saving.needsFace ? undefined : props.bullsNote} onSplit={props.onSplit} />
      {torn && <InTorn torn={torn} saving={saving} />}
      <LeftOut p={p} />
    </>
  )
}

/** With nothing left to check: what the marks give, and what is saved with them. */
function Ready(props: ReadyProps): ReactElement {
  const { session, group, saving, torn, result, isExample } = props
  const top = useSizeList(props)
  const holes = <Holes {...props} />
  return (
    <>
      {result && <CheckResult {...{ result, session, group }} onDistance={props.onDistance} />}
      {isExample ? (
        holes
      ) : (
        // the shots in a torn hole come first
        <Values {...props} confirms={!torn?.add && saving.n > 0}>
          {holes}
        </Values>
      )}
      {result?.assumed && !isExample && (
        <AssumedLine {...{ session, group, top }} assumed={result.assumed} onSet={props.onSet} />
      )}
    </>
  )
}

export function CheckPanel(props: ReadyProps & { answer: Answer }): ReactElement {
  const { p, editing, answer } = props
  const t = useText()
  if (editing.tap === 'aim')
    return (
      <Text role="status" size="sm">
        {t('photo.label.aim')}
      </Text>
    )
  if (p.marking.marks.some((m) => m.id === editing.selected)) return <MarkTools {...props} />
  return answer.marks.length > 0 ? <ToCheck {...props} /> : <Ready {...props} />
}
