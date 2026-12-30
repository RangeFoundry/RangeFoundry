/** The open photo in the place of the target of its group: its marks to check and correct, what it goes by, and the button that saves the shots. */
import { Alert, Button, Stack, Text, VisuallyHidden } from '@mantine/core'
import { counted, foundNothing, shotsOf, startOn, tornHoles } from '@rangefoundry/photo-marks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import {
  type ChoiceSection,
  isWindowOpen,
  onKeys,
  type PhotoMark,
  PhotoView,
  useOncePressed,
  useText,
} from '@rangefoundry/range-ui'
import { type Shot, type Group as ShotGroup, withSetupAt } from '@rangefoundry/session-model'
import { type Point, timesAt } from '@rangefoundry/shot-groups'
import type { Message, Translate } from '@rangefoundry/shotbook-texts'
import {
  type ComponentProps,
  Fragment,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import { useOfferOrder } from '../alike-faces.ts'
import { type AtSave, type Fewer, useFewer, useSavedAsRight } from '../FewerShots.tsx'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { Confirm } from '../ui.tsx'
import type { MarkSteps } from '../undo.tsx'
import { batchNow } from '../unsaved.ts'
import {
  type MainStep,
  type SavedSoFar,
  SaveShots,
  type Saving,
  SetAim,
  SeveralBulls,
  ShareChoice,
  worstOf,
} from './AddShots.tsx'
import { findSetupButton, isSetupButton, openFaces } from './Asked.tsx'
import { CheckPanel, type Editing, newHole, placeAt, useAnswer, useMarkEditing, useMarkLabel } from './CheckPanel.tsx'
import { useCheckResult } from './CheckResult.tsx'
import { type CheckRowsProps, FasterSearch, needsScale, ScaleAndHoles } from './CheckRows.tsx'
import { ChangePhoto, type OnPhoto, Status } from './ChoosePhoto.tsx'
import { FaceNote, OtherFace, useTwoFaces } from './Faces.tsx'
import { foundNone, NoHoles, useSizeList } from './HoleSize.tsx'
import type { BullsNote } from './PerBull.tsx'
import { ScaleByHand } from './ScaleByHand.tsx'
import { type SheetProps, SheetScreen } from './SheetKind.tsx'
import { missingShots } from './ShotCount.tsx'
import { type Torn, useTorn } from './torn.ts'
import type { PhotoState } from './use-photo.ts'
import { useSlow, Veil } from './Veil.tsx'

/** Why the model did not run; what became of a late one is told as it is now. */
function modelProblem({ found, model }: PhotoState): Message | undefined {
  if (!found?.modelLate) return found?.modelProblem
  if (model.loading && !model.ready) return { key: 'model.downloading' }
  return model.problem ?? { key: 'model.late' }
}

/** What the search did without, and why. */
function Notes({ p }: { p: PhotoState }): ReactElement {
  const t = useText()
  const problem = modelProblem(p)
  return (
    <>
      {p.noCartridges && (
        <Alert color="orange" variant="outline" p="xs">
          {t('photo.noCartridges')}
        </Alert>
      )}
      {problem && (
        <Alert color="orange" variant="outline" p="xs">
          {/* not the title of the alert, whose orange is too pale */}
          <Text size="sm" fw={700}>
            {t('photo.simpler.title')}
          </Text>
          {t('photo.simpler', { problem: t.message(problem) })}
        </Alert>
      )}
    </>
  )
}

/** The worst that makes the holes hard to find on this photo, and what helps; it stops nothing. */
function QualityHints({ p, onRetake }: { p: PhotoState; onRetake: () => void }): ReactElement | null {
  const t = useText()
  const worst = worstOf(p)
  if (worst.length === 0) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      {worst.map(({ problem, n = 0 }) => (
        <Text key={problem} size="sm">
          {t(`photo.quality.${problem}`, { n })}
        </Text>
      ))}
      <Button className="photo-check-retake" variant="subtle" px={0} onClick={onRetake}>
        {t('photo.retake')}
      </Button>
    </Alert>
  )
}

