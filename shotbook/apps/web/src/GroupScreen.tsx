/** The one screen of a group: its target with the result, and in the same place a photo whose holes are to check. A group from a photo is on it before it is in a file. */
import { Alert, Button, CloseButton, Group as Row, Stack, Text } from '@mantine/core'
import { withPhotoShots } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import {
  dropNext,
  type Room,
  shown,
  tapOf,
  UndoButtons,
  unbroken,
  useSecondTap,
  useTargetZoom,
  useText,
  useUndoKeys,
  ValueButton,
} from '@rangefoundry/range-ui'
import {
  findSession,
  type Given,
  type Group,
  givenIn,
  inGroup,
  newId,
  newSession,
  type Session,
  type Setup,
  type SetupChange,
  type SetupKey,
  type Shot,
  shotFaceId,
  today,
  withField,
  withGroupSetup,
  withLotOf,
  withMisses,
  withOthers,
  withPhotoFace,
  withSetupAt,
} from '@rangefoundry/session-model'
import { smallSampleShots, withPhotoHole } from '@rangefoundry/session-stats'
import { addEnglish, enHeat, enHoles, type Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { type MouseEvent, type ReactElement, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AssumedLine } from './AssumedLine.tsx'
import { useAlikeFaces } from './alike-faces.ts'
import { BatchNav } from './BatchNav.tsx'
import { BatchSetup } from './BatchSetup.tsx'
import { type LeftAt, leftAt, notePhoto, openBeside, placeIn, useNextPhoto } from './batch.ts'
import { useBook } from './book.tsx'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { DetailsSheet } from './DetailsRow.tsx'
import { usePicked } from './EntryList.tsx'
import { AfterExample, ExampleTop } from './ExampleParts.tsx'
import { FewerAnswers, useFewer } from './FewerShots.tsx'
import { useAgain, useFaceChange } from './face-change.tsx'
import { focusSetup, focusTitle } from './focus-title.ts'
import { GroupHead, HolesLine } from './GroupHead.tsx'
import { GroupNav } from './GroupNav.tsx'
import { GroupSetup } from './GroupSetup.tsx'
import { AllValues, PinnedStats } from './GroupValues.tsx'
import { noFace, useGroupResult } from './group-result.ts'
import { PhotoEntry } from './LazyPhotoEntry.tsx'
import { ResultPicture } from './LazyResultPicture.tsx'
import { useGroupLayout } from './layout.ts'
import { FirstPhoto, NextSteps } from './MorePhotos.tsx'
import { useOverlays } from './overlays.ts'
import { PhotoDrop } from './PhotoDrop.tsx'
import { dated, useStartPhoto } from './PhotoWays.tsx'
import type { SavedShots } from './photo/AddShots.tsx'
import type { MarksNow } from './photo/CheckPhoto.tsx'
import type { SheetHead } from './photo/SheetKind.tsx'
import type { SavedSheet } from './photo/use-sheet.ts'
import { type Seen, usePhotoSuggestions, withConfirmed, withPhotoGaps } from './photo-suggestions.ts'
import { addPhotos, type PhotoOfGroup, useGroupPhoto } from './photos.ts'
import { usePrint } from './print.tsx'
import { PlaceAndWeather } from './SessionDetails.tsx'
import { SessionNote } from './SessionNote.tsx'
import { SessionPicker } from './SessionPicker.tsx'
import { DistancePicker, FacePicker, SetupBar, useOffered } from './SetupBar.tsx'
import { missed, ShotList } from './ShotList.tsx'
import { movedTo, sheetGoal, updateUnsaved, withOfNumber, withSheet, withUnsaved } from './save-unsaved.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { ShareSheet } from './share/ShareSheet.tsx'
import { useMoveText } from './sight.ts'
import { useNoSingleText, useStages } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import { TargetLine } from './TargetLine.tsx'
import { faceOf, LookChips, TargetPanel, toolKeys, useOnPhoto } from './TargetPanel.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { wrapping } from './ui.tsx'
import { type Change, useUndo } from './undo.tsx'
import {
  batchNow,
  groupOf,
  type Start,
  sessionFor,
  setBatch,
  setUnsaved,
  type Unsaved,
  unsavedNow,
  useBatch,
} from './unsaved.ts'
import { Velocities } from './Velocities.tsx'

addEnglish(enHoles)
addEnglish(enHeat)

/** The photo of the group; its removal is a step of Undo. */
function useKeptPhoto(
  session: Session,
  group: Group,
  changedOutside: ReturnType<typeof useUndo>['changedOutside'],
): PhotoOfGroup {
  const t = useText()
  const { remove, ...kept } = useGroupPhoto(session.id, group)
  return {
    ...kept,
    remove: () => {
      changedOutside({ text: t('target.photoRemoved'), action: t('undo.delete'), focus: focusTitle }, remove())
    },
  }
}

/** What to suggest for the group: with a photo open only what that shows. */
function useSuggested(session: Session, group: Group, isOpen: boolean) {
  const [seen, onSeen] = useState<Seen>()
  const ofPhoto = usePhotoSuggestions(group, session, seen)
  const suggestions = useSuggestions()
  // the discipline of the session says nothing of the target on a photo
  const asksFace = !isOpen || (seen !== undefined && group.disciplineId !== undefined)
  return { ...(isOpen ? ofPhoto : suggestions(session, group)), asksFace, onSeen }
}

/** The result of the group; marks without a sure scale are counted, not measured. */
function useResult(session: Session, group: Group, suggested: Setup, marks: MarksNow | undefined) {
  const { stats, open, ...result } = useGroupResult()(session, group, suggested)
  const t = useText()
  const hasNoSingle = useNoSingleText()(session, group) !== undefined
  return {
    ...result,
    noAngles: hasNoSingle ? t('stat.noSingle') : undefined,
    stats:
      marks?.shots.length === 0 ? { ...stats, shotCount: marks.n, smallSample: marks.n < smallSampleShots } : stats,
    open: [...(marks?.checkScale ? (['stat.scaleOpen'] as const) : []), ...open],
  }
}

/** The index of the shot that is picked out. A change to the shot replaces it: then the one at its place, as long as there are as many. */
function useSelected(shots: readonly Shot[]) {
  const [picked, setPicked] = useState<{ shot: Shot | undefined; index: number; of: number }>()
  const at = picked?.shot ? shots.indexOf(picked.shot) : -1
  const index = at < 0 && picked?.of === shots.length ? picked.index : at
  const select = (i: number | undefined) =>
    setPicked(i === undefined ? undefined : { shot: shots[i], index: i, of: shots.length })
  return [index < 0 ? undefined : index, select] as const
}

/** Confirms the suggested value `key`; the button goes with it, so the focus moves to what is set now. */
function ConfirmValue(props: { of: SetupKey; onConfirm: () => void; children: string }): ReactElement {
  const { of, onConfirm, children } = props
  return (
    <Button
      variant="default"
      onClick={(e) => {
        // a tap leaves the page where it is, a key needs its focus in view
        const preventScroll = !e.currentTarget.matches(':focus-visible')
        flushSync(onConfirm)
        focusSetup(of, { preventScroll })
      }}
    >
      {children}
    </Button>
  )
}

/** Stands in place of the score while the face or the distance is missing: a tap confirms the suggested one, or opens the list. */
function ScoreMissing(props: {
  session: Session
  group: Group
  suggested: Setup
  /** The face is there. */
  hasFace: boolean
  top: MarksNow['faces']
  set: (values: SetupChange) => void
}): ReactElement {
  const { session, group, suggested, hasFace, top, set } = props
  const t = useText()
  const { display } = useSettings()
  const { faceId, distance } = suggested
  if (hasFace && distance !== undefined)
    return (
      <ConfirmValue of="distance" onConfirm={() => set({ distance })}>
        {t('score.confirmDistance', { distance: shown('range', display, distance) })}
      </ConfirmValue>
    )
  if (hasFace)
    return (
      <DistancePicker
        place={{ session, group }}
        value={group.distance}
        suggestion={undefined}
        action={t('score.setDistance')}
        onChange={(m) => set({ distance: m === undefined ? undefined : si(m) })}
      />
    )
  if (faceId !== undefined)
    return (
      <ConfirmValue of="faceId" onConfirm={() => set({ faceId })}>
        {t('score.confirmFace')}
      </ConfirmValue>
    )
  return (
    <FacePicker
      place={{ session, group }}
      value={undefined}
      action={t('score.chooseFace')}
      top={top}
      onChange={(id) => set({ faceId: id })}
    />
  )
}

/** The open photo, and what becomes of the group once its marks are saved. */
function usePhotoOpen(own: Unsaved | undefined, session: Session, group: Group) {
  const t = useText()
  const shared = useSearch({ from: '/sessions/$sessionId/groups/$groupId', select: (s) => s.photo === 'shared' })
  const [start, setStart] = useState<Start | undefined>(() => own?.start ?? (shared ? 'shared' : undefined))
  const [marks, onMarks] = useState<MarksNow>()
  /** What the menu opens for the photo. */
  const [asked, onAsked] = useState<'photo' | 'scale'>()
  /** What the photo shows where that may be several groups. */
  const [sheet, onHead] = useState<SheetHead>()
  const { file, update } = useBook()
  const navigate = useNavigate()
  const isOpen = start !== undefined
  return {
    start,
    setStart,
    marks,
    onMarks,
    asked,
    onAsked,
    sheet,
    onHead,
    isOpen,
    /** The group as Save would make it. */
    shown: marks ? withPhotoShots(group, marks) : group,
    /** Puts the unsaved group, changed by `after`, into the file; not the example, which only changes. */
    saveOwn: (after: (g: Group) => Group): Group | undefined => {
      const now = unsavedNow()
      const mine = now && groupOf(now)
      if (!mine) return undefined
      const next = after(mine)
      if (now.isExample) {
        setUnsaved({ ...now, session: inGroup(now.session, mine.id, () => next) })
        return undefined
      }
      // drawn at once: without the one or the other there is no such group
      flushSync(() => update((f) => withUnsaved(f, now, next)))
      setUnsaved(undefined)
      return next
    },
    close: () => {
      focusTitle()
      if (!own) return setStart(undefined)
      const origin = findSession(file, own.from ?? '')
      void navigate({
        ...(origin ? { to: '/sessions/$sessionId', params: { sessionId: origin.id } } : { to: '/sessions' }),
        replace: true,
        ignoreBlocker: true,
      })
    },
    /** `own` in the session `to`, and what goes there or back. */
    moveTo: (from: Unsaved, to: Session) => {
      const moved = movedTo(from, to, (n) => t('group.defaultName', { n }), findSession(file, session.id))
      const flip = () => {
        const next = unsavedNow()?.session.id === to.id ? from : moved
        setUnsaved(next)
        void navigate({
          to: '/sessions/$sessionId/groups/$groupId',
          params: { sessionId: next.session.id, groupId: group.id },
          replace: true,
          ignoreBlocker: true,
          resetScroll: false,
        })
      }
      return { to: moved.session, flip }
    },
    session,
  }
}

/** On a phone all but the target and its tools is hidden from the button that starts the change until the change `ends`; then the page stands where it stood. */
function useAlone(ends: boolean) {
  const [from, setFrom] = useState<{ y: number; width: number }>()
  if (from && ends) setFrom(undefined)
  const { side, low } = useGroupLayout()
  const isPhone = !side || low
  const isAlone = isPhone && from !== undefined
  return {
    isAlone,
    /** Runs `start`, and hides the rest of the page with it. */
    begin: (start: () => void) => {
      const now = { y: window.scrollY, width: window.innerWidth }
      flushSync(() => {
        setFrom(now)
        start()
      })
      if (isPhone) window.scrollTo(0, 0)
    },
    goBack: (button: HTMLElement | null) => {
      if (!isAlone) return
      if (from.width === window.innerWidth) window.scrollTo(0, from.y)
      // a turned phone has the button elsewhere
      else button?.scrollIntoView({ block: 'nearest' })
    },
  }
}

/** Whether the holes are being changed: a group that has nothing starts so, and `isBare` until it has something to come back to. */
function useEditing({ shots, misses = 0 }: Group, hasPhoto: boolean, isOpen: boolean) {
  const [isEditing, setEditing] = useState(false)
  /** What there was as it was last only looked at: once Undo brings that back, it is looked at again. */
  const [seen, setSeen] = useState<{ shots: typeof shots; misses: number; hasPhoto: boolean }>()
  const isBare = shots.length === 0 && misses === 0 && !hasPhoto
  const isSeen = seen?.shots === shots && seen.misses === misses && seen.hasPhoto === hasPhoto
  if (isBare && !isEditing) setEditing(true)
  else if (!isBare && isEditing && isSeen) setEditing(false)
  else if (!isBare && !isEditing && !isSeen) setSeen({ shots, misses, hasPhoto })
  // a group that opens ready for its first hole, or has none left, keeps the whole page
  const { isAlone, begin, goBack } = useAlone([isBare, isOpen, !isEditing].some(Boolean))
  return {
    isEditing,
    isBare,
    isAlone,
    /** With the focus on what comes next: the button that was pressed is gone. */
    start: (e: MouseEvent) => {
      dropNext(tapOf(e))
      begin(() => {
        setSeen(undefined)
        setEditing(true)
      })
    },
    end: (e?: MouseEvent) => {
      dropNext(e && tapOf(e))
      flushSync(() => setEditing(false))
      const button = document.getElementById('change-holes')
      goBack(button)
      button?.focus({ preventScroll: true })
    },
    /** A photo has given the holes. */
    stop: () => setEditing(false),
  }
}

/** Offers the others of the session what the group on the screen was just given, once. */
function useOthers(session: Session, group: Group, change: Change<Session>, isOn: boolean) {
  const [given, setGiven] = useState<Given>()
  const t = useText()
  const textOf = useSetupText()
  const noSingle = useNoSingleText()
  const several = (g: Group) => noSingle(session, g) !== undefined
  const n = given && isOn ? withOthers(session, given, several).n : 0
  const close = () => {
    focusSetup('cartridgeId', { preventScroll: true })
    setGiven(undefined)
  }
  return {
    /** Looks at what `edit` gives the group. */
    note: (edit: (s: Session) => Session) => {
      const next = givenIn(session, edit(session), group.id)
      if (next) setGiven(next)
    },
    offer: (
      <div role="status" className="others-offer">
        {given && n > 0 && (
          <Row gap={4} wrap="nowrap">
            <Button
              {...wrapping}
              flex={1}
              variant="default"
              onClick={() => {
                close()
                change((s) => withOthers(s, given, several).session, {
                  done: { text: t('session.sharedChanged'), action: t('undo'), focus: focusTitle },
                })
              }}
            >
              {t('setup.others', { n, value: unbroken(textOf(withLotOf(group, given.values))) })}
            </Button>
            <CloseButton aria-label={t('close')} onClick={close} />
          </Row>
        )}
      </div>
    ),
  }
}

interface ScreenProps {
  session: Session
  group: Group
  /** The group is in no file yet. */
  own: Unsaved | undefined
}

/** All that the parts of the screen share. */
function useScreen({ session: stored, group: storedGroup, own }: ScreenProps) {
  const { again, setAgain, session, group } = useAgain(stored, storedGroup)
  const open = usePhotoOpen(own, session, group)
  const undo = useUndo(stored, group.id, {
    marks: open.marks?.steps,
    update: own && updateUnsaved,
    keepsDistance: placeIn(batchNow(), own, group.id) !== undefined,
  })
  const { change } = undo
  const edit: Change<Group> = (next, kind) => change((s) => inGroup(s, group.id, next), kind)
  const kept = useKeptPhoto(session, group, undo.changedOutside)
  const editing = useEditing(group, kept.photo !== undefined, open.isOpen)
  const [onPhoto, setOnPhoto] = useOnPhoto()
  const zoom = useTargetZoom(group.shots, faceOf(shotFaceId(group), useTargetFaces()))
  const suggest = useSuggested(session, group, open.isOpen)
  const next = useNextPhoto()
  const { changeSetup: setUp, question } = useFaceChange({
    session,
    group,
    change,
    say: (text) => undo.say({ text }),
    isOpen: open.isOpen,
    again,
    setAgain,
    photo: kept.photo,
    onPhoto: (file) => {
      undo.say(undefined)
      undo.movedOn()
      open.setStart(file)
      focusTitle()
    },
  })
  const others = useOthers(session, group, change, !open.isOpen && !own)
  const changeSetup: Change<Session> = (then, kind) => {
    others.note(then)
    setUp(then, kind)
  }
  const [isSetupOpen, setSetupOpen] = useState(false)
  useUndoKeys(undo, true)
  const move = (from: Unsaved, picked: Session) => {
    const { to, flip } = open.moveTo(from, picked)
    undo.moved(to, flip)
    flip()
  }
  const result = useResult(session, open.shown, suggest.suggested, open.marks)
  return {
    session,
    group,
    own,
    open,
    again,
    endAgain: () => setAgain(undefined),
    question,
    undo,
    change,
    changeSetup,
    edit,
    editSetup: ((then, kind) => changeSetup((s) => inGroup(s, group.id, then), kind)) satisfies Change<Group>,
    kept,
    move,
    next,
    editing,
    others,
    suggest,
    /** The sheet with the setup, which an open photo has a button for. */
    setup: { isOpen: isSetupOpen, open: () => setSetupOpen(true), close: () => setSetupOpen(false) },
    set: (values: SetupChange) => changeSetup((s) => withSetupAt(s, group.id, values)),
    look: { zoom, onPhoto, setOnPhoto },
    result,
    overlays: useOverlays(result.scores !== undefined),
  }
}
type ScreenState = ReturnType<typeof useScreen>

/** What follows once the shots are saved. */
interface Then {
  /** The photo, for the user to share. */
  offer?: Offer | undefined
  /** The photo just saved, where another of several follows. */
  saved?: LeftAt | undefined
}

/** Takes the marks over as the shots of the group. */
function useConfirm(s: ScreenState, setThen: (then: Then) => void) {
  const { session, group, own, open, again, undo, change, kept, editing, look, suggest } = s
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  const hasStages = useStages()(session, group) !== undefined
  const scoring = useScoring()
  return ({ confirmed = {}, bullet, hole, ...added }: SavedShots, toShare?: Offer, ends = false) => {
    const after = (g: Group) =>
      withPhotoGaps(
        { file, session, disciplines, hasStages },
        withPhotoHole(withConfirmed(withPhotoShots(g, added), confirmed), hole, scoring),
        suggest.suggested,
      )
    const n = added.shots.length + Math.max(0, added.misses ?? 0)
    if (own) {
      const saved = open.saveOwn((g) => {
        const next = after(g)
        // before the session changes, which waits for the photo then
        if (!own.isExample) kept.keep(next, added, bullet)
        return next
      })
      if (saved) notePhoto(own.at, { saved: { sessionId: session.id, groupId: saved.id } })
      if (ends) setBatch(undefined)
      if (!own.isExample) undo.say({ text: t('entry.photoAdded', { n }) })
    } else
      change((stored) => inGroup(again?.edit(stored) ?? stored, group.id, after), {
        done: {
          text: t(group.shots.length > 0 ? 'entry.photoReplaced' : 'entry.photoAdded', { n }),
          action: t('undo.photo'),
          focus: focusTitle,
        },
        flip: kept.keep(after(group), added, bullet),
      })
    s.endAgain()
    open.setStart(undefined)
    editing.stop()
    look.zoom.toShots(added.shots)
    // one opened again stays, unless the user wants another
    const goesOn = !ends && (own || batchNow()?.next !== undefined)
    setThen({ offer: toShare, saved: goesOn ? leftAt(session, group, own) : undefined })
    focusTitle()
    window.scrollTo(0, 0)
  }
}

/** Saves the groups of a sheet, all in one step of Undo, and goes to their session, or to the next of several photos. */
function useConfirmSheet({ group, own, undo, suggest, next }: ScreenState) {
  const t = useText()
  const { update, fileNow } = useBook()
  const disciplines = useDisciplines()
  const navigate = useNavigate()
  const scoring = useScoring()
  return ({ of, groups, faceId, confirmed, hole }: SavedSheet) => {
    const now = unsavedNow()
    if (!own || now?.groupId !== group.id || groups.length === 0) return
    const { firstNumber } = sheetGoal(now.session, group.id, of)
    const file = fileNow()
    const made = groups.map(({ index, shots, aim, ...ofNumber }, i): Group => {
      const name = t('group.defaultName', { n: firstNumber + index })
      const taken = withPhotoShots(group, { shots, faceId, ...(aim && { aim }) })
      const shot = withPhotoHole(confirmed ? withConfirmed(taken, confirmed) : taken, hole, scoring)
      const said = withOfNumber({ ...shot, id: i === 0 ? group.id : newId(), name }, of, ofNumber)
      return withPhotoGaps({ file, session: now.session, disciplines }, said, suggest.suggested)
    })
    const { session: to } = withSheet(file, now, { of, groups: made })
    if (!to) return
    const pictures = made.flatMap((g, i) => {
      const picture = groups[i]?.picture
      return picture ? [{ group: g, picture }] : []
    })
    const n = groups.reduce((all, g) => all + g.shots.length, 0)
    const flip = addPhotos(to.id, pictures)
    undo.say(undefined)
    flushSync(() =>
      update((f) => withSheet(f, { ...now, session: to }, { of, groups: made }).file, {
        text: t('entry.photoAdded', { n }),
        action: t('undo.photo'),
        focus: focusTitle,
        flip,
      }),
    )
    notePhoto(own.at, { saved: { sessionId: to.id, groupId: group.id } })
    const left = leftAt(to, group, own)
    const batch = batchNow()
    if (left && batch && openBeside(batch, left.at).length > 0) return next(left, true)
    void navigate({ to: '/sessions/$sessionId', params: { sessionId: to.id }, replace: true, ignoreBlocker: true })
  }
}

const done = (text: string, action: string) => ({ done: { text, action, focus: focusTitle } })

/** The photo in the place of the target, until its marks are saved or it is left. */
function OpenPhoto({ s, setThen }: { s: ScreenState; setThen: (then: Then) => void }) {
  const { session, group, own, open, again, undo, edit, editSetup, kept, set, suggest, next } = s
  const t = useText()
  const { file } = useBook()
  const onConfirm = useConfirm(s, setThen)
  const onSheet = useConfirmSheet(s)
  const startOwn = useStartPhoto()
  // "Done" comes to where "Show the values" was
  useSecondTap(own?.isExample === true)
  /** Another photo takes its group to a session of its own day, unless the user came from one or chose one. No step of Undo: the user did not ask for it. */
  const onOther = async (start: File, isTaken?: boolean) => {
    // in a list, a photo there already is of the day it says
    if (own?.isExample) return startOwn(isTaken ? start : [start])
    const [photo] = isTaken ? [{ start, day: today() }] : await dated([start])
    const now = unsavedNow()
    if (now?.groupId !== group.id || !photo) return
    const { day } = photo
    notePhoto(now.at, { taken: undefined, ...photo })
    const changed = { ...now, taken: undefined, ...photo }
    const stays = now.from !== undefined || now.day === day || now.session.date !== now.day
    if (stays) setUnsaved(changed)
    else open.moveTo(changed, sessionFor(file, day) ?? newSession(newId(), day)).flip()
  }
  const onSkip = () => {
    const left = leftAt(session, group, own)
    if (!left) return
    // one left for another that the user wants is still to check
    if (batchNow()?.next === undefined) notePhoto(left.at, { isSkipped: true })
    next(left, true)
  }
  return open.start === undefined ? null : (
    <PhotoEntry
      session={session}
      group={group}
      start={open.start}
      again={again?.photo}
      unsaved={own}
      suggested={suggest.suggested}
      hasOld={kept.photo !== undefined}
      onMarks={open.onMarks}
      onStep={undo.movedOn}
      onSetup={s.setup.open}
      asked={open.asked}
      onAsked={open.onAsked}
      onSeen={suggest.onSeen}
      onCartridge={(id) => set({ cartridgeId: id })}
      onOtherCartridge={({ id, name }) =>
        editSetup(
          (g) => withGroupSetup(g, { cartridgeId: id }),
          done(t('photo.cartridgeIsNow', { cartridge: name }), t('undo.cartridge')),
        )
      }
      onSameFace={(faceId) => set({ faceId })}
      onDistance={(m) => set({ distance: m === undefined ? undefined : si(m) })}
      // the photo has asked, where the group has shots
      onFace={(face) =>
        (again ? editSetup : edit)(
          (g) => withGroupSetup(g, { faceId: face.id }),
          done(t('photo.faceIsNow', { face: face.name }), t('undo.face')),
        )
      }
      onConfirm={onConfirm}
      onChange={s.changeSetup}
      onHead={open.onHead}
      onSheet={onSheet}
      onOther={(...photo) => void onOther(...photo)}
      onSkip={onSkip}
      onClose={() => {
        undo.cameBack()
        s.endAgain()
        open.close()
      }}
    />
  )
}

/** What a photo takes the place of, if the group has anything. */
function Replaces({ group, hasPhoto }: { group: Group; hasPhoto: boolean }): ReactElement | null {
  const t = useText()
  const { name, shots } = group
  if (shots.length === 0 && !hasPhoto) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      <Text size="sm" fw={700}>
        {shots.length > 0
          ? t('photo.replaces', { n: shots.length, group: name })
          : t('photo.replacesPhoto', { group: name })}
      </Text>
      <Text size="sm">{t('photo.stays')}</Text>
    </Alert>
  )
}

