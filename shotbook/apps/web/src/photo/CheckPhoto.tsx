/** The open photo in the place of the target of its group: its marks to check and correct, what it goes by, and the button that saves the shots. */
import { ActionIcon, Alert, Button, Group, Stack, Text } from '@mantine/core'
import { counted, foundNothing, placer, shotsOf } from '@rangefoundry/photo-marks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import {
  type ChoiceSection,
  type EditMode,
  LineIcon,
  ModeSwitch,
  modeKeys,
  NameTip,
  onKeys,
  type PhotoMark,
  PhotoMarkIcon,
  PhotoView,
  shownPlace,
  useText,
} from '@rangefoundry/range-ui'
import type { Shot, Group as ShotGroup } from '@rangefoundry/session-model'
import { canScore } from '@rangefoundry/session-stats'
import type { Point } from '@rangefoundry/shot-groups'
import type { Message } from '@rangefoundry/shotbook-texts'
import {
  Fragment,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import { CheckScale } from '../CheckScale.tsx'
import { useGroupLayout } from '../layout.ts'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { Confirm } from '../ui.tsx'
import type { MarkSteps } from '../undo.tsx'
import { batchNow } from '../unsaved.ts'
import { LeftOut, type SavedSoFar, SaveShots, type Saving, SetAim, SeveralBulls, ShareChoice } from './AddShots.tsx'
import { type CheckRowsProps, FasterSearch, needsScale, ScaleAndHoles } from './CheckRows.tsx'
import { ChangePhoto, type OnPhoto, Status } from './ChoosePhoto.tsx'
import { FaceNote, OtherFace, useOfferOrder } from './Faces.tsx'
import { foundNone, NoHoles, useSizeList } from './HoleSize.tsx'
import { ScaleByHand } from './ScaleByHand.tsx'
import { missesOf, missingShots, ShotCount } from './ShotCount.tsx'
import { holePx, type PhotoState } from './use-photo.ts'
import { useSlow, Veil } from './Veil.tsx'

/** Why the model did not run; what became of a late one is told as it is now. */
function modelProblem({ found, model }: PhotoState): Message | undefined {
  if (!found?.modelLate) return found?.modelProblem
  if (model.loading) return { key: 'model.downloading' }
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
  const worst = p.found?.quality?.slice(0, 2) ?? []
  if (worst.length === 0) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      {worst.map(({ problem, n = 0 }) => (
        <Text key={problem} size="sm" mb={4}>
          {t(`photo.quality.${problem}`, { n })}
        </Text>
      ))}
      <Button variant="default" onClick={onRetake}>
        {t('photo.retake')}
      </Button>
    </Alert>
  )
}