/** The marks as the photo draws and names them. */
function useMarksOnPhoto(p: PhotoState, group: ShotGroup, { tap }: Editing): PhotoMark[] {
  const t = useText()
  const labelOf = useMarkLabel(p, group)
  const times = timesAt(p.marking.marks)
  const marks = p.marking.marks.map(
    (m, i): PhotoMark => ({
      id: m.id,
      x: m.x,
      y: m.y,
      r: m.d / 2,
      look: m.look,
      label: (times[i] ?? 0) > 1 ? `${labelOf(m, i)}, ×${times[i]}` : labelOf(m, i),
      times: times[i],
      // a hole may lie right beside another
      through: tap !== undefined,
    }),
  )
  return p.marking.aim && !p.scale?.face ? [...marks, aimMark(p.marking.aim, p, t('target.aim'))] : marks
}

const aimMark = (aim: Point, p: PhotoState, label: string): PhotoMark => ({
  id: 'aim',
  ...aim,
  r: (p.photo?.width ?? 0) / 60,
  look: 'aim',
  label,
  through: true,
})

/** The points of the face, with the marks beside it. */
const wholeOf = ({ scale, found }: PhotoState): Point[] | undefined =>
  scale && !foundNothing(scale) && scale.outlines.length > 0
    ? [...scale.outlines.flat(), ...(found?.marks ?? [])]
    : undefined

/** What the view shows until the user moves it: the marks, also those to check; once shots are missing the whole face, as they can be anywhere, unless the holes are torn into one. */
function useStart(p: PhotoState, group: ShotGroup): Point[] | undefined {
  const [isWide, setIsWide] = useState(false)
  const marks = p.found?.marks ?? []
  const lacks = missingShots(p, group) > 0 && tornHoles(marks).length === 0 && !p.found?.regions.length
  // it stays so: the view must not jump with the last one set
  if (lacks && !isWide) setIsWide(true)
  const whole = wholeOf(p)
  return whole && p.scale && !isWide ? (startOn(marks, p.scale) ?? whole) : whole
}

/** The photo with its marks, and what a tap or a drag does to them. */
function MarkedPhoto(props: {
  p: PhotoState
  photo: NonNullable<PhotoState['photo']>
  group: ShotGroup
  editing: Editing
  torn: Torn | undefined
}): ReactElement {
  const { p, photo, group, torn } = props
  const { selected, setSelected, keepSelected, tap, setTap } = props.editing
  const t = useText()
  const marks = useMarksOnPhoto(p, group, props.editing)
  const whole = wholeOf(p)
  const fitTo = useStart(p, group)
  const isAim = tap === 'aim'
  return (
    <PhotoView
      label={t(isAim ? 'photo.label.aim' : 'photo.label.marks')}
      src={photo.src}
      size={photo}
      fills
      toolsOver={p.busy ? 'waits' : 'placed'}
      fitTo={fitTo}
      whole={whole && { points: whole, label: t('target.whole') }}
      marks={marks}
      selected={selected}
      tapMoves={tap === 'move'}
      hole={newHole(p, photo)}
      places={isAim ? 'aim' : undefined}
      onSelect={setSelected}
      onPlace={(at) => {
        if (isAim) {
          p.edit({ do: 'aim', to: at })
          setTap(undefined)
        } else placeAt(p, at, photo)
      }}
      onMove={(id, to, byKey) => {
        // for the next drag, until a tap lets go of it
        if (id === selected) keepSelected()
        p.edit(id === 'aim' ? { do: 'aim', to, byKey } : { do: 'move', id, to, byKey })
      }}
      onDelete={(all) => {
        const ids = all.filter((id) => id !== 'aim')
        if (ids.length > 0) p.edit({ do: 'delete', ids })
      }}
      placeLabel={t(isAim ? 'photo.placeAim' : 'photo.addMark')}
      outlines={p.scale?.outlines}
      over={<Veil p={p} />}
      regions={[
        ...(p.found?.regions ?? []).map((r) => ({ outline: r.outline, text: t('photo.region', { n: r.holes }) })),
        ...(torn ? [torn] : []),
      ]}
    />
  )
}

/** The photo in the room it has; Escape lets go of a mark. */
const PhotoArea = ({
  area,
  ...of
}: ComponentProps<typeof MarkedPhoto> & { area: RefObject<HTMLDivElement | null> }): ReactElement => (
  <div
    className="photo-check-area"
    ref={area}
    tabIndex={-1}
    role="presentation"
    onKeyDown={onKeys([['Escape', () => of.editing.setSelected(undefined)]])}
  >
    <div className="photo-check-view">
      <MarkedPhoto {...of} />
    </div>
  </div>
)

/** The button that saves, or asks what comes first. */
const nextStep = (): HTMLElement | null => document.querySelector<HTMLElement>('.photo-check-save')