/** The pinned values, with what the score lacks. */
function Pinned({ s }: { s: ScreenState }): ReactElement {
  const { session, group, open, set, result } = s
  const { suggested } = s.suggest
  const { stats, score, tally, bars, countsTenths: tenths, assumed } = result
  return (
    <PinnedStats
      {...{ stats, score, countsTenths: tenths }}
      // the bars under the target say it, which are there with a hole
      tally={bars && group.shots.length > 0 ? undefined : tally}
      scoreMissing={
        <ScoreMissing {...{ session, group, suggested, set }} hasFace={score !== noFace} top={open.marks?.faces} />
      }
      assumed={
        assumed && (
          <AssumedLine
            {...{ assumed, session, group }}
            onSet={(values) => {
              set(values)
              // the button that opened it may be gone
              focusTitle()
            }}
          />
        )
      }
    />
  )
}

/** The question goes with its answer: what comes to its place would take the second tap. */
const answer = (then: () => void) => (e: MouseEvent) => {
  dropNext(tapOf(e))
  focusTitle()
  then()
}

/** Asks whether a shot is missing, where the other targets of the session have more: only on its day, as the answer is not stored and later nobody knows. */
function Fewer({ s }: { s: ScreenState }): ReactElement | null {
  const { session, group, own, editing, edit, result } = s
  const t = useText()
  const isAsked = !own && !editing.isEditing && session.date === today()
  const fewer = useFewer(session, { group: isAsked ? group : undefined, hole: result.hole })
  if (!fewer) return null
  return (
    <Row className="fewer-shots on-screen" gap="0 0.75rem" justify="space-between">
      <Text role="status" size="sm" fw={700} flex="1 1 7rem">
        {fewer.says}
      </Text>
      <FewerAnswers
        fewer={fewer}
        onMark={editing.start}
        onMiss={answer(() => edit((g) => withMisses(g, 1), missed((group.misses ?? 0) + 1, t)))}
        onRight={answer(fewer.onRight)}
      />
    </Row>
  )
}

