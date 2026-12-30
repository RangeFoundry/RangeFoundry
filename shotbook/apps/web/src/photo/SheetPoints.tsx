/** The steps of a sheet with several groups that are done on its photo: its scale, the points of aim, and which hole belongs to which. */
import { Alert, Button, Group, Text, UnstyledButton, VisuallyHidden } from '@mantine/core'
import {
  addPoint,
  type HoleMark,
  movePoint,
  removePoint,
  type SheetGroup,
  withShotsPer,
} from '@rangefoundry/photo-marks'
import { type PhotoMark, type PhotoOffer, PhotoView, unbroken, useText } from '@rangefoundry/range-ui'
import { timesAt } from '@rangefoundry/session-stats'
import type { Point } from '@rangefoundry/shot-groups'
import { type ReactElement, useState } from 'react'
import type { sheetGoal } from '../save-unsaved.ts'
import type { MainStep } from './AddShots.tsx'
import { Values } from './Asked.tsx'
import {
  atOnce,
  type Editing,
  LeftOut,
  MarkTools,
  newHole,
  placeAt,
  ToCheck,
  useAnswer,
  useMarkEditing,
} from './CheckPanel.tsx'
import { GuessedScale, ScaleLine } from './CheckRows.tsx'
import { PerBullKind } from './PerBull.tsx'
import { PointFields, useThreePoints } from './ScaleByHand.tsx'
import { ForAll } from './SheetForAll.tsx'
import type { SheetScreenProps, StepView } from './SheetKind.tsx'
import { ShotSheet } from './ShotCount.tsx'
import type { SheetState, sheetShots } from './use-sheet.ts'
import { Veil } from './Veil.tsx'

export interface StepProps extends SheetScreenProps {
  sheet: SheetState
  /** Where the groups go, and with which number they begin there. */
  goal: ReturnType<typeof sheetGoal>
  isSaving: boolean
  save: (groups: readonly SheetGroup[], ofNumber: Parameters<typeof sheetShots>[2]) => Promise<void>
}

/** Smaller holes are hard to find and to tell apart, px. */
const smallHole = 10
/** The groups most people shoot. */
const usual = [3, 5, 10]

/** Whether the holes on the photo are too small to trust the search. */
const isTooSmall = ({ found }: StepProps['p']): boolean => {
  const sizes = (found?.marks ?? []).map((m) => m.d).toSorted((a, b) => a - b)
  return (sizes[Math.floor(sizes.length / 2)] ?? smallHole) < smallHole
}

/** How many holes a group has, of how many shots where the user said so. */
function useCountText(): (group: SheetGroup) => string {
  const t = useText()
  return ({ marks, shots }) =>
    unbroken(
      shots === undefined ? t('sheet.hole.on', { n: marks.length }) : t('sheet.of', { n: marks.length, all: shots }),
    )
}

/** The numbers of the points with their holes: the answer to which one a hole belongs to, else the way to see one large. */
function Numbers(props: {
  sheet: SheetState
  firstNumber: number
  label: string
  pressed: string | undefined
  onPick: (group: SheetGroup) => void
}): ReactElement {
  const { sheet, firstNumber, label, pressed, onPick } = props
  const t = useText()
  const countText = useCountText()
  return (
    <div className="photo-check-answers sheet-numbers" role="group" aria-label={label}>
      {sheet.groups.map((g, i) => (
        <UnstyledButton
          key={g.point.id}
          className="photo-check-answer"
          aria-pressed={g.point.id === pressed}
          onClick={() => onPick(g)}
        >
          <VisuallyHidden component="span">{t('sheet.pointN', { n: firstNumber + i })}</VisuallyHidden>
          <b aria-hidden>{firstNumber + i}</b> <span>{countText(g)}</span>
          {g.point.sighter && <small> {t('discipline.sighters')}</small>}
          {g.toCheck.length > 0 && <small> {t('sheet.toCheck', { n: g.toCheck.length })}</small>}
        </UnstyledButton>
      ))}
    </div>
  )
}

