/** The one screen of a group: its target with the result, and in the same place a photo whose holes are to check. A group from a photo is on it before it is in a file. */
import { Alert, Button, Stack, Text } from '@mantine/core'
import { type PhotoShots, withPhotoShots } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import { type EditMode, useSteady, useTargetZoom, useText, useUndoKeys } from '@rangefoundry/range-ui'
import {
  findSession,
  type Group,
  inGroup,
  offered,
  type Session,
  type Setup,
  type SetupChange,
  type Shot,
  shotFaceId,
  suggestionsFor,
  withField,
  withGroupSetup,
} from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  countsTenths,
  faceOpen,
  type GroupScoreResult,
  scoreOf,
  statsOf,
} from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { flushSync } from 'react-dom'
import { useBook } from './book.tsx'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { usePicked } from './EntryList.tsx'
import { focusTitle } from './focus-title.ts'
import { GroupHead } from './GroupHead.tsx'
import { GroupNav } from './GroupNav.tsx'
import { GroupSetup } from './GroupSetup.tsx'
import { AllValues, PinnedStats } from './GroupValues.tsx'
import { PhotoEntry } from './LazyPhotoEntry.tsx'
import { useGroupLayout } from './layout.ts'
import { MorePhotos } from './MorePhotos.tsx'
import { useOverlays } from './overlays.ts'
import { useStartPhoto } from './PhotoWays.tsx'
import type { MarksNow } from './photo/CheckPhoto.tsx'
import { type Seen, usePhotoSuggestions, withPhotoGaps } from './photo-suggestions.ts'
import { type PhotoOfGroup, useGroupPhoto } from './photos.ts'
import { PlaceAndWeather } from './SessionDetails.tsx'
import { SessionNote } from './SessionNote.tsx'
import { SessionPicker } from './SessionPicker.tsx'
import { DistancePicker, FacePicker, SetupBar, useOffered } from './SetupBar.tsx'
import { ShotList } from './ShotList.tsx'
import { updateUnsaved, withUnsaved } from './save-unsaved.ts'
import { useScoring } from './scoring.ts'
import { ShareSheet } from './share/ShareSheet.tsx'
import { faceOf, LookSwitches, Overlaid, ShowOnTarget, TargetPanel, toolKeys, useOnPhoto } from './TargetPanel.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { type Change, useUndo } from './undo.tsx'
import { groupOf, movedTo, type Start, setUnsaved, type Unsaved, unsavedNow } from './unsaved.ts'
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
  const { file } = useBook()
  const [seen, onSeen] = useState<Seen>()
  const disciplines = useDisciplines()
  const shown = usePhotoSuggestions(group, session, seen)
  const suggested = isOpen ? shown : offered(suggestionsFor(file, session, group, disciplines), group)
  return { suggested, asksFace: !isOpen || seen !== undefined, onSeen }
}