/** The pinned values, and above them that the browser has not kept the photo. */
function Values({ s }: { s: ScreenState }): ReactElement {
  const t = useText()
  return (
    <>
      {s.kept.notKept && (
        <Alert color="orange" variant="outline" p="xs" role="status">
          {t('entry.photoNotKept')}
        </Alert>
      )}
      <Pinned s={s} />
      <Fewer s={s} />
    </>
  )
}

/** While a photo is open: the session an unsaved group goes into, and the setup in a sheet, which the line under the photo opens. */
function PhotoSetup({ s, offered }: { s: ScreenState; offered: ReturnType<typeof useOffered> }): ReactElement {
  const { session, group, own, open, changeSetup, move, setup, suggest } = s
  const { suggested, from, asksFace } = suggest
  const t = useText()
  // the photo says it only where one alone is shot on its face: then what was shot last, where that fits
  const before = useSuggestions()(session, withPhotoFace(group, suggested.faceId))
  const { disciplineId } = before.suggested
  const isFirst = own !== undefined && session.groups.length === 1
  const isShotLast = isFirst && suggested.disciplineId === undefined && disciplineId !== undefined
  const shows = isShotLast
    ? {
        suggested: { ...suggested, disciplineId },
        from: { ...from, disciplineId: before.from.disciplineId ?? 'earlier' },
      }
    : { suggested, from }
  return (
    <>
      {own && (
        <Stack gap={4}>
          <SessionPicker own={own} onPick={(picked) => move(own, picked)} />
          {own.at !== undefined && (
            <BatchSetup session={session} {...(suggested.disciplineId === undefined ? before : suggest)} />
          )}
        </Stack>
      )}
      <DetailsSheet title={t('setup.statistics')} opened={setup.isOpen} onClose={setup.close}>
        <SetupBar
          {...{ session, group, asksFace, offered, isShotLast }}
          {...shows}
          change={changeSetup}
          cartridges={open.marks?.cartridges}
          faces={open.marks?.faces}
        />
      </DetailsSheet>
    </>
  )
}

