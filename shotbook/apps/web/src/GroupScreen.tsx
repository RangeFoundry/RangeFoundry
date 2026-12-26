/** The one screen of a group: its target with the result, and in the same place a photo whose holes are to check. A group from a photo is on it before it is in a file. */
import { Alert, Button, SimpleGrid, Stack, Text } from '@mantine/core'
import { type PhotoShots, withPhotoShots } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import { type EditMode, shown, useSteady, useTargetZoom, useText, useUndoKeys } from '@rangefoundry/range-ui'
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
import {
  cartridgeOpen,
  countsTenths,
  faceOpen,
  type GroupScoreResult,
  scoreOf,
  smallSampleShots,
  statsOf,
} from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { type ReactElement, useEffect, useEffectEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { useBook } from './book.tsx'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { usePicked } from './EntryList.tsx'
import { useAgain, useFaceChange } from './face-change.tsx'
import { focusTitle } from './focus-title.ts'
import { GroupHead } from './GroupHead.tsx'
import { GroupNav } from './GroupNav.tsx'
import { GroupSetup } from './GroupSetup.tsx'
import { AllValues, PinnedStats } from './GroupValues.tsx'
import { PhotoEntry } from './LazyPhotoEntry.tsx'
import { ResultPicture } from './LazyResultPicture.tsx'
import { useGroupLayout } from './layout.ts'
import { MorePhotos } from './MorePhotos.tsx'
import { useOverlays } from './overlays.ts'
import { dated, useStartPhoto } from './PhotoWays.tsx'
import type { MarksNow } from './photo/CheckPhoto.tsx'
import { type Seen, usePhotoSuggestions, withPhotoGaps } from './photo-suggestions.ts'
import { type PhotoOfGroup, useGroupPhoto } from './photos.ts'
import { PlaceAndWeather } from './SessionDetails.tsx'
import { SessionNote } from './SessionNote.tsx'
import { SessionPicker } from './SessionPicker.tsx'
import { CartridgePicker, DistancePicker, FacePicker, SessionDiscipline, SetupBar, useOffered } from './SetupBar.tsx'
import { ShotList } from './ShotList.tsx'
import { movedTo, updateUnsaved, withUnsaved } from './save-unsaved.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { ShareSheet } from './share/ShareSheet.tsx'
import { useStages } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import { faceOf, LookSwitches, Overlaid, ShowOnTarget, TargetPanel, toolKeys, useOnPhoto } from './TargetPanel.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { type Change, useUndo } from './undo.tsx'
import {
  groupOf,
  type Start,
  sessionsOn,
  setUnsaved,
  type Unsaved,
  unsavedIn,
  unsavedNow,
  useOpenUnsaved,
} from './unsaved.ts'
import { Velocities } from './Velocities.tsx'

const noFace: GroupScoreResult = { issue: { code: 'no-face', params: {} } }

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

/** The values of the group, its score, and what they rest on that the user has not confirmed. */
function useResult(session: Session, group: Group, suggested: Setup, marks: MarksNow | undefined) {
  const { file } = useBook()
  const scoring = useScoring()
  const t = useText()
  const isAtSeveral = useStages()(session, group) !== undefined && group.leftOpen?.includes('distance')
  // a face to confirm gives no score yet either
  const lacksFace = group.shots.length > 0 && (group.faceId === undefined || suggested.faceId !== undefined)
  const score = lacksFace ? noFace : scoreOf(group, scoring)
  return {
    // marks without a sure scale are counted, not measured
    stats: {
      ...statsOf(group, scoring),
      ...(marks && { shotCount: marks.n, smallSample: marks.n < smallSampleShots }),
    },
    score,
    countsTenths: countsTenths(group, scoring),
    noAngles: isAtSeveral ? t('stat.severalDistances') : undefined,
    scores: score && !('issue' in score) ? score.score.shots : undefined,
    open: [
      ...(marks?.checkScale ? (['stat.scaleOpen'] as const) : []),
      ...(cartridgeOpen(file, session, group, scoring) ? (['score.cartridgeOpen'] as const) : []),
      ...(faceOpen(group, scoring) ? (['stat.faceOpen'] as const) : []),
    ],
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

/** Stands in place of the sizes while the scale is a guess or missing: a tap leads to where it is accepted or set. */
function CheckScale(): ReactElement {
  const t = useText()
  return (
    <Button
      variant="default"
      onClick={() => {
        const row = document.querySelector<HTMLElement>('.scale-and-holes')
        row?.scrollIntoView()
        row?.focus({ preventScroll: true })
      }}
    >
      {t('photo.checkScale')}
    </Button>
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
    /** Puts the unsaved group, changed by `after`, into the file. */
    saveOwn: (after: (g: Group) => Group): Group | undefined => {
      const now = unsavedNow()
      const mine = now && groupOf(now)
      if (!mine) return undefined
      const next = after(mine)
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

/** Opens the photo to check after that of the group `own`: in the session that went into where it is of the same day. */
function useNextPhoto(): (own: Unsaved, replace: boolean) => void {
  const t = useText()
  const { file } = useBook()
  const openUnsaved = useOpenUnsaved()
  const disciplines = useDisciplines()
  return ({ from, session, day, rest: [next, ...rest], of }, replace) => {
    if (!next) return
    const into = from ?? (next.day === day ? session.id : undefined)
    const to = { ...next, from, rest, of, into, disciplines }
    openUnsaved(
      unsavedIn(file, next.start, (n) => t('group.defaultName', { n }), to),
      { replace, ignoreBlocker: true },
    )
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
    result: useResult(session, open.shown, suggest.suggested, open.marks),
    overlays: useOverlays(),
  }
}
type ScreenState = ReturnType<typeof useScreen>

/** What follows once the shots are saved. */
interface Then {
  /** The photo, for the user to share. */
  offer?: Offer | undefined
  /** The group just saved, with the photos to check after its own. */
  saved?: Unsaved | undefined
}

/** Takes the marks over as the shots of the group. */
function useConfirm(s: ScreenState, setThen: (then: Then) => void) {
  const { session, group, own, open, again, undo, change, kept, setTool, look, suggest } = s
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  const hasStages = useStages()(session, group) !== undefined
  return (added: PhotoShots, toShare?: Offer, ends = false) => {
    const after = (g: Group) =>
      withPhotoGaps({ file, session, disciplines, hasStages }, withPhotoShots(g, added), suggest.suggested)
    const n = added.shots.length
    if (own) {
      const saved = open.saveOwn(after)
      if (saved) kept.keep(saved, added)
      undo.say({ text: t('entry.photoAdded', { n }) })
    } else
      change((stored) => inGroup(again?.edit(stored) ?? stored, group.id, after), {
        done: {
          text: t(group.shots.length > 0 ? 'entry.photoReplaced' : 'entry.photoAdded', { n }),
          action: t('undo.photo'),
          focus: focusTitle,
        },
        flip: kept.keep(after(group), added),
      })
    s.endAgain()
    open.setStart(undefined)
    setTool(undefined)
    look.zoom.toShots(added.shots)
    setThen({ offer: toShare, saved: ends ? undefined : own })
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
  /** Another photo takes its group to a session of its own day, unless the user came from one or chose one. No step of Undo: the user did not ask for it. */
  const onOther = async (start: File, isTaken?: boolean) => {
    const [photo] = isTaken ? [{ start, day: today() }] : await dated([start])
    const now = unsavedNow()
    if (now?.groupId !== group.id || !photo) return
    const { day } = photo
    const changed = { ...now, taken: undefined, ...photo }
    const stays = now.from !== undefined || now.day === day || now.session.date !== now.day
    if (stays) setUnsaved(changed)
    else open.moveTo(changed, sessionsOn(file, day)[0] ?? newSession(newId(), day)).flip()
  }
  return open.start === undefined ? null : (
    <PhotoEntry
      session={session}
      group={group}
      start={open.start}
      again={again?.photo}
      unsaved={own}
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
      onSkip={() => own && next(own, true)}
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
  const { stats, score, countsTenths: tenths, open: openPoints } = result
  const t = useText()
  return (
    <PinnedStats
      {...{ stats, score, countsTenths: tenths }}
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
      {side && <GroupNav session={session} groupId={group.id} />}
      {open.isOpen && !own && <Replaces group={group} hasPhoto={Boolean(kept.photo)} />}
      {kept.notKept && (
        <Alert color="orange" variant="outline" p="xs" role="status">
          {t('entry.photoNotKept')}
        </Alert>
      )}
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
      <Pinned s={s} />
    </div>
  )
}

/** The target, and under it the ways to more photos; the list of the shots goes with it. */
function useTargetParts(s: ScreenState, notice: ReactElement) {
  const { session, group, open, undo, edit, kept, tool, setTool, look, overlays, result } = s
  const { low } = useGroupLayout()
  const picking = usePicked(group.shots)
  const [selected, onSelectShot] = useSelected(group.shots)
  const startNext = useStartPhoto(session.id)
  const { stats, scores } = result
  const ofShots = { group, edit, scores, countsTenths: result.countsTenths, selected, onSelectShot }
  return {
    target: (
      <div className="group-left">
        <TargetPanel
          {...ofShots}
          {...{ look, tool, setTool, low, stats, overlays }}
          photo={kept.photo}
          onOpenShot={picking.pick}
        />
        {notice}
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
      </div>
    ),
    list: <ShotList {...ofShots} picking={picking} />,
  }
}

/** What to show of the target, once there is something on it. */
function switchesOf({ open, group, kept, look }: ScreenState): ReactElement | undefined {
  const hasPhoto = kept.photo !== undefined
  if (open.isOpen || (group.shots.length === 0 && !hasPhoto)) return undefined
  return <LookSwitches look={look} shots={group.shots} hasPhoto={hasPhoto} />
}

/** The picture of the result, once there are shots and no photo is open. */
function pictureOf({ session, group, open, kept, look, overlays, result }: ScreenState): ReactElement | undefined {
  if (open.isOpen || group.shots.length === 0) return undefined
  return <ResultPicture {...{ session, group, look }} {...result} photo={kept.photo} overlays={overlays.show} />
}

export function GroupScreen(props: ScreenProps): ReactElement {
  const s = useScreen(props)
  const { session, group, own, open, undo, change, edit, kept, overlays, result, question } = s
  const { side } = useGroupLayout()
  const [{ offer, saved }, setThen] = useState<Then>({})
  const goOn = useEffectEvent((from: Unsaved) => s.next(from, false))
  // after the group is in the file and its photo is shared or not
  useEffect(() => {
    if (saved && !offer) goOn(saved)
  }, [saved, offer])
  const notice = <UndoNotice inPage undo={{ notice: undo.notice, undo: undo.undoNotice }} />
  const { target, list } = useTargetParts(s, notice)
  const { isOpen } = open
  const switches = switchesOf(s)
  const { stats, score, countsTenths: tenths, open: openPoints } = result
  const shownOn = { group, stats, overlays }
  return (
    <>
      <GroupHead
        {...{ session, group, change, edit, undo, own, isOpen }}
        onRemovePhoto={kept.photo && !isOpen ? kept.remove : undefined}
        picture={pictureOf(s)}
        look={side && switches}
      />
      <div className="group-grid" data-side={side || undefined}>
        <GroupTop s={s} />
        {isOpen ? <OpenPhoto s={s} setThen={setThen} /> : target}
        {isOpen && notice}
        <Stack className="group-rest" gap="xs">
          <SessionNote
            session={session}
            onChange={(text) => change((x) => withField(x, 'notes', text), { field: 'notes' })}
          />
          <Velocities group={group} stats={stats} edit={edit} notice={notice} />
          <PlaceAndWeather session={session} edit={change} />
          {!isOpen && list}
          <AllValues
            {...{ stats, score, countsTenths: tenths }}
            open={openPoints}
            noAngles={result.noAngles}
            suggested={s.suggest.suggested}
            onTarget={!isOpen && (side ? <Overlaid {...shownOn} /> : <ShowOnTarget {...shownOn} />)}
          />
        </Stack>
      </div>
      {/* room for the bar under the last row, also for the one of an open photo */}
      {!side && <div className="action-bar-room" />}
      {!side && switches && (
        <div className="action-bar look-bar" role="presentation" onKeyDown={toolKeys}>
          {switches}
        </div>
      )}
      {question}
      {offer && <ShareSheet offer={offer} onClose={() => setThen({ saved })} />}
    </>
  )
}