/** Moves the focus on when the control that had it is gone: from an answer to the next step, from the way to the setup to the new one, else to the photo, as from the sheet the photo came from, so the keyboard goes on from there. */
export function useKeptFocus(
  area: RefObject<HTMLDivElement | null>,
): (e: { target: Element; currentTarget: Element }) => void {
  const last = useRef<{ e: Element; isAnswer: boolean; isSetup: boolean }>(undefined)
  useEffect(() => {
    // nor from a window, or from the question for several photos, which opens by itself
    if (document.activeElement?.closest('main') || isWindowOpen() || batchNow()?.isAsked === false) return
    area.current?.querySelector<SVGElement>('svg[role="group"]')?.focus({ preventScroll: true })
  }, [area])
  useEffect(() => {
    if (!last.current || last.current.e.isConnected) return
    // the user went on in the page
    if (document.activeElement?.closest('main')) {
      last.current = undefined
      return
    }
    // its sheet can only give the focus back to the button that is gone
    if (last.current.isSetup) {
      if (!isWindowOpen()) (findSetupButton() ?? nextStep())?.focus()
      return
    }
    // or in a window over it: a press takes the focus from there for a moment, and must not find it moved
    if (document.activeElement !== document.body) return
    if (last.current.isAnswer) {
      // not while a new search disables it
      nextStep()?.focus()
      return
    }
    const photo = area.current?.querySelector<SVGElement>('svg[role="group"]')
    ;(photo ?? area.current)?.focus({ preventScroll: true })
  })
  return (e) => {
    // a window gives the focus back to what opened it
    if (!e.currentTarget.contains(e.target)) return
    last.current = {
      e: e.target,
      isAnswer: e.target.closest('#photo-check-face, .photo-check-other') !== null,
      isSetup: isSetupButton(e.target),
    }
  }
}

/** Changes the photo, after a question when `asks`, as the user's corrections would go; `onChange` comes first. */
function useChange(asks: boolean, onOpen: OnPhoto, onChange: () => void): { ask: OnPhoto; question: ReactElement } {
  const t = useText()
  const [next, setNext] = useState<Parameters<OnPhoto>>()
  const [asking, setAsking] = useState(false)
  const change: OnPhoto = (...photo) => {
    onChange()
    onOpen(...photo)
  }
  return {
    ask: (...photo) => {
      if (!asks) return change(...photo)
      setNext(photo)
      setAsking(true)
    },
    question: (
      <Confirm
        opened={asking}
        title={t('photo.discard.title')}
        text={t('photo.discard')}
        action={t('photo.change')}
        onConfirm={() => next && change(...next)}
        onClose={() => setAsking(false)}
      />
    ),
  }
}

/** The marks as the page around the photo has them: what Save would make of them, and their steps for its Undo. */
export interface MarksNow {
  /** None before the scale is found, and accepted where it is a guess. */
  shots: Shot[]
  /** How many more misses the group has with them. */
  misses: number
  /** How many marks there are. */
  n: number
  /** Some more wait for a yes. */
  toCheck: boolean
  /** The user has to accept the scale or set it. */
  checkScale: boolean
  /** The face they count from, while the group has none. */
  faceId: string | undefined
  /** None while the scale is set by hand, which has no Undo. */
  steps: MarkSteps | undefined
  /** What to list first for the group: the cartridges that can have made the holes, and the faces that look the same. */
  cartridges: ChoiceSection | undefined
  faces: ChoiceSection | undefined
}