/** What the group was shot with; under an open photo only what the photo does not ask itself. */
function GroupTop({ s }: { s: ScreenState }): ReactElement {
  const { session, group, own, open, changeSetup, kept, suggest } = s
  const { suggested, from, asksFace } = suggest
  const offered = useOffered()
  const alike = useAlikeFaces(group)
  // as before the photo was saved
  const faces = kept.photo ? alike : undefined
  if (own?.isExample)
    return (
      <div className="group-top">
        <ExampleTop group={group} />
      </div>
    )
  // a test goes into a session of its own
  if (open.sheet && open.sheet.of !== 'several') return <div className="group-top" />
  return (
    <div className="group-top">
      {open.isOpen ? (
        <>
          {!own && <Replaces group={group} hasPhoto={Boolean(kept.photo)} />}
          <PhotoSetup s={s} offered={offered} />
        </>
      ) : (
        <Stack gap={4}>
          <GroupSetup {...{ session, group, suggested, from, asksFace, offered, faces, change: changeSetup }} />
          {s.others.offer}
        </Stack>
      )}
    </div>
  )
}

/** Starts to change the holes; the focus comes back to it. */
function ChangeHoles({ onClick }: { onClick: (e: MouseEvent) => void }): ReactElement {
  const t = useText()
  return (
    <Button id="change-holes" variant="default" flex="none" onClick={onClick}>
      {t('holes.change')}
    </Button>
  )
}