/** The number of shots of each group, or of the one in view: the user need not say it. */
function PerGroup({ sheet, n }: { sheet: SheetState; n: number }): ReactElement {
  const { focused, aims, setAims } = sheet
  const t = useText()
  const [opened, setOpened] = useState(false)
  const id = focused?.point.id
  const now = focused ? focused.shots : aims.each
  const label = focused ? t('sheet.eachOf', { n }) : t('sheet.each')
  const give = (shots: number | undefined) => {
    setAims((a) => withShotsPer(a, shots, id))
    setOpened(false)
  }
  return (
    <Group gap={6}>
      <Text size="sm" flex="1 1 6rem" aria-hidden>
        {label}
      </Text>
      <Group role="group" aria-label={label} gap={6} wrap="nowrap">
        {usual.map((shots) => (
          <Button
            key={shots}
            variant="default"
            px="sm"
            aria-pressed={now === shots}
            onClick={() => give(now === shots ? undefined : shots)}
          >
            {shots}
          </Button>
        ))}
        <Button
          variant="default"
          px="sm"
          aria-haspopup="dialog"
          aria-pressed={now !== undefined && !usual.includes(now)}
          onClick={() => setOpened(true)}
        >
          {now === undefined || usual.includes(now) ? t('photo.otherNumber') : now}
        </Button>
      </Group>
      <ShotSheet title={label} shots={now} opened={opened} onGive={give} onClose={() => setOpened(false)} />
    </Group>
  )
}

/** What the group in view lacks: one tap adds the shots in its torn hole, the others the user taps. */
function Missing({ p, group }: { p: StepProps['p']; group: SheetGroup }): ReactElement | null {
  const { missing, torn } = group
  const t = useText()
  if (missing === 0) return null
  if (!torn)
    return (
      <Text size="sm" role="status">
        {t('photo.tapOthers', { n: missing })}
      </Text>
    )
  return (
    <Button
      data-once
      variant="light"
      onClick={() => p.edit({ do: 'stack', at: Array.from({ length: missing }, () => torn) })}
    >
      {t('photo.torn.add', { n: missing })}
    </Button>
  )
}

/** The holes as the photo draws them: one that is no shot yet looks so. */
function useHoleMarks({ p, sheet }: StepProps, isThrough: boolean): PhotoMark[] {
  const t = useText()
  const { marks } = p.marking
  const times = timesAt(marks)
  const open = new Set(sheet.groups.flatMap((g) => [...g.toCheck, ...g.spare]))
  return marks.map((m, i) => {
    const look = open.has(m) ? 'unsure' : m.look
    const label = t(`photo.mark.${look}`, { n: i + 1 })
    return {
      id: m.id,
      x: m.x,
      y: m.y,
      r: m.d / 2,
      look,
      label: (times[i] ?? 0) > 1 ? `${label}, ×${times[i]}` : label,
      times: times[i],
      through: isThrough,
    }
  })
}

/** The points of aim with their numbers. */
function usePointMarks({ sheet, goal, photo }: StepProps, isThrough: boolean): PhotoMark[] {
  const t = useText()
  return sheet.aims.points.map(({ id, x, y }, i) => {
    const n = goal.firstNumber + i
    const label = t('sheet.pointN', { n })
    return { id, x, y, r: photo.width / 120, look: 'aim', label, badge: String(n), through: isThrough }
  })
}

const rows = ['top', 'middle', 'bottom'] as const
const columns = ['Left', 'Centre', 'Right'] as const
const third = (at: number, size: number) => Math.min(2, Math.floor((3 * at) / size))

/** The points of aim suggested, from the top left to the bottom right, each with its place in words: the user gives the numbers. */
function useOffers({ sheet, photo }: StepProps): PhotoOffer[] {
  const t = useText()
  const all = rows.flatMap((row, i) =>
    columns.flatMap((column, j) =>
      sheet.offers
        .filter(({ x, y }) => third(y, photo.height) === i && third(x, photo.width) === j)
        .map((o) => ({ ...o, id: `offer ${o.x} ${o.y}`, place: t(`sheet.offer.${row}${column}`) })),
    ),
  )
  // several can lie in one part of the photo
  return all.map(({ place, ...o }, i) => ({ ...o, label: `${place}, ${t('sheet.of', { n: i + 1, all: all.length })}` }))
}

/** A line from each hole to its point; shots on one place have one. */
const linesOf = ({ groups }: SheetState): Point[][] => {
  const lines = new Map<string, Point[]>()
  for (const { point, marks } of groups) for (const m of marks) lines.set(`${m.x} ${m.y}`, [m, point])
  return [...lines.values()]
}

const nothing = () => undefined