/** Tells the page of the marks, at each change of them. */
function useTold(props: CheckPhotoProps): void {
  const { p, group: into, onMarks } = props
  const t = useText()
  const sized = useSizeList(props)
  // as texts: the list is a new one each time
  const [title, ids] = [sized?.title, sized?.ids.join(' ')]
  const inOrder = useOfferOrder(into, p.scale?.face?.id)
  const alike = p.scale?.alternatives && inOrder(p.scale.alternatives)
  // the one the app found leads them
  const faceIds = alike && [p.scale?.face?.id, ...alike.map((f) => f.id)].filter(Boolean).join(' ')
  const { marking: now, scale: found, byHand: isByHand } = p
  const isOpen = needsScale(p)
  const tell = useEffectEvent(
    (
      {
        marking,
        scale,
        byHand,
        checkScale,
      }: Pick<PhotoState, 'marking' | 'scale' | 'byHand'> & { checkScale: boolean },
      group: ShotGroup,
      cartridges: ChoiceSection | undefined,
      faces: ChoiceSection | undefined,
    ) => {
      const measured = scale && !foundNothing(scale) && !checkScale ? shotsOf(marking, scale, group) : undefined
      onMarks({
        shots: measured?.shots ?? [],
        misses: marking.misses,
        n: counted(marking.marks).length,
        toCheck: marking.marks.some((m) => m.look === 'unsure'),
        checkScale: checkScale && !byHand,
        faceId: group.faceId === undefined ? scale?.face?.id : undefined,
        steps: byHand ? undefined : { past: marking.past, future: marking.future, edit: p.edit },
        cartridges,
        faces,
      })
    },
  )
  useEffect(() => {
    const cartridges = title === undefined ? undefined : { title, ids: ids?.split(' ').filter(Boolean) ?? [] }
    const faces = faceIds === undefined ? undefined : { title: t('photo.faces.sameRings'), ids: faceIds.split(' ') }
    tell({ marking: now, scale: found, byHand: isByHand, checkScale: isOpen }, into, cartridges, faces)
  }, [now, found, isByHand, isOpen, into, title, ids, faceIds, t])
  useEffect(() => () => onMarks(undefined), [onMarks])
}

export interface CheckPhotoProps extends CheckRowsProps {
  photo: NonNullable<PhotoState['photo']>
  /** The group's face. */
  face: TargetFace | undefined
  /** None for the example, which is never saved. */
  saved: SavedSoFar | undefined
  saving: Saving
  atSaveRef: AtSave
  /** Opens another photo in place of this one. */
  onOpen: OnPhoto
  /** What becomes of the photos to check after this one. */
  rest: ReactNode
  /** Goes on to the next of them; none without any. */
  onSkip: (() => void) | undefined
  /** The user may want to share the photo. */
  offered: boolean
  setOffered: (on: boolean) => void
  /** The group has a photo already, which this one replaces. */
  hasOld?: boolean | undefined
  /** The user keeps what the group has. */
  onKeep: () => void
  onLeave: () => void
  onMarks: (marks: MarksNow | undefined) => void
  onPickFace: (face: TargetFace) => void
  onDistance: (m: number | undefined) => void
  /** Opens the setup of the group. */
  onSetup: () => void
  /** What the menu has opened: the ways to another photo, or the scale and the holes. */
  asked: 'photo' | 'scale' | undefined
  onAsked: (asked: 'photo' | 'scale' | undefined) => void
  onChange: SheetProps['onChange']
  /** The photo may show several groups on one sheet; undefined where it is that of one. */
  sheet: SheetProps | undefined
  /** What to say of several bulls with shots. */
  bullsNote: BullsNote | undefined
  /** Asks again what is on the sheet; undefined where the user was not asked. */
  askAgain: (() => void) | undefined
}

/** What the user has to know before the shots are right, right above the button that saves them. */
function Hints(props: CheckPhotoProps & { onRetake: () => void }): ReactElement {
  const { p, group, onPickFace } = props
  return (
    <>
      <OtherFace p={p} group={group} onPick={onPickFace} />
      <SeveralBulls scale={p.scale} />
      <Notes p={p} />
      <QualityHints p={p} onRetake={props.onRetake} />
    </>
  )
}

/** What the photo goes by and what the user is asked, under it or beside it. */
function Beside(props: CheckPhotoProps & { waits: boolean }): ReactElement {
  const { p, group, waits, offered, setOffered } = props
  const t = useText()
  return (
    <Stack className="photo-check-side" gap="xs" data-waits={waits || undefined}>
      {!p.byHand && (
        <>
          <FasterSearch {...props} />
          {foundNone(p) && <NoHoles {...props} />}
          {/* also while the first search runs: a scale by hand need not wait for it */}
          <ScaleAndHoles {...props} opened={props.asked === 'scale'} onClose={() => props.onAsked(undefined)} />
          <FaceNote p={p} group={group} />
        </>
      )}
      {props.askAgain && !waits && (
        <Button variant="default" style={{ alignSelf: 'flex-start' }} onClick={props.askAgain}>
          {t('sheet.kind')}
        </Button>
      )}
      {/* the photo itself was offered when it was new */}
      {!waits && !p.marking.ofShots && props.saved && <ShareChoice offered={offered} setOffered={setOffered} />}
      {!waits && (
        <Text size="sm" c="dimmed">
          {props.saved && t(props.saved)} {props.rest}
        </Text>
      )}
    </Stack>
  )
}