/** The shot that is picked out or the ring that is lit, one at a time, and the line under the target that says it. */
function useTargetLine({ group, editing, result }: ScreenState, change: ReactNode) {
  const { bars, scores, countsTenths: tenths } = result
  const [selected, select] = useSelected(group.shots)
  const [litName, setLit] = useState<string>()
  const [room, onRoom] = useState<Room | 'sheet'>()
  const lit = bars?.find((ring) => ring.name === litName && ring.holes > 0)
  const onSelectShot = (index: number | undefined) => {
    if (index !== undefined) setLit(undefined)
    select(index)
  }
  const onLight = (name: string | undefined) => {
    select(undefined)
    setLit(name)
  }
  const line = !editing.isEditing && group.shots.length > 0 && (
    <TargetLine {...{ group, scores, bars, lit, onLight, room, selected, onSelectShot }} countsTenths={tenths} />
  )
  const { side } = useGroupLayout()
  const beside = side && (
    <>
      {change && <div className="change-above">{change}</div>}
      {line}
    </>
  )
  return { selected, onSelectShot, lit, onRoom, under: !side && line, beside }
}

/** The target with the ways to look at it and to change its holes; the list of the shots goes with it. */
function useTargetParts(s: ScreenState, notice: ReactElement, onNext: ReturnType<typeof useStartPhoto> | undefined) {
  const { session, group, own, open, undo, edit, kept, editing, look, overlays, result } = s
  const { isEditing, isBare, isAlone } = editing
  const { side } = useGroupLayout()
  const picking = usePicked(group.shots)
  const change = isEditing ? undefined : <ChangeHoles onClick={editing.start} />
  const { selected, onSelectShot, lit, onRoom, under, beside } = useTargetLine(s, change)
  const { stats, scores } = result
  const ofShots = { group, edit, photo: kept.photo, scores, countsTenths: result.countsTenths, selected, onSelectShot }
  return {
    target: (
      <div className="group-left">
        {isAlone && <HolesLine {...{ session, group, result }} />}
        <TargetPanel
          {...ofShots}
          {...{ look, isEditing, stats, overlays, lit }}
          hole={result.hole}
          onRoom={onRoom}
          onOpenShot={picking.pick}
          onEndEditing={() => editing.end()}
        />
        {under}
        <LookChips
          {...{ group, stats, overlays, look, isEditing }}
          scored={scores !== undefined}
          hasPhoto={kept.photo !== undefined}
          // beside the target it stands over the line
          change={!side && change}
        />
        <div className="saved-line">
          {notice}
          {side && <EndBeside s={s} />}
        </div>
        {own?.isExample && side && !isEditing && <AfterExample onDone={open.close} />}
        {isBare && !own?.isExample && (
          <FirstPhoto
            onNew={(start) => {
              undo.say(undefined)
              undo.movedOn()
              open.setStart(start)
            }}
          />
        )}
        {onNext && <PhotoDrop many onPhotos={onNext} />}
      </div>
    ),
    /** Beside the target where there is room. */
    line: beside,
    list: <ShotList {...ofShots} session={session} picking={picking} />,
  }
}