/** The marks as the photo draws and names them. */
function useMarksOnPhoto(p: PhotoState, group: ShotGroup): PhotoMark[] {
  const t = useText()
  const { display } = useSettings()
  const place = p.scale && placer(p.scale, group, p.marking.aim)
  const through = missingShots(p, group) > 0
  const marks = p.marking.marks.map(
    (m, i): PhotoMark => ({
      id: m.id,
      x: m.x,
      y: m.y,
      r: m.d / 2,
      look: m.look,
      label: [t(`photo.mark.${m.look}`, { n: i + 1 }), ...(place ? [shownPlace(place(m), display, t)] : [])].join(': '),
      through,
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

/** The mode and the selected mark; each change of mode, and each step of Undo, lets go of the mark. */
function useMarkEditing({ marking }: PhotoState) {
  const [mode, setMode] = useState<EditMode>('add')
  const [picked, setPicked] = useState<{ id: string; beside: Point | undefined }>()
  const setSelected = (id: string | undefined, beside?: Point) =>
    setPicked(id === undefined ? undefined : { id, beside })
  const { future } = marking
  const [seen, setSeen] = useState(future)
  if (future !== seen) {
    setSeen(future)
    setPicked(undefined)
  }
  return {
    mode,
    setMode: (next: EditMode) => {
      setMode(next)
      setSelected(undefined)
    },
    selected: picked?.id,
    /** Where a finger tapped that took the selected mark from beside it. */
    beside: picked?.beside,
    setSelected,
  }
}

const photoLabels = {
  add: 'photo.label.marks',
  move: 'photo.label.move',
  delete: 'photo.label.delete',
  aim: 'photo.label.aim',
} as const

type Editing = ReturnType<typeof useMarkEditing>

/** The holes the view starts with: the face, and those found beside it. */
const startOf = ({ scale, found }: PhotoState): Point[] | undefined =>
  scale && !foundNothing(scale) && scale.outlines.length > 0
    ? [...scale.outlines.flat(), ...(found?.marks ?? [])]
    : undefined

/** The mark on whose hole a point lies: one placed there is a second hole in it. */
const markUnder = ({ marking }: PhotoState, at: Point): string | undefined =>
  marking.marks.find((m) => Math.hypot(m.x - at.x, m.y - at.y) < m.d / 2)?.id

/** A new mark where the user points. */
const placeAt = (p: PhotoState, at: Point, photo: CheckPhotoProps['photo']) =>
  p.edit({ do: 'place', at, d: holePx(p.scale, p.found?.holeSize ?? p.hole, photo), on: markUnder(p, at) })

/** The photo with its marks, and what a tap or a drag does to them. */
function MarkedPhoto(props: {
  p: PhotoState
  photo: NonNullable<PhotoState['photo']>
  group: ShotGroup
  editing: Editing
  onChange: () => void
}): ReactElement {
  const { p, photo, group } = props
  const { mode, setMode, selected, setSelected } = props.editing
  const t = useText()
  const marks = useMarksOnPhoto(p, group)
  return (
    <PhotoView
      label={t(photoLabels[mode])}
      mode={mode === 'aim' ? 'add' : mode}
      src={photo.src}
      size={photo}
      fills
      fitTo={startOf(p)}
      // a tap for the aim must not take a hole beside it
      marks={mode === 'aim' ? [] : marks}
      selected={selected}
      onSelect={setSelected}
      onPlace={(at) => {
        if (mode === 'aim') {
          p.edit({ do: 'aim', to: at })
          setMode('add')
        } else placeAt(p, at, photo)
      }}
      onMove={(id, to, byKey) => {
        p.edit(id === 'aim' ? { do: 'aim', to, byKey } : { do: 'move', id, to, byKey })
        // the hole beside it may be the one it was moved to
        setSelected(selected)
      }}
      onDelete={(all) => {
        const ids = all.filter((id) => id !== 'aim')
        if (ids.length > 0) p.edit({ do: 'delete', ids })
      }}
      placeLabel={t(mode === 'aim' ? 'photo.placeAim' : 'photo.addMark')}
      outlines={p.scale?.outlines}
      over={<Veil p={p} />}
      regions={p.found?.regions.map((r) => ({ outline: r.outline, text: t('photo.region', { n: r.holes }) }))}
    >
      <NameTip label={t('photo.change')}>
        <ActionIcon
          variant="default"
          aria-label={t('photo.change')}
          disabled={p.busy === 'opening'}
          onClick={props.onChange}
        >
          <LineIcon path="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 9a4 4 0 1 0 0 8a4 4 0 0 0 0-8" />
        </ActionIcon>
      </NameTip>
    </PhotoView>
  )
}

/** How many holes are marked, of how many shots once the user gave that, and what to do about the others. */
function CountText({ p, group, unsure }: Pick<CheckPhotoProps, 'p' | 'group'> & { unsure: number }): ReactElement {
  const t = useText()
  const { shots, marking } = p
  const n = counted(marking.marks).length
  const misses = missesOf(p, group)
  const missing = missingShots(p, group)
  let next = missing > 0 ? t('photo.tapOthers', { n: missing }) : ''
  if (unsure > 0) next = t('photo.count.unsure', { n: unsure })
  const isGiven = shots !== undefined && !marking.ofShots
  const over = isGiven ? n + misses - shots : 0
  const overText = () => {
    const all = { shots: t('count.shots', { n: shots ?? 0 }), over: t('score.tooMany', { n: over }) }
    return misses > 0 ? t('photo.overMisses', { marked: n, n: misses, ...all }) : t('photo.overCount', { n, ...all })
  }
  // one button in one place, before and after the number is given: the focus comes back to it
  return (
    <>
      {!isGiven && (
        <>
          <b>{t('photo.marked', { n })}</b> {next}{' '}
        </>
      )}
      {!marking.ofShots && (
        <ShotCount p={p}>{over > 0 ? overText() : isGiven && t('photo.markedOf', { n, all: shots })}</ShotCount>
      )}
      {isGiven && ` ${next}`}
      {misses > 0 && over <= 0 && ` ${t('shots.misses', { n: misses })}.`}
    </>
  )
}

/** The other choice for a shot without a mark: it missed the paper; once none is left without, the way to take that back. The scale comes first, as without it nothing scores. */
function Miss({ p, group }: Pick<CheckPhotoProps, 'p' | 'group'>): ReactElement | null {
  const t = useText()
  const offers = canScore(group, useScoring()) && !needsScale(p) && missingShots(p, group) > 0
  // one of the two: a second button would push the photo down
  if (!offers && missesOf(p, group) === 0) return null
  return (
    <Button variant="default" px="sm" onClick={() => p.edit({ do: 'miss', by: offers ? 1 : -1 })}>
      {t(offers ? 'score.miss' : 'shots.missBack')}
    </Button>
  )
}

/** One line: what a tap does now, or how many holes are marked and how many need a yes, then whether the scale does. */
function StatusLine(props: Pick<CheckPhotoProps, 'p' | 'group'> & { editing: Editing }): ReactElement {
  const { p, group } = props
  const { mode, selected } = props.editing
  const t = useText()
  const { side } = useGroupLayout()
  const { marks } = p.marking
  const i = marks.findIndex((m) => m.id === selected)
  const ids = marks.filter((m) => m.look === 'unsure').map((m) => m.id)
  const plain = i >= 0 ? t(mode === 'move' ? 'photo.moveMark' : 'photo.dragMark', { n: i + 1 }) : t(photoLabels[mode])
  const rests = i < 0 && mode === 'add'
  // without a mark too, as the number may fill them up
  const counts = rests && (marks.length > 0 || !p.marking.ofShots)
  const asks = counts && ids.length > 0
  return (
    <Group className="photo-check-status" gap="xs" justify="space-between">
      {/* with large text the button takes a line of its own */}
      <Text role="status" size="sm" flex="1 1 7rem">
        {counts ? <CountText p={p} group={group} unsure={ids.length} /> : plain}
      </Text>
      {/* beside the photo the values say so, on a phone they are below it */}
      {!side && rests && !asks && needsScale(p) && <CheckScale className="photo-check-scale" />}
      {counts && <Miss p={p} group={group} />}
      {asks && (
        <Group gap={4} wrap="nowrap" flex="none">
          <PhotoMarkIcon look="unsure" />
          <Button variant="default" px="sm" onClick={() => p.edit({ do: 'keep', ids })}>
            {ids.length === 1 ? t('photo.isHole') : t('photo.allHoles', { n: ids.length })}
          </Button>
        </Group>
      )}
    </Group>
  )
}

/** What a tap does; with a mark selected, in the same place, what to do with that one. */
function MarkTools({ p, photo, editing }: Pick<CheckPhotoProps, 'p' | 'photo'> & { editing: Editing }): ReactElement {
  const { mode, setMode, selected, beside, setSelected } = editing
  const t = useText()
  const { low } = useGroupLayout()
  const mark = p.marking.marks.find((m) => m.id === selected)
  if (!mark)
    return (
      <ModeSwitch
        value={mode}
        // a second tap ends a tool: a tap then marks a hole again
        onChange={(next) => setMode(next === mode ? 'add' : next)}
        // with the rings of a face the positions count from its centre
        aim={p.scale !== undefined && !p.scale.face}
        onPhoto
        vertical={low}
      />
    )
  const act = (edit?: 'keep' | 'delete') => () => {
    if (edit) p.edit({ do: edit, ids: [mark.id] })
    setSelected(undefined)
  }
  return (
    <Group className="photo-check-mark" gap={4} grow wrap="nowrap">
      {mark.look === 'unsure' && (
        <Button variant="light" onClick={act('keep')}>
          {t('photo.isHole')}
        </Button>
      )}
      {beside && (
        <Button
          variant="default"
          onClick={() => {
            placeAt(p, beside, photo)
            setSelected(undefined)
          }}
        >
          {t('photo.newHole')}
        </Button>
      )}
      {!beside && mark.look !== 'unsure' && (
        <Button
          variant="default"
          onClick={() => {
            p.edit({ do: 'place', at: mark, d: mark.d, on: mark.id })
            setSelected(undefined)
          }}
        >
          {t('photo.markAgain')}
        </Button>
      )}
      <Button variant="default" onClick={act('delete')}>
        {t('photo.deleteMark')}
      </Button>
      {/* four would cut their words on a phone, and a tap elsewhere lets go too */}
      {!(beside && mark.look === 'unsure') && (
        <Button variant="default" onClick={act()}>
          {t('photo.done')}
        </Button>
      )}
    </Group>
  )
}

/** Moves the focus to the photo when the control that had it is gone, as the sheet the photo came from, so the keyboard goes on from there. */
function useKeptFocus(area: RefObject<HTMLDivElement | null>): (e: { target: Element }) => void {
  const last = useRef<Element>(undefined)
  useEffect(() => {
    // nor from the question for several photos, which opened by itself
    if (document.activeElement?.closest('main') || batchNow()?.isAsked === false) return
    area.current?.querySelector<SVGElement>('svg[role="group"]')?.focus({ preventScroll: true })
  }, [area])
  useEffect(() => {
    if (!last.current || last.current.isConnected || document.activeElement !== document.body) return
    const photo = area.current?.querySelector<SVGElement>('svg[role="group"]')
    ;(photo ?? area.current)?.focus({ preventScroll: true })
  })
  return (e) => {
    last.current = e.target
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
  const inOrder = useOfferOrder(p, into)
  const alike = p.scale?.alternatives && inOrder(p.scale.alternatives)
  const faceIds = alike?.map((f) => f.id).join(' ')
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
}

/** What the user has to know or to do before the shots are right, the most urgent first. */
function Asks(props: CheckPhotoProps & { editing: Editing; onRetake: () => void }): ReactElement {
  const { p, group, onPickFace } = props
  return (
    <>
      {foundNone(p) && <NoHoles {...props} />}
      <OtherFace p={p} group={group} onPick={onPickFace} />
      <LeftOut p={p} />
      <SeveralBulls scale={p.scale} />
      <Notes p={p} />
      <QualityHints p={p} onRetake={props.onRetake} />
    </>
  )
}

/** The photo with its tools, or its scale to set by hand. */
function Photo(props: CheckPhotoProps & { editing: Editing; onRetake: () => void }): ReactElement {
  const { p, photo, session, group, editing, onRetake } = props
  if (p.byHand)
    return (
      <Stack className="photo-check-hand" gap="sm">
        <QualityHints p={p} onRetake={onRetake} />
        <ScaleByHand p={p} photo={photo} session={session} group={group} />
        <Status p={p} />
      </Stack>
    )
  return (
    <>
      <MarkTools p={p} photo={photo} editing={editing} />
      <div className="photo-check-view">
        <MarkedPhoto p={p} photo={photo} group={group} editing={editing} onChange={onRetake} />
      </div>
    </>
  )
}

/** What the photo goes by and what the user is asked, under it or beside it. */
function Beside(props: CheckPhotoProps & { editing: Editing; waits: boolean; onRetake: () => void }): ReactElement {
  const { p, group, waits, offered, setOffered } = props
  const t = useText()
  return (
    <Stack className="photo-check-side" gap="xs" data-waits={waits || undefined}>
      {!p.byHand && (
        <>
          <FasterSearch {...props} />
          <Asks {...props} />
          {!waits && <ScaleAndHoles {...props} />}
          <FaceNote p={p} group={group} />
        </>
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

export function CheckPhoto(props: CheckPhotoProps): ReactElement {
  const { p, photo, face } = props
  const t = useText()
  const editing = useMarkEditing(p)
  const area = useRef<HTMLDivElement>(null)
  const onFocus = useKeptFocus(area)
  const { ask, question } = useChange(p.corrected && props.saved !== undefined, props.onOpen, () =>
    editing.setMode('add'),
  )
  const [changing, setChanging] = useState(false)
  const slow = useSlow(p.busy !== undefined)
  // the first search is still on its way: what depends on it comes once, in its place; a search that takes long can be helped with a scale by hand
  const isFirst = !p.scale && p.busy !== undefined
  const waits = isFirst && !slow
  useTold(props)
  // the page may be scrolled, or the screen too small for all above the photo
  useEffect(() => {
    area.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  const parts = { ...props, editing, onRetake: () => setChanging(true) }
  return (
    <div className="photo-check-group" role="group" aria-label={t(p.byHand ? 'scale.title' : 'photo.check')}>
      <div className="photo-check" role="presentation" onFocus={onFocus}>
        {p.busy !== 'opening' && <PhotoDrop onPhotos={([file]) => file && ask(file)} />}
        {/* a key: another photo starts with its own view and points */}
        <Fragment key={photo.src}>
          {!p.byHand && (
            <Stack key={isFirst ? 'waits' : 'says'} className="photo-check-says" gap={4} justify="center">
              <Status p={p} brief />
              {!p.busy && <StatusLine {...{ p, editing }} group={props.group} />}
            </Stack>
          )}
          <div
            className="photo-check-area"
            ref={area}
            tabIndex={-1}
            role="presentation"
            onKeyDown={p.byHand ? undefined : onKeys(modeKeys(editing.setMode, () => editing.setMode('move')))}
          >
            <Photo {...parts} />
          </div>
          <Beside {...parts} waits={waits} />
        </Fragment>
        <SaveShots
          {...props}
          hasOld={props.hasOld ?? false}
          needs={!p.byHand && <SetAim p={p} onSetAim={() => editing.setMode('aim')} />}
        />
        <ChangePhoto face={face} opened={changing} onClose={() => setChanging(false)} onPhoto={ask} />
        {question}
      </div>
    </div>
  )
}