/** What comes before the shots can be saved: to let go of the mark, the answer on those to check, the other shots in a torn hole, and the face where a guess of it is not chosen. */
function firstStep(
  { p, saving }: CheckPhotoProps,
  { editing, torn }: { editing: Editing; torn: Torn | undefined },
  answer: ReturnType<typeof useAnswer>,
  t: Translate,
): { first?: MainStep | undefined; other?: MainStep | undefined } {
  if (p.busy !== undefined) return {}
  if (editing.selected !== undefined || editing.tap)
    return { first: { words: t('photo.done'), onClick: () => editing.setSelected(undefined) } }
  if (answer.marks.length > 0) return { first: answer.ofOne?.yes ?? answer.give, other: answer.ofOne?.no }
  if (torn?.add) return { first: torn.add }
  return saving.needsFace && saving.n > 0 ? { first: { words: t('score.chooseFace'), onClick: openFaces } } : {}
}

/** One end of what saving confirms: with large text not both may fit. */
interface End {
  e: Element
  at: 'start' | 'end'
  key: string
}

/** Whether nothing covers it, as the bar would. */
function isSeen({ e, at }: Pick<End, 'e' | 'at'>): boolean {
  const { left, width, top, bottom } = e.getBoundingClientRect()
  // in the middle: a round corner is not of it
  return e.contains(document.elementFromPoint(left + width / 2, at === 'start' ? top + 1 : bottom - 1))
}

/** Saves the shots with the first press, but says no yes to a doubt about the scale that was not in view: a press then brings the next of it in `panel` there, and one after the last saves. `note`: what is in view now counts. `told`: how many presses saved nothing. */
function useSaveSeen(
  panel: RefObject<HTMLElement | null>,
  src: string,
  { ask }: Saving,
): { save: (then?: () => void) => void; note: () => void; told: number } {
  const seen = useRef({ of: '', keys: new Set<string>() })
  const [told, setTold] = useState(0)
  /** What a yes is said to, once what of it is in view is noted. */
  const look = () => {
    const values = panel.current?.querySelector('.photo-check-values')
    if (!values) return null
    // a face the photo clearly shows is none of it: its rings lie on the photo
    const ends = [...values.querySelectorAll('[data-confirmed]')].flatMap((e, i) =>
      (['start', 'end'] as const).map((at): End => ({ e, at, key: `${i} ${at}` })),
    )
    const now = `${src} ${values.textContent}`
    if (seen.current.of !== now) seen.current = { of: now, keys: new Set() }
    const { keys } = seen.current
    const note = () => {
      for (const end of ends) if (isSeen(end)) keys.add(end.key)
    }
    note()
    return { values, ends, keys, note }
  }
  const save = (then: () => void = ask) => {
    const now = look()
    const next = now?.ends.find(({ key }) => !now.keys.has(key))
    if (!now || !next) return then()
    const { values, ends, keys, note } = now
    values.scrollIntoView({ block: 'nearest' })
    if (!ends.every(isSeen)) next.e.scrollIntoView({ block: next.at })
    // as far as the page scrolls: else no press would ever save
    keys.add(next.key)
    note()
    setTold((n) => n + 1)
  }
  return { save, note: () => void look(), told }
}

/** {@link useSaveSeen}, with the question whether a shot is missing: saving with it in view answers it. */
function useSaveAsked(
  { photo, session, saving, atSaveRef }: CheckPhotoProps,
  result: ReturnType<typeof useCheckResult>,
  panel: RefObject<HTMLElement | null>,
): ReturnType<typeof useSaveSeen> & { fewer: Fewer | undefined; onSave: () => void } {
  const seen = useSaveSeen(panel, photo.src, saving)
  const fewer = useFewer(session, result)
  const isInView = () => {
    const words = panel.current?.querySelector('[data-fewer]')
    // the save bar may cover the answers alone
    const last = panel.current?.querySelector('.fewer-answers > :last-child')
    return words && last ? isSeen({ e: words, at: 'start' }) && isSeen({ e: last, at: 'end' }) : false
  }
  const look = useSavedAsRight(fewer, { of: photo.src, isInView, atSaveRef })
  const onSave = () => {
    look()
    seen.save()
  }
  return { ...seen, fewer, onSave }
}