/** The values of the group, its score, and what they rest on that the user has not confirmed. */
function useResult(session: Session, group: Group, suggested: Setup, marks: MarksNow | undefined) {
  const { file } = useBook()
  const scoring = useScoring()
  // a face to confirm gives no score yet either
  const lacksFace = group.shots.length > 0 && (group.faceId === undefined || suggested.faceId !== undefined)
  const score = lacksFace ? noFace : scoreOf(group, scoring)
  return {
    // marks without a sure scale are counted, not measured
    stats: { ...statsOf(group, scoring), ...(marks && { shotCount: marks.n }) },
    score,
    countsTenths: countsTenths(group, scoring),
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

/** Stands in place of the score while the face or the distance is missing: a tap confirms the suggested face, or opens the list. */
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
  const { faceId, distance } = suggested
  if (hasFace)
    return (
      <DistancePicker
        place={{ session, group }}
        value={group.distance}
        suggestion={distance}
        action={t('score.setDistance')}
        onChange={(m) => set({ distance: si(m) })}
      />
    )
  if (faceId !== undefined)
    return (
      <Button variant="default" onClick={() => set({ faceId })}>
        {t('score.confirmFace')}
      </Button>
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
function useScreen({ session, group, own }: ScreenProps) {
  const open = usePhotoOpen(own, session, group)
  const undo = useUndo(session, group.id, {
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
  useUndoKeys(undo, true)
  return {
    session,
    group,
    own,
    open,
    undo,
    change,
    edit,
    kept,
    tool,
    setTool,
    suggest,
    set: (values: SetupChange) => edit((g) => withGroupSetup(g, values)),
    look: { zoom, onPhoto, setOnPhoto },
    result: useResult(session, open.shown, suggest.suggested, open.marks),
    overlays: useOverlays(),
  }
}
type ScreenState = ReturnType<typeof useScreen>

/** Takes the marks over as the shots of the group. */
function useConfirm(s: ScreenState, setOffer: (offer: Offer | undefined) => void) {
  const { session, group, own, open, undo, edit, kept, setTool, look, suggest } = s
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  return (added: PhotoShots, toShare?: Offer) => {
    const after = (g: Group) =>
      withPhotoGaps({ file, session, disciplines }, withPhotoShots(g, added), suggest.suggested)
    const n = added.shots.length
    if (own) {
      const saved = open.saveOwn(after)
      if (saved) kept.keep(saved, added)
      undo.say({ text: t('entry.photoAdded', { n }) })
    } else
      edit(after, {
        done: {
          text: t(group.shots.length > 0 ? 'entry.photoReplaced' : 'entry.photoAdded', { n }),
          action: t('undo.photo'),
          focus: focusTitle,
        },
        flip: kept.keep(after(group), added),
      })
    open.setStart(undefined)
    setTool(undefined)
    look.zoom.toShots(added.shots)
    setOffer(toShare)
    focusTitle()
    window.scrollTo(0, 0)
  }
}

const done = (text: string, action: string) => ({ done: { text, action, focus: focusTitle } })

/** The photo in the place of the target, until its marks are saved or it is left. */
function OpenPhoto({ s, setOffer }: { s: ScreenState; setOffer: (offer: Offer | undefined) => void }) {
  const { session, group, own, open, undo, edit, kept, set, suggest } = s
  const t = useText()
  const onConfirm = useConfirm(s, setOffer)
  return open.start === undefined ? null : (
    <PhotoEntry
      session={session}
      group={group}
      start={open.start}
      unsaved={own}
      hasOld={kept.photo !== undefined}
      onMarks={open.onMarks}
      onStep={undo.movedOn}
      onSeen={suggest.onSeen}
      onCartridge={(id) => set({ cartridgeId: id })}
      onOtherCartridge={({ id, name }) =>
        edit(
          (g) => withGroupSetup(g, { cartridgeId: id }),
          done(t('photo.cartridgeIsNow', { cartridge: name }), t('undo.cartridge')),
        )
      }
      onSameFace={(faceId) => set({ faceId })}
      onFace={(face) =>
        edit(
          (g) => withGroupSetup(g, { faceId: face.id }),
          done(t('photo.faceIsNow', { face: face.name }), t('undo.face')),
        )
      }
      onConfirm={onConfirm}
      onClose={() => {
        undo.cameBack()
        open.close()
      }}
    />
  )
}

/** What the open photo takes the place of, if the group has anything. */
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

/** What the group was shot with, and its values. */
function GroupTop({ s }: { s: ScreenState }): ReactElement {
  const { session, group, own, open, undo, change, kept, set, suggest, result } = s
  const { suggested, asksFace } = suggest
  const { side, low } = useGroupLayout()
  // turning the phone leaves an open list or sheet of the setup where it is
  const GroupsSetup = useSteady(side && !low) ? SetupBar : GroupSetup
  const offeredHere = useOffered()
  const t = useText()
  const { stats, score, countsTenths: tenths } = result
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
        {own && (
          <SessionPicker
            own={own}
            onPick={(picked) => {
              const { to, flip } = open.moveTo(own, picked)
              undo.moved(to, flip)
              flip()
            }}
          />
        )}
        <GroupsSetup
          {...{ session, group, suggested, asksFace, change }}
          cartridges={open.marks?.cartridges}
          faces={open.marks?.faces}
          offered={offeredHere}
        />
      </Stack>
      <PinnedStats
        {...{ stats, score, countsTenths: tenths }}
        isDraft={open.isOpen}
        sizesMissing={open.marks?.checkScale && <CheckScale />}
        scoreMissing={
          <ScoreMissing {...{ session, group, suggested, set }} hasFace={score !== noFace} top={open.marks?.faces} />
        }
      />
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

export function GroupScreen(props: ScreenProps): ReactElement {
  const s = useScreen(props)
  const { session, group, own, open, undo, change, edit, kept, overlays, result } = s
  const { side } = useGroupLayout()
  const [offer, setOffer] = useState<Offer>()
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
        look={side && switches}
      />
      <div className="group-grid" data-side={side || undefined}>
        <GroupTop s={s} />
        {isOpen ? <OpenPhoto s={s} setOffer={setOffer} /> : target}
        {isOpen && notice}
        <Stack className="group-rest" gap="xs">
          <SessionNote
            session={session}
            onChange={(text) => change((x) => withField(x, 'notes', text), { field: 'notes' })}
          />
          <Velocities group={group} stats={stats} edit={edit} notice={notice} />
          <PlaceAndWeather session={session} edit={(next) => change(next, { field: 'place' })} />
          {!isOpen && list}
          <AllValues
            {...{ stats, score, countsTenths: tenths }}
            open={openPoints}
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
      {offer && <ShareSheet offer={offer} onClose={() => setOffer(undefined)} />}
    </>
  )
}