/** The photo with what is on it so far, to look at. */
export function useSheetPicture(props: StepProps): ReactElement {
  const { p, photo, sheet } = props
  const t = useText()
  const holes = useHoleMarks(props, true)
  const aims = usePointMarks(props, true)
  return (
    <PhotoView
      label={t('photo.check')}
      src={photo.src}
      size={photo}
      fills
      marks={[...aims, ...holes]}
      hole={newHole(p, photo)}
      onSelect={nothing}
      onPlace={nothing}
      onMove={nothing}
      placeLabel={undefined}
      outlines={linesOf(sheet)}
      over={<Veil p={p} />}
    />
  )
}

/** The photo with the points of its scale. */
function useScaleStep(props: StepProps): StepView {
  const { p, photo, sheet, onKind } = props
  const { leaveScale } = sheet
  const t = useText()
  const points = useThreePoints(p, photo, false, leaveScale !== undefined)
  const [selected, setSelected] = useState<string>()
  const holes = useHoleMarks(props, true)
  const [a, b] = points.marks
  return {
    view: (
      <PhotoView
        label={t('photo.label.points')}
        src={photo.src}
        size={photo}
        fills
        marks={[...holes, ...points.marks]}
        selected={selected}
        tapMoves
        hole={newHole(p, photo)}
        places={points.places}
        onSelect={setSelected}
        onPlace={points.place}
        onMove={points.put}
        onTaken={points.onTaken}
        placeLabel={t('scale.placePoint')}
        outlines={a && b ? [[a, b]] : []}
        over={<Veil p={p} />}
      />
    ),
    panel: (
      <>
        {p.isGuess && (
          <>
            <GuessedScale p={p} />
            <Button variant="default" onClick={p.acceptScale}>
              {t('photo.scaleIsRight')}
            </Button>
          </>
        )}
        <PointFields points={points} />
      </>
    ),
    first: {
      words: t('scale.use'),
      disabled: !points.use || p.busy !== undefined,
      onClick: () => {
        sheet.go(sheet.afterScale)
        points.use?.()
      },
    },
    other: { words: t('back'), isMain: false, onClick: leaveScale ?? (() => onKind(undefined)) },
  }
}

const askPoints = {
  several: 'sheet.tapSeveral',
  ladder: 'sheet.tapLadder',
  ammunition: 'sheet.tapAmmunition',
} as const

/** What the points still need, under the photo. */
function PointsPanel({ props, picked }: { props: StepProps; picked: string | undefined }): ReactElement {
  const { p, sheet, goal, kind = 'several' } = props
  const t = useText()
  const { points } = sheet.aims
  const at = points.findIndex((point) => point.id === picked)
  const i = at < 0 ? points.length - 1 : at
  const point = points[i]
  return (
    <>
      {isTooSmall(p) && (
        <Alert color="orange" variant="outline" p="xs">
          {t('sheet.tooSmall')} {t('sheet.whole')}
        </Alert>
      )}
      <Text size="sm">
        {sheet.offers.length > 0 && t('sheet.offers')} {t(askPoints[kind])}
      </Text>
      {point && (
        <Button
          data-once
          variant="default"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => sheet.setAims((a) => removePoint(a, point.id))}
        >
          {t('sheet.removePoint', { n: goal.firstNumber + i })}
        </Button>
      )}
      <ScaleLine p={p} onChange={sheet.changeScale} />
    </>
  )
}

/** The photo, where each tap sets a point of aim. */
function useAimsStep(props: StepProps): StepView {
  const { p, photo, sheet, onKind } = props
  const t = useText()
  const [selected, setSelected] = useState<string>()
  const { points } = sheet.aims
  const holes = useHoleMarks(props, true)
  const aims = usePointMarks(props, false)
  const offers = useOffers(props)
  const picked = points.some((point) => point.id === selected) ? selected : undefined
  return {
    view: (
      <PhotoView
        label={t('photo.label.aim')}
        src={photo.src}
        size={photo}
        fills
        marks={[...holes, ...aims]}
        offers={offers}
        selected={picked}
        hole={newHole(p, photo)}
        places="aim"
        onSelect={setSelected}
        onPlace={(at) => sheet.setAims((a) => addPoint(a, at))}
        onMove={(id, to) => sheet.setAims((a) => movePoint(a, id, to))}
        onDelete={([id]) => id !== undefined && sheet.setAims((a) => removePoint(a, id))}
        placeLabel={t('photo.placeAim')}
        over={<Veil p={p} />}
      />
    ),
    panel: <PointsPanel props={props} picked={picked} />,
    first: {
      words: t('sheet.usePoints', { n: points.length }),
      disabled: points.length === 0 || p.busy !== undefined,
      onClick: () => sheet.go('holes'),
    },
    other: { words: t('back'), isMain: false, onClick: () => onKind(undefined) },
  }
}