/** The photos chosen with that of the group, until all of them are saved; `n` of them are still to check besides this one. */
function useBatchNav({ session, group, own, open, next }: ScreenState): {
  photos: ReactElement | undefined
  n: number
} {
  const batch = useBatch()
  const at = placeIn(batch, own, group.id)
  if (!batch || at === undefined || batch.photos.every((p) => p.saved)) return { photos: undefined, n: 0 }
  const n = openBeside(batch, at).length
  const onGo = (to: number) => {
    setBatch({ ...batch, next: to })
    const left = leftAt(session, group, own)
    // an open photo may ask first
    if (left && !open.isOpen) next(left, true)
  }
  return { photos: <BatchNav {...{ batch, at, onGo }} asks={open.isOpen ? 0 : n} />, n }
}

/** The picture of the result, once there are shots and no photo is open. */
function pictureOf({ session, group, open, kept, look, overlays, result }: ScreenState): ReactElement | undefined {
  if (open.isOpen || group.shots.length === 0) return undefined
  return <ResultPicture {...{ session, group, look }} {...result} photo={kept.photo} overlays={overlays.show} />
}

/** Print, but not beside an open photo: it stands in place of the target, and its marks are not saved. */
const useGroupPrint = ({ session, group, own, open, kept }: ScreenState) =>
  usePrint(open.isOpen || own?.isExample ? undefined : { session, group, photo: kept.photo })