/** What stands in place of the marks to check: the steps of a sheet with several groups, or the scale set by hand. */
function OtherWay(
  props: CheckPhotoProps & {
    area: RefObject<HTMLDivElement | null>
    panel: RefObject<HTMLDivElement | null>
    saveSeen: (then: () => void) => void
    onRetake: () => void
    children: ReactElement
  },
): ReactElement {
  const { p, photo, session, group, sheet, area, onRetake, children } = props
  const hints = <QualityHints p={p} onRetake={onRetake} />
  if (sheet) return <SheetScreen key={photo.src} {...props} {...sheet} hints={hints} />
  return <ScaleByHand {...{ p, photo, session, group, area, hints }}>{children}</ScaleByHand>
}

/** Brings the photo and what is said of it into view. */
function useInView(
  area: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  { p, group }: Pick<CheckPhotoProps, 'p' | 'group'>,
): void {
  // the page may be scrolled, or the screen too small for all above the photo
  useEffect(() => {
    area.current?.scrollIntoView({ block: 'nearest' })
    // last: what the button that saves confirms must be in view with it
    panel.current?.scrollIntoView({ block: 'nearest' })
  }, [area, panel])
  const isOther = useTwoFaces(p.scale, group) !== undefined
  const hasHints = isOther || worstOf(p).length > 0 || modelProblem(p) !== undefined
  // they come with the end of the search, and make the panel higher
  useEffect(() => {
    if (hasHints) panel.current?.scrollIntoView({ block: 'nearest' })
  }, [hasHints, panel])
}

export function CheckPhoto(props: CheckPhotoProps): ReactElement {
  const { p, photo, session, group, face } = props
  const t = useText()
  const editing = useMarkEditing(p)
  const area = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const onFocus = useKeptFocus(area)
  const { ask, question } = useChange(p.corrected && props.saved !== undefined, props.onOpen, () =>
    editing.setSelected(undefined),
  )
  const slow = useSlow(p.busy !== undefined)
  // the first search is still on its way: what depends on it comes once, in its place; a search that takes long can be helped with a scale by hand
  const isFirst = !p.scale && p.busy !== undefined
  const waits = isFirst && !slow
  useTold(props)
  useInView(area, panel, props)
  const isExample = props.saved === undefined
  const torn = useTorn(p, session, group, props.saving.confirms)
  const result = useCheckResult({ ...props, isExample })
  const { save, note, told, fewer, onSave } = useSaveAsked(props, result, panel)
  const parts = {
    ...props,
    editing,
    torn,
    result,
    fewer,
    isExample,
    onRetake: () => props.onAsked('photo'),
  }
  const answer = useAnswer(p)
  const { first, other } = firstStep(props, parts, answer, t)
  const beside = <Beside {...props} waits={waits} />
  return (
    <div className="photo-check-group" role="group" aria-label={t(p.byHand ? 'scale.title' : 'photo.check')}>
      <div className="photo-check" role="presentation" onFocus={onFocus} {...useOncePressed()}>
        {p.busy !== 'opening' && <PhotoDrop onPhotos={([file]) => file && ask(file)} />}
        {/* a key: another photo starts with its own view and points */}
        <Fragment key={photo.src}>
          {props.sheet || p.byHand ? (
            <OtherWay {...parts} area={area} panel={panel} saveSeen={save}>
              {beside}
            </OtherWay>
          ) : (
            <>
              <PhotoArea {...{ area, p, photo, group, editing, torn }} />
              <Stack key={isFirst ? 'waits' : 'says'} ref={panel} className="photo-check-panel" gap={6}>
                <Status p={p} brief />
                {!p.busy && (
                  <CheckPanel
                    {...parts}
                    answer={answer}
                    onSplit={note}
                    onSet={(values) => props.onChange((s) => withSetupAt(s, group.id, values))}
                  />
                )}
                <Hints {...parts} />
              </Stack>
              <SaveShots
                {...props}
                onSave={onSave}
                hasOld={props.hasOld ?? false}
                first={first}
                other={other}
                needs={!editing.tap && <SetAim p={p} onSetAim={() => editing.setTap('aim')} />}
              />
              {beside}
            </>
          )}
        </Fragment>
        <VisuallyHidden role="status">{told > 0 && <span key={told}>{t('photo.notYet')}</span>}</VisuallyHidden>
        <ChangePhoto
          face={face}
          opened={props.asked === 'photo'}
          onClose={() => props.onAsked(undefined)}
          onPhoto={ask}
        />
        {question}
      </div>
    </div>
  )
}