/** What to do with one hole: another number, a move, or away with it. */
function OneHole({ props, editing, mark }: { props: StepProps; editing: Editing; mark: HoleMark }): ReactElement {
  const { p, photo, group, sheet, goal } = props
  const t = useText()
  const { question } = sheet
  const own = sheet.groups.find((g) => [...g.marks, ...g.toCheck, ...g.spare].includes(mark))
  return (
    <>
      <Text size="sm" fw={700} role="status">
        {t('sheet.whichPoint')}
      </Text>
      <Numbers
        sheet={sheet}
        firstNumber={goal.firstNumber}
        label={t('sheet.whichPoint')}
        pressed={own?.point.id}
        onPick={({ point }) => {
          p.edit({ do: 'give', id: mark.id, point: point.id })
          if (!question) editing.setSelected(undefined)
        }}
      />
      <MarkTools {...{ p, photo, group, editing }} />
    </>
  )
}

/** What the groups on the bulls of a face are, and what saving confirms of it. */
function OnBulls(props: StepProps): ReactElement | null {
  const { sheet, kind, bulls, onSetup } = props
  if (!bulls || sheet.question) return null
  return (
    <>
      <PerBullKind {...props} />
      {/* the setup is of one group: a test has its own step for what its groups are shot with */}
      <Values {...props} onSetup={kind === 'several' ? onSetup : undefined} confirms />
    </>
  )
}

/** The holes, by the numbers of their points. */
function HolesPanel({ props, editing }: { props: StepProps; editing: Editing }): ReactElement {
  const { p, sheet, goal, kind, bulls } = props
  const { focused, groups } = sheet
  const t = useText()
  const n = goal.firstNumber + (focused ? groups.indexOf(focused) : 0)
  return (
    <>
      {sheet.question?.isCount && focused?.shots !== undefined && (
        <Text size="sm" fw={700} role="status">
          {t('sheet.countOff', { n, holes: t('sheet.hole.on', { n: focused.marks.length }), all: focused.shots })}
        </Text>
      )}
      <Numbers
        sheet={sheet}
        firstNumber={goal.firstNumber}
        label={t('sheet.points')}
        pressed={focused?.point.id}
        onPick={(g) => {
          editing.setSelected(undefined)
          sheet.show(g.point.id === focused?.point.id ? undefined : g)
        }}
      />
      {focused && <Missing p={p} group={focused} />}
      <PerGroup sheet={sheet} n={n} />
      <Text size="sm" role="status">
        {t(bulls ? 'photo.marked' : 'sheet.marked', { n: groups.reduce((all, g) => all + g.marks.length, 0) })}
      </Text>
      <LeftOut p={p} />
      {kind === 'several' && goal.isNew && <Text size="sm">{t('sheet.newSession')}</Text>}
      <OnBulls {...props} />
    </>
  )
}

/** The button that saves the groups with holes, with how many marks that leaves out. */
export function useSaveStep(
  { p, sheet: { groups }, isSaving }: Pick<StepProps, 'p' | 'sheet' | 'isSaving'>,
  onClick: () => void,
): MainStep {
  const t = useText()
  const n = groups.filter((g) => g.marks.length > 0).length
  const unchecked = groups.reduce((all, g) => all + g.spare.length, 0)
  const words = [t('sheet.save', { n }), ...(unchecked > 0 ? [unbroken(t('photo.unchecked', { n: unchecked }))] : [])]
  return { words: words.join(', '), disabled: p.busy !== undefined || isSaving || n === 0, onClick }
}

/** Saves the groups of no test, those on bulls once the user has seen what that confirms. */
function useSaveSeveral(props: StepProps): MainStep {
  const { sheet, bulls, save, saveSeen } = props
  const now = () => void save(sheet.groups, () => ({}))
  return useSaveStep(props, bulls ? () => saveSeen(now) : now)
}