/** What the user types for the session and the group, once that is saved. While it has none of it, one row leads to the fields. */
function Typed({ s, notice }: { s: ScreenState; notice: ReactElement }): ReactElement | null {
  const { session, group, own, open, change, edit, result } = s
  const t = useText()
  const [isOpen, setOpen] = useState(false)
  const rows = useRef<HTMLDivElement>(null)
  // who has given any of it before finds the rows again
  const { file } = useBook()
  const hasAny = [session, ...file.sessions].some(({ notes, place, conditions, groups }) =>
    [notes, place, conditions, groups.some((g) => g.velocities?.length)].some(Boolean),
  )
  // what was there once keeps its rows, also when it is taken out again
  if (hasAny && !isOpen) setOpen(true)
  if (own || open.isOpen) return null
  if (!isOpen)
    return (
      <ValueButton
        label={[t('session.notes'), t('velocities.title'), t('session.placeAndWeather')].join(', ')}
        value={undefined}
        empty={t('details.add')}
        isFolded
        onClick={() => {
          flushSync(() => setOpen(true))
          rows.current?.querySelector('button')?.focus()
        }}
      />
    )
  return (
    <Stack gap="xs" ref={rows}>
      <SessionNote
        session={session}
        onChange={(text) => change((x) => withField(x, 'notes', text), { field: 'notes' })}
      />
      <Velocities group={group} stats={result.stats} edit={edit} notice={notice} />
      <PlaceAndWeather session={session} edit={change} />
    </Stack>
  )
}

/** Takes back what was just deleted, in place of the button of the notice, which the bar could cover. */
function restoreOf({ notice, undoNotice }: ScreenState['undo'], t: Translate): ReactElement | undefined {
  if (notice?.action !== t('undo.delete')) return undefined
  return (
    <Button
      className="restore"
      variant="default"
      onClick={(e) => {
        // what comes to its place would take the second tap
        dropNext(tapOf(e))
        notice.focus()
        undoNotice()
      }}
    >
      {notice.action}
    </Button>
  )
}

/** What ends the change of the holes, and beside it the way to take back what was just deleted, or while all else is hidden any step. */
function EndBar({ s, className = 'next-bar' }: { s: ScreenState; className?: string }): ReactElement {
  const { undo, editing } = s
  const t = useText()
  const restore = restoreOf(undo, t)
  return (
    <div className={className} role="presentation" onKeyDown={toolKeys}>
      {editing.isAlone ? <UndoButtons history={undo} instead={restore} /> : restore}
      <Button onClick={editing.end}>{t('done')}</Button>
    </div>
  )
}

