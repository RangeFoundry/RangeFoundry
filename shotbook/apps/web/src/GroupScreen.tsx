/** The one screen of a group: its target with the result, and in the same place a photo whose holes are to check. A group from a photo is on it before it is in a file. */
import { Alert, Button, Group as Row, SimpleGrid, Stack, Text } from '@mantine/core'
import { withPhotoShots } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import {
  type EditMode,
  shown,
  useSecondTap,
  useSteady,
  useTargetZoom,
  useText,
  useUndoKeys,
} from '@rangefoundry/range-ui'
import {
  findSession,
  type Group,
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
  withPhotoFace,
  withSetupAt,
} from '@rangefoundry/session-model'
import { smallSampleShots } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { Fragment, type ReactElement, useEffect, useEffectEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { BatchNav } from './BatchNav.tsx'
import { BatchSetup } from './BatchSetup.tsx'
import { type LeftAt, leftAt, notePhoto, openBeside, placeIn, useNextPhoto } from './batch.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { CheckScale } from './CheckScale.tsx'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { usePicked } from './EntryList.tsx'
import { AfterExample, ExampleTop } from './ExampleParts.tsx'
import { useAgain, useFaceChange } from './face-change.tsx'
import { focusTitle } from './focus-title.ts'
import { GroupHead } from './GroupHead.tsx'
import { GroupNav } from './GroupNav.tsx'
import { GroupSetup } from './GroupSetup.tsx'
import { AllValues, PinnedStats } from './GroupValues.tsx'
import { noFace, useGroupResult } from './group-result.ts'
import { PhotoEntry } from './LazyPhotoEntry.tsx'
import { ResultPicture } from './LazyResultPicture.tsx'
import { useGroupLayout } from './layout.ts'
import { MorePhotos } from './MorePhotos.tsx'
import { useOverlays } from './overlays.ts'
import { dated, useStartPhoto } from './PhotoWays.tsx'
import type { SavedShots } from './photo/AddShots.tsx'
import type { MarksNow } from './photo/CheckPhoto.tsx'
import { type Seen, usePhotoSuggestions, withPhotoGaps } from './photo-suggestions.ts'
import { type PhotoOfGroup, useGroupPhoto } from './photos.ts'
import { usePrint } from './print.tsx'
import { PlaceAndWeather } from './SessionDetails.tsx'
import { SessionNote } from './SessionNote.tsx'
import { SessionPicker } from './SessionPicker.tsx'
import { DistancePicker, FacePicker, SessionDiscipline, SetupBar, useOffered } from './SetupBar.tsx'
import { ShotList } from './ShotList.tsx'
import { movedTo, updateUnsaved, withUnsaved } from './save-unsaved.ts'
import { useSettings } from './settings.tsx'
import { ShareSheet } from './share/ShareSheet.tsx'
import { useMoveText } from './sight.ts'
import { useNoSingleText, useStages } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import { faceOf, LookSwitches, ShowOnTarget, TargetPanel, toolKeys, useOnPhoto } from './TargetPanel.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { type Change, useUndo } from './undo.tsx'
import {
  batchNow,
  groupOf,
  type Start,
  sessionsOn,
  setBatch,
  setUnsaved,
  type Unsaved,
  unsavedNow,
  useBatch,
} from './unsaved.ts'
import { Velocities } from './Velocities.tsx'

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

/** Puts the focus on the value `key` of the setup, or on the one row a phone has for all of them. */
function focusSetup(key: SetupKey, options: FocusOptions): void {
  const row = document.getElementById('setup-row') ?? document.getElementById(`setup-${key}`)
  row?.focus(options)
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
  const { file, update } = useBook()
  const navigate = useNavigate()
  const isOpen = start !== undefined
  return {
    start,
    setStart,
    marks,
    onMarks,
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

/** The tool that is on; an empty group has Add. */
function useTool(group: Group) {
  const [tool, setTool] = useState<EditMode>()
  if (tool === undefined && group.shots.length === 0) setTool('add')
  return [tool, setTool] as const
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
  const [tool, setTool] = useTool(group)
  const [onPhoto, setOnPhoto] = useOnPhoto()
  const zoom = useTargetZoom(group.shots, faceOf(shotFaceId(group), useTargetFaces()))
  const suggest = useSuggested(session, group, open.isOpen)
  const next = useNextPhoto()
  const { changeSetup, question } = useFaceChange({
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
    tool,
    setTool,
    suggest,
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
  const { session, group, own, open, again, undo, change, kept, setTool, look, suggest } = s
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  const hasStages = useStages()(session, group) !== undefined
  return ({ same = {}, bullet, ...added }: SavedShots, toShare?: Offer, ends = false) => {
    const after = (g: Group) =>
      withPhotoGaps(
        { file, session, disciplines, hasStages },
        withGroupSetup(withPhotoShots(g, added), same),
        suggest.suggested,
      )
    const n = added.shots.length + Math.max(0, added.misses ?? 0)
    if (own) {
      const saved = open.saveOwn(after)
      if (saved) {
        kept.keep(saved, added, bullet)
        notePhoto(own.at, { saved: { sessionId: session.id, groupId: saved.id } })
      }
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
    setTool(undefined)
    look.zoom.toShots(added.shots)
    // one opened again stays, unless the user wants another
    const goesOn = !ends && (own || batchNow()?.next !== undefined)
    setThen({ offer: toShare, saved: goesOn ? leftAt(session, group, own) : undefined })
    focusTitle()
    window.scrollTo(0, 0)
  }
}

const done = (text: string, action: string) => ({ done: { text, action, focus: focusTitle } })

/** The photo in the place of the target, until its marks are saved or it is left. */
function OpenPhoto({ s, setThen }: { s: ScreenState; setThen: (then: Then) => void }) {
  const { session, group, own, open, again, undo, edit, editSetup, kept, set, suggest, next } = s
  const t = useText()
  const { file } = useBook()
  const onConfirm = useConfirm(s, setThen)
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
    else open.moveTo(changed, sessionsOn(file, day)[0] ?? newSession(newId(), day)).flip()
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
      onSeen={suggest.onSeen}
      onCartridge={(id) => set({ cartridgeId: id })}
      onOtherCartridge={({ id, name }) =>
        editSetup(
          (g) => withGroupSetup(g, { cartridgeId: id }),
          done(t('photo.cartridgeIsNow', { cartridge: name }), t('undo.cartridge')),
        )
      }
      onSameFace={(faceId) => set({ faceId })}
      // the photo has asked, where the group has shots
      onFace={(face) =>
        (again ? editSetup : edit)(
          (g) => withGroupSetup(g, { faceId: face.id }),
          done(t('photo.faceIsNow', { face: face.name }), t('undo.face')),
        )
      }
      onConfirm={onConfirm}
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
  const { stats, score, tally, countsTenths: tenths, open: openPoints } = result
  const t = useText()
  return (
    <PinnedStats
      {...{ stats, score, tally, countsTenths: tenths }}
      isDraft={open.isOpen}
      sizesMissing={open.marks?.checkScale && <CheckScale />}
      scoreMissing={
        <ScoreMissing {...{ session, group, suggested, set }} hasFace={score !== noFace} top={open.marks?.faces} />
      }
      chooseCartridge={
        openPoints.includes('score.cartridgeOpen') && (
          <CartridgePicker
            place={{ session, group }}
            value={undefined}
            action={t('score.chooseCartridge')}
            top={open.marks?.cartridges}
            onChange={(id) => {
              set({ cartridgeId: id })
              // the button that opened it is gone
              focusTitle()
            }}
          />
        )
      }
    />
  )
}

/** The session of an unsaved group, and with the first group on a phone its discipline. */
function SessionRow(props: {
  s: ScreenState
  own: Unsaved
  hasDiscipline: boolean
  offered: ReturnType<typeof useOffered>
}): ReactElement {
  const { s, own, hasDiscipline, offered } = props
  const { session, group, changeSetup, move } = s
  const { suggested, from } = s.suggest
  // the photo says it only where one alone is shot on its face: then what was shot last, where that fits
  const before = useSuggestions()(session, withPhotoFace(group, suggested.faceId))
  const ofDiscipline = suggested.disciplineId === undefined ? before : { suggested, from }
  return (
    // side by side: the photo stays in view
    <SimpleGrid cols={hasDiscipline ? 2 : 1} spacing={4} verticalSpacing={0}>
      <SessionPicker own={own} onPick={(picked) => move(own, picked)} />
      {hasDiscipline && <SessionDiscipline {...{ session, group, ...ofDiscipline, offered, change: changeSetup }} />}
      {own.at !== undefined && <BatchSetup session={session} {...ofDiscipline} />}
    </SimpleGrid>
  )
}

/** What the group was shot with, and its values. */
function GroupTop({ s }: { s: ScreenState }): ReactElement {
  const { session, group, own, open, again, changeSetup, kept, suggest } = s
  const { suggested, from, asksFace } = suggest
  const { side, low } = useGroupLayout()
  // turning the phone leaves an open list or sheet of the setup where it is
  const GroupsSetup = useSteady(side && !low) ? SetupBar : GroupSetup
  const offeredHere = useOffered()
  const hasDiscipline = own !== undefined && GroupsSetup === GroupSetup && session.groups.length === 1
  const t = useText()
  return (
    <div className="group-top">
      {open.isOpen && !own && <Replaces group={group} hasPhoto={Boolean(kept.photo)} />}
      {kept.notKept && (
        <Alert color="orange" variant="outline" p="xs" role="status">
          {t('entry.photoNotKept')}
        </Alert>
      )}
      {own?.isExample ? (
        <ExampleTop group={group} />
      ) : (
        <Stack gap={4}>
          {own && <SessionRow {...{ s, own, hasDiscipline }} offered={offeredHere} />}
          <GroupsSetup
            // its sheet closes over the photo to measure again
            key={again ? 'again' : 'now'}
            {...{ session, group, suggested, from, asksFace, hasDiscipline, change: changeSetup }}
            cartridges={open.marks?.cartridges}
            faces={open.marks?.faces}
            offered={offeredHere}
          />
        </Stack>
      )}
      <Pinned s={s} />
    </div>
  )
}

/** The target, and under it the ways to more photos; the list of the shots goes with it. */
function useTargetParts(s: ScreenState, notice: ReactElement, hasMore: boolean) {
  const { session, group, own, open, undo, edit, kept, tool, setTool, look, overlays, result } = s
  const { side, low } = useGroupLayout()
  const picking = usePicked(group.shots)
  const [selected, onSelectShot] = useSelected(group.shots)
  const startNext = useStartPhoto(session.id)
  const { stats, scores } = result
  const ofShots = { group, edit, photo: kept.photo, scores, countsTenths: result.countsTenths, selected, onSelectShot }
  return {
    target: (
      <div className="group-left">
        <TargetPanel {...ofShots} {...{ look, tool, setTool, low, stats, overlays }} onOpenShot={picking.pick} />
        {notice}
        {own?.isExample && (side ? <AfterExample onDone={open.close} /> : <Row gap="xs">{switchesOf(s, side)}</Row>)}
        {side && onTargetOf(s)}
        {/* those chosen already come first */}
        {!hasMore && !own?.isExample && (
          <MorePhotos
            isEmpty={group.shots.length === 0}
            replaces={<Replaces group={group} hasPhoto={kept.photo !== undefined} />}
            onNew={(start) => {
              // what the photo before did is said no longer
              undo.say(undefined)
              // nor brought again under this one
              undo.movedOn()
              open.setStart(start)
            }}
            onNext={startNext}
          />
        )}
      </div>
    ),
    list: <ShotList {...ofShots} picking={picking} />,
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

/** What of the values shows on the target, once there are shots. */
function onTargetOf({ session, group, overlays, result: { stats, scores } }: ScreenState): ReactElement | undefined {
  if (group.shots.length === 0) return undefined
  return <ShowOnTarget {...{ session, group, stats, overlays }} scored={scores !== undefined} />
}

/** What to show of the target, once there is something on it; at the `side` of a target the values have a button under it. */
function switchesOf(s: ScreenState, side: boolean): ReactElement | undefined {
  const { open, group, kept, look } = s
  const hasPhoto = kept.photo !== undefined
  if (open.isOpen || (group.shots.length === 0 && !hasPhoto)) return undefined
  return (
    <>
      <LookSwitches look={look} shots={group.shots} hasPhoto={hasPhoto} />
      {!side && onTargetOf(s)}
    </>
  )
}

/** The picture of the result, once there are shots and no photo is open. */
function pictureOf({ session, group, open, kept, look, overlays, result }: ScreenState): ReactElement | undefined {
  if (open.isOpen || group.shots.length === 0) return undefined
  return <ResultPicture {...{ session, group, look }} {...result} photo={kept.photo} overlays={overlays.show} />
}

/** Print, but not beside an open photo: it stands in place of the target, and its marks are not saved. */
const useGroupPrint = ({ session, group, own, open, kept }: ScreenState) =>
  usePrint(open.isOpen || own?.isExample ? undefined : { session, group, photo: kept.photo })

/** What the user types for the session and the group; nothing for the example. */
function Typed({ s, notice }: { s: ScreenState; notice: ReactElement }): ReactElement | null {
  const { session, group, own, change, edit, result } = s
  if (own?.isExample) return null
  return (
    <>
      <SessionNote
        session={session}
        onChange={(text) => change((x) => withField(x, 'notes', text), { field: 'notes' })}
      />
      <Velocities group={group} stats={result.stats} edit={edit} notice={notice} />
      <PlaceAndWeather session={session} edit={change} />
    </>
  )
}

/** Over the bottom bar of a phone: what to show of the target, or what follows the example, which has the other under the target. */
function BottomBar({ s, switches }: { s: ScreenState; switches: ReactElement | undefined }): ReactElement | null {
  if (s.own?.isExample) return s.open.isOpen ? null : <AfterExample inBar onDone={s.open.close} />
  if (!switches) return null
  return (
    <div className="action-bar look-bar" role="presentation" onKeyDown={toolKeys}>
      {switches}
    </div>
  )
}

/** Which way the hits have to go: not while the face, the distance, the scale of the photo or a mark on it is open, as where the shots lie rests on them. */
function useMove({ group, open, kept, result, suggest }: ScreenState): string | undefined {
  const { faceId, distance } = suggest.suggested
  const { marks } = open
  const isOpen = (faceId ?? distance) !== undefined || result.open.some((o) => o !== 'score.cartridgeOpen')
  const isUnread = marks !== undefined && (marks.toCheck || marks.shots.length === 0)
  return useMoveText()(group, result.stats, { isOpen: isOpen || isUnread, onPhoto: open.isOpen || !!kept.photo })
}

export function GroupScreen(props: ScreenProps): ReactElement {
  const s = useScreen(props)
  const { session, group, own, open, undo, change, edit, kept, result, question } = s
  const { side } = useGroupLayout()
  const [{ offer, saved }, setThen] = useState<Then>({})
  const goOn = useEffectEvent((left: LeftAt) => s.next(left, false))
  // after the group is in the file and its photo is shared or not
  useEffect(() => {
    if (saved && !offer) goOn(saved)
  }, [saved, offer])
  const notice = <UndoNotice inPage undo={{ notice: undo.notice, undo: undo.undoNotice }} />
  const { photos, n: toCheck } = useBatchNav(s)
  const { target, list } = useTargetParts(s, notice, toCheck > 0)
  const { isOpen } = open
  const switches = switchesOf(s, side)
  const { stats, score, tally, countsTenths: tenths, open: openPoints } = result
  const print = useGroupPrint(s)
  const move = useMove(s)
  const top = <GroupTop key="top" s={s} />
  // with keys: turning the phone changes the order, and the open photo stays
  const place = (
    <Fragment key="place">
      {isOpen ? (
        <>
          <OpenPhoto s={s} setThen={setThen} />
          {notice}
        </>
      ) : (
        target
      )}
    </Fragment>
  )
  return (
    <>
      <GroupHead
        {...{ session, group, change, edit, undo, own, isOpen, photos }}
        hasMore={toCheck > 0}
        onRemovePhoto={kept.photo && !isOpen ? kept.remove : undefined}
        picture={pictureOf(s)}
        print={print.action}
        look={side && switches}
      />
      <div className="group-grid" data-side={side || undefined}>
        {side && <GroupNav session={session} groupId={group.id} />}
        {/* first the photo to check on a phone, and the target where Tab goes from column to column */}
        {side === isOpen ? [top, place] : [place, top]}
        <Stack className="group-rest" gap="xs">
          <Typed s={s} notice={notice} />
          {!isOpen && list}
          <AllValues
            {...{ stats, score, tally, countsTenths: tenths }}
            open={openPoints}
            noAngles={result.noAngles}
            move={move}
            suggested={s.suggest.suggested}
          />
        </Stack>
      </div>
      {!side && <BottomBar s={s} switches={switches} />}
      {question}
      {print.sheet}
      {offer && <ShareSheet offer={offer} onClose={() => setThen({ saved })} />}
    </>
  )
}