/** The holes are right: on the bulls a test goes on once the user has seen what saving confirms, as that stands here and not at its last step. */
const goOn = ({ sheet, bulls, kind, saveSeen }: StepProps): void =>
  bulls && kind !== 'several' ? saveSeen(sheet.ask) : sheet.ask()

/** The way back to the points; none from the bulls, which the user has not set. */
function useBack({ sheet, bulls, isSaving }: StepProps): MainStep | undefined {
  const words = useText()('back')
  return bulls ? undefined : { words, isMain: false, disabled: isSaving, onClick: () => sheet.go('points') }
}

/** The buttons of the bar while the holes are checked. */
function useHolesBar(props: StepProps, editing: Editing, answer: ReturnType<typeof useAnswer>) {
  const { p, sheet, kind } = props
  const { question } = sheet
  const back = useBack(props)
  const t = useText()
  const toSave = useSaveSeveral(props)
  const picked = p.marking.marks.some((m) => m.id === editing.selected)
  if (question?.unclear && (!picked || editing.selected === question.unclear.id)) {
    const { unclear, group } = question
    return {
      first: { words: t('photo.done'), onClick: () => p.edit({ do: 'give', id: unclear.id, point: group.point.id }) },
    }
  }
  if (picked || editing.tap) return { first: { words: t('photo.done'), onClick: () => editing.setSelected(undefined) } }
  if (question?.isCount)
    return {
      first: { words: t('sheet.right'), onClick: sheet.countIsRight },
      other: { words: t('back'), isMain: false, onClick: sheet.stopAsking },
    }
  if (question) return { first: answer.ofOne?.yes ?? answer.give, other: answer.ofOne?.no }
  const isLast = kind === 'several' && !sheet.isOpen
  return {
    first: isLast ? toSave : { ...toSave, words: t('sheet.right'), onClick: () => goOn(props) },
    other: back,
  }
}

/** The photo with its holes and their points; a hole asked about is selected. */
function useHolesStep(props: StepProps): StepView {
  const { p, photo, sheet, kind, bulls, onRetake } = props
  const t = useText()
  const editing = useMarkEditing(p)
  const { question, view } = sheet
  const answer = useAnswer(p, {
    marks: question?.toCheck.slice(0, atOnce) ?? [],
    areOff: false,
    n: question?.toCheck.length ?? 0,
  })
  const holes = useHoleMarks(props, editing.tap !== undefined)
  const aims = usePointMarks(props, true)
  const selected = editing.selected ?? question?.unclear?.id
  const mark = p.marking.marks.find((m) => m.id === selected)
  const isAsked = mark !== undefined && mark.id === question?.unclear?.id
  const panel = () => {
    if (mark) return <OneHole props={props} editing={isAsked ? { ...editing, selected } : editing} mark={mark} />
    if (question && !question.isCount) return <ToCheck {...{ p, photo, answer }} group={props.group} />
    return <HolesPanel props={props} editing={editing} />
  }
  return {
    view: (
      <PhotoView
        key={view.key}
        label={t('photo.label.marks')}
        src={photo.src}
        size={photo}
        fills
        fitTo={view.fitTo}
        marks={[...aims, ...holes]}
        selected={selected}
        tapMoves={editing.tap === 'move'}
        hole={newHole(p, photo)}
        onSelect={editing.setSelected}
        onPlace={(at) => placeAt(p, at, photo)}
        onMove={(id, to, byKey) => {
          if (id === selected) editing.keepSelected()
          p.edit({ do: 'move', id, to, byKey })
        }}
        onDelete={(ids) => p.edit({ do: 'delete', ids })}
        placeLabel={t('photo.addMark')}
        outlines={linesOf(sheet)}
        over={<Veil p={p} />}
      >
        <Button variant="default" px="sm" onClick={onRetake}>
          {t('group.newPhoto')}
        </Button>
      </PhotoView>
    ),
    panel: panel(),
    ...useHolesBar(props, editing, answer),
    below: kind === 'several' && !bulls && !mark && !question && (
      <>
        <ScaleLine p={p} onChange={sheet.changeScale} />
        <ForAll {...props} />
      </>
    ),
  }
}

/** The step of the sheet that is done on its photo now. */
export function usePointsStep(props: StepProps): StepView {
  const steps = { scale: useScaleStep(props), points: useAimsStep(props), holes: useHolesStep(props) }
  const { step } = props.sheet
  return steps[step === 'loads' ? 'holes' : step]
}