/** The same beside the target. */
function EndBeside({ s }: { s: ScreenState }): ReactElement | null {
  const { isEditing, isBare, isAlone, end } = s.editing
  const t = useText()
  if (!isEditing || isBare) return null
  return isAlone ? <EndBar s={s} /> : <Button onClick={end}>{t('done')}</Button>
}

/** Over the bottom bar of a phone: what ends the change of the holes, else what comes next. */
function BottomBar({ s, next }: { s: ScreenState; next: ReactElement | undefined }): ReactElement | null {
  const { own, open, editing } = s
  const bar = 'action-bar next-bar'
  if (open.isOpen) return null
  if (editing.isEditing && !editing.isBare) return <EndBar s={s} className={bar} />
  if (own?.isExample) return <AfterExample inBar onDone={open.close} />
  return next ? (
    <div className={bar} role="presentation" onKeyDown={toolKeys}>
      {next}
    </div>
  ) : null
}

/** Which way the hits have to go: not while the face, the distance, the scale of the photo or a mark on it is open, as where the shots lie rests on them. */
function useMove({ session, group, open, kept, result, suggest }: ScreenState): string | undefined {
  const { faceId, distance } = suggest.suggested
  const { marks } = open
  const isOpen = (faceId ?? distance) !== undefined || result.open.some((o) => o !== 'score.cartridgeOpen')
  const isUnread = marks !== undefined && (marks.toCheck || marks.shots.length === 0)
  return useMoveText()(group, result.stats, {
    day: session.date,
    isOpen: isOpen || isUnread,
    onPhoto: open.isOpen || !!kept.photo,
  })
}

/** The shots and all values of the group; those of an open photo only for the example. */
function EveryValue({ s, list }: { s: ScreenState; list: ReactNode }): ReactElement | null {
  const { stats, score, tally, countsTenths, open, noAngles } = s.result
  const move = useMove(s)
  if (s.open.isOpen && !s.own?.isExample) return null
  const { suggested } = s.suggest
  return (
    <AllValues {...{ stats, score, tally, countsTenths, open, noAngles, move, suggested }}>
      {!s.open.isOpen && list}
    </AllValues>
  )
}

/** A saved target with something on it: what comes next is another one. */
const isDone = ({ open, own, editing }: ScreenState) => !open.isOpen && !own && !editing.isBare

/** What the head of the page takes for another photo in place of the one there. */
const newPhotoOf = ({ group, kept, undo, open }: ScreenState) => ({
  says: <Replaces group={group} hasPhoto={kept.photo !== undefined} />,
  onNew: (start: Start) => {
    // what the photo before did is said no longer
    undo.say(undefined)
    // nor brought again under this one
    undo.movedOn()
    open.setStart(start)
  },
})

/** What stands in the column of the target, in the order of the screen: first the photo to check, or the values over the target. */
const Main = ({ s, place, line }: { s: ScreenState; place: ReactElement; line: ReactNode }): ReactElement => (
  <>
    {!s.open.isOpen && <Values s={s} />}
    {!s.open.isOpen && line}
    {place}
    <GroupTop s={s} />
  </>
)

/** For an attribute that is there or not. */
const flag = (on: boolean) => on || undefined

export function GroupScreen(props: ScreenProps): ReactElement {
  const s = useScreen(props)
  const { session, group, own, open, undo, edit, kept, question } = s
  const { isAlone } = s.editing
  const { side } = useGroupLayout()
  const [{ offer, saved }, setThen] = useState<Then>({})
  const goOn = useEffectEvent((left: LeftAt) => s.next(left, false))
  // after the group is in the file and its photo is shared or not
  useEffect(() => {
    if (saved && !offer) goOn(saved)
  }, [saved, offer])
  const notice = <UndoNotice inPage undo={{ notice: undo.notice, undo: undo.undoNotice }} />
  const { photos, n: toCheck } = useBatchNav(s)
  const { isOpen } = open
  const startNext = useStartPhoto(session.id)
  // those chosen already come first
  const goesOn = toCheck === 0 && isDone(s)
  const { target, line, list } = useTargetParts(s, notice, goesOn ? startNext : undefined)
  const next = goesOn && !s.editing.isEditing ? <NextSteps sessionId={session.id} onNext={startNext} /> : undefined
  const print = useGroupPrint(s)
  const place = isOpen ? (
    <>
      <OpenPhoto s={s} setThen={setThen} />
      {notice}
    </>
  ) : (
    target
  )
  return (
    <>
      <GroupHead
        {...{ session, group, edit, undo, own, isOpen, photos }}
        hasMore={toCheck > 0}
        sheet={open.sheet}
        onRemovePhoto={kept.photo && !isOpen ? kept.remove : undefined}
        picture={pictureOf(s)}
        print={print.action}
        next={side && next}
        hasWayBack={next !== undefined}
        newPhoto={goesOn ? newPhotoOf(s) : undefined}
        ofPhoto={
          open.marks && {
            onNew: () => open.onAsked('photo'),
            onScale: open.sheet ? undefined : () => open.onAsked('scale'),
            onSetup: s.setup.open,
          }
        }
        isAlone={isAlone}
      />
      <div className="group-grid" data-side={flag(side)} data-alone={flag(isAlone)}>
        {side && <GroupNav session={session} groupId={group.id} />}
        <Main s={s} place={place} line={line} />
        <Stack className="group-rest" gap="xs">
          <Typed s={s} notice={notice} />
          <EveryValue s={s} list={list} />
        </Stack>
      </div>
      {!side && <BottomBar s={s} next={next} />}
      {question}
      {print.sheet}
      {offer && <ShareSheet offer={offer} onClose={() => setThen({ saved })} />}
    </>
  )
}
