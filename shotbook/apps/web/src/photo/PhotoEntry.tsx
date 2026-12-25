/** Shot entry from a photo: take or pick one, check and correct the marks, then save them to the group. */
import { Box, Button, Stack, Text } from '@mantine/core'
import { isStep, type PhotoShots } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import { type Cartridge, findById, type TargetFace } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import type { Session, Group as ShotGroup } from '@rangefoundry/session-model'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useBook } from '../book.tsx'
import { regionOf, useCartridges, useTargetFaces } from '../catalog.ts'
import { useLeaving } from '../leaving.ts'
import { PhotoDrop } from '../PhotoDrop.tsx'
import type { Seen } from '../photo-suggestions.ts'
import { useFavourites } from '../SetupBar.tsx'
import { offersSharing } from '../share/index.ts'
import { dropSharedPhoto, sharedPhoto } from '../shared-photo.ts'
import { AnchorLink, Question } from '../ui.tsx'
import type { Start, Unsaved } from '../unsaved.ts'
import { type SavedSoFar, type Saving, useSaving } from './AddShots.tsx'
import { CheckPhoto, type CheckPhotoProps } from './CheckPhoto.tsx'
import { ChoosePhoto, Status } from './ChoosePhoto.tsx'
import { silentFor } from './detector.ts'
import { useFacePick } from './Faces.tsx'
import { sureSize } from './HoleSize.tsx'
import { loadSaid } from './stated.ts'
import { type PhotoState, usePhoto } from './use-photo.ts'
import { modelMb } from './Veil.tsx'

export interface PhotoEntryProps {
  session: Session
  group: ShotGroup
  onCartridge: (id: string | undefined) => void
  /** The user picked another cartridge, as the holes on the photo do not look like the group's. */
  onOtherCartridge: (cartridge: Cartridge) => void
  /** Opens at once. */
  start: Start
  /** The session and the group are in no file yet; `isChanged` once the user set something for them. */
  unsaved?: Pick<Unsaved, 'isChanged'> | undefined
  /** The group has a photo already, which this one replaces. */
  hasOld?: boolean
  onMarks: CheckPhotoProps['onMarks']
  /** The marks take a step of Undo. */
  onStep: () => void
  /** What the photo shows, to suggest for the group; undefined until it is searched, and once it is gone. */
  onSeen: (seen: Seen | undefined) => void
  onConfirm: (added: PhotoShots, offer?: Offer) => void
  /** The user says yes to the face the photo looks like. */
  onSameFace: (faceId: string) => void
  /** The user says the group was shot on another face. */
  onFace: (face: TargetFace) => void
  /** Leaves the photo; nothing is saved. */
  onClose: () => void
}

/** Take or pick a photo, and what happens to it. */
function PickPhoto(props: {
  p: PhotoState
  face: TargetFace | undefined
  camera: boolean
  onLeave: () => void
}): ReactElement {
  const { p, face, camera, onLeave } = props
  const t = useText()
  return (
    <Stack className="photo-pick" gap="sm" mb="lg">
      <ChoosePhoto
        face={face}
        disabled={p.busy !== undefined}
        camera={camera}
        onPhoto={(photo) => void p.open(photo)}
      />
      <Status p={p} />
      <Text>{t('photo.intro')}</Text>
      <Text className="link-line">
        <AnchorLink to="/guide/$guide" params={{ guide: 'photo' }}>
          {t('photo.howTo')}
        </AnchorLink>
      </Text>
      <Text size="sm" c="dimmed">
        {t('photo.privacy', { mb: modelMb })} {offersSharing && t('share.only')}
      </Text>
      <Button variant="default" onClick={onLeave} style={{ alignSelf: 'start' }}>
        {t('cancel')}
      </Button>
    </Stack>
  )
}

/** The photo, searched for what the sessions say, and again when the group's face changes, as its scale and the scores go by one face, or its cartridge, as the holes have its size. */
function usePhotoOf(
  { group, unsaved, onSameFace }: Pick<PhotoEntryProps, 'group' | 'unsaved' | 'onSameFace'>,
  cartridge: Cartridge | undefined,
): { p: PhotoState; saved: SavedSoFar } {
  const { file } = useBook()
  const { language } = useText()
  const { favourites } = useFavourites('face')
  /** The group's face and cartridge at the first and at the last search. */
  const [first, setFirst] = useState<{ faceId: string | undefined; cartridgeId: string | undefined }>()
  const last = useRef<typeof first>(undefined)
  const faceChanged = first !== undefined && first.faceId !== group.faceId
  const load = () => {
    last.current = { faceId: group.faceId, cartridgeId: group.cartridgeId }
    if (!first) setFirst(last.current)
    return loadSaid({ group, own: file.faces, favourites, chosen: faceChanged, region: regionOf(language) })
  }
  const own = usePhoto(load, group, cartridge)
  const p: PhotoState = {
    ...own,
    acceptScale: () => {
      own.acceptScale()
      const faceId = own.scale?.face?.id
      if (faceId === undefined || group.faceId !== undefined) return
      // the marks stand on this face already: no new search
      if (last.current) last.current.faceId = faceId
      onSameFace(faceId)
    },
  }
  useEffect(() => {
    if (!p.photo || !last.current) return
    const { faceId, cartridgeId } = last.current
    // holes that speak clearly for a size have it whatever the cartridge
    if (faceId !== group.faceId) void p.searchAnew()
    else if (cartridgeId !== group.cartridgeId && !p.found?.sizeClear) void p.search()
  })
  if (unsaved) return { p, saved: 'photo.nothingSaved' }
  if (first && first.cartridgeId !== group.cartridgeId) return { p, saved: 'photo.noShotSaved' }
  return { p, saved: faceChanged ? 'photo.onlyFaceSaved' : 'photo.nothingSaved' }
}

/** Tells `onSeen` what the photo shows, once its first search has ended. */
function useSeen(p: PhotoState, onSeen: PhotoEntryProps['onSeen']): void {
  const isSearched = p.found !== undefined || (p.photo !== undefined && p.busy === undefined)
  const faceId = p.scale?.face?.id
  const alternatives = p.scale?.alternatives
  const bullet = sureSize(p)
  useEffect(() => {
    onSeen(isSearched ? { faceId, others: alternatives?.map((f) => f.id), bullet } : undefined)
    return () => onSeen(undefined)
  }, [onSeen, isSearched, faceId, alternatives, bullet])
}

/** Opens the photo the screen starts with; whether that is over, or there is none. */
function useStart(start: PhotoEntryProps['start'], p: PhotoState): boolean {
  const navigate = useNavigate()
  const [isOver, setIsOver] = useState(start === 'camera')
  const openShared = async () => {
    const photo = await sharedPhoto()
    if (photo) await dropSharedPhoto()
    const opening = photo && p.open(new File([photo], 'shared', { type: photo.type }))
    // the next photo, also after a reload, is not a shared one
    void navigate({ to: '.', search: {}, replace: true, resetScroll: false, ignoreBlocker: true })
    await opening
  }
  const openStart = useEffectEvent(() => {
    if (start === 'camera') return
    const opening = start === 'shared' ? openShared() : p.open(start)
    opening.catch((e: unknown) => console.error(e)).finally(() => setIsOver(true))
  })
  useEffect(() => openStart(), [])
  return isOver
}

/** Leaves the photo, after a question when one is open: save its shots, discard them, or go on with it. Other ways off the screen ask too, and go on once the shots are saved. */
function useLeave(
  p: PhotoState,
  saving: Omit<Parameters<typeof useSaving>[0], 'p' | 'onAdding' | 'onCancel'>,
  onClose: () => void,
  own: PhotoEntryProps['unsaved'],
): { leave: () => void; keep: () => void; saving: Saving; question: ReactElement } {
  const t = useText()
  const adding = useRef<Promise<void>>(undefined)
  /** Where the user was going when they chose to save. */
  const next = useRef<() => void>(undefined)
  const [leaving, setLeaving] = useState(false)
  const hasPhoto = p.photo !== undefined || p.busy === 'opening'
  // else the photo did not open: nothing is left to ask about
  const open = hasPhoto || own?.isChanged === true
  if (leaving && !open) setLeaving(false)
  const {
    leave: goOn,
    waits,
    stay,
  } = useLeaving(
    open,
    () => open,
    () => {
      // a way out while the shots are saved goes on by itself, and in place of the one before
      if (adding.current) next.current = undefined
      return adding.current
    },
  )
  const shots = useSaving({
    ...saving,
    p,
    onAdding: (work) => {
      adding.current = work
      void work.then(() => next.current?.())
    },
    onCancel: () => {
      next.current = undefined
    },
  })
  const close = () => {
    stay()
    setLeaving(false)
  }
  return {
    leave: () => (open ? setLeaving(true) : onClose()),
    // who keeps the old shots has said what becomes of these: only corrections are asked about
    keep: () => (p.corrected ? setLeaving(true) : onClose()),
    saving: shots,
    question: (
      <>
        <LeaveQuestion
          opened={leaving || goOn !== undefined}
          n={shots.ready ? shots.n : 0}
          {...{ action: shots.action, warning: shots.warning, own, hasPhoto }}
          corrected={p.corrected}
          onSave={() => {
            next.current = goOn
            close()
            shots.ask()
          }}
          onDiscard={() => {
            const go = goOn ?? onClose
            go()
            close()
          }}
          onClose={close}
        />
        <Question
          opened={waits}
          onClose={stay}
          title={t('photo.waiting.title')}
          closeButtonProps={{ 'aria-label': t('close') }}
          text={<Text>{t('photo.waiting', { seconds: silentFor })}</Text>}
        >
          <Button variant="default" onClick={stay}>
            {t('photo.waiting.stay')}
          </Button>
        </Question>
        {shots.question}
      </>
    ),
  }
}

/** Asks what becomes of `n` shots not saved yet, before the photo is left; with none, whether to leave it. */
function LeaveQuestion(props: {
  opened: boolean
  n: number
  action: string
  warning: string | undefined
  /** The user's corrections go too. */
  corrected: boolean
  /** The group itself, where it is in no file: it goes too. */
  own: PhotoEntryProps['unsaved']
  hasPhoto: boolean
  onSave: () => void
  onDiscard: () => void
  onClose: () => void
}): ReactElement {
  const { opened, action, warning, corrected, own, hasPhoto, onSave, onDiscard, onClose } = props
  const t = useText()
  // the words stay while the question closes
  const [n, setN] = useState(props.n)
  if (opened && n !== props.n) setN(props.n)
  let title = t('photo.discard.title')
  let text: ReactNode = t(corrected ? 'photo.discard' : 'photo.discardOpen')
  if (n > 0) {
    title = t('photo.leave.title')
    text = (
      <>
        {own ? t('group.leave') : t('photo.leave', { n })} <span>{warning}</span>
      </>
    )
  } else if (!hasPhoto || own?.isChanged) {
    title = t('group.discard.title')
    text = t('group.discard')
  }
  return (
    <Question
      opened={opened}
      onClose={onClose}
      title={title}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={<Text>{text}</Text>}
    >
      <Stack gap="xs" w="100%">
        {n > 0 && <Button onClick={onSave}>{action}</Button>}
        <Button variant={n > 0 ? 'default' : 'filled'} onClick={onClose}>
          {t('photo.leave.stay')}
        </Button>
        {/* the red of errors: in dark the text buttons are blue */}
        <Button variant="subtle" color="red" c="var(--mantine-color-error)" onClick={onDiscard}>
          {t('photo.discard.action')}
        </Button>
      </Stack>
    </Question>
  )
}

export function PhotoEntry(props: PhotoEntryProps): ReactElement {
  const { session, group, hasOld, start, unsaved, onSeen, onStep, onFace, onConfirm, onClose } = props
  const cartridges = useCartridges()
  const cartridge = group.cartridgeId === undefined || !cartridges ? undefined : findById(cartridges, group.cartridgeId)
  const { p: own, saved } = usePhotoOf(props, cartridge)
  const p: PhotoState = {
    ...own,
    edit: (edit) => {
      if (isStep(edit)) onStep()
      own.edit(edit)
    },
  }
  const hasStarted = useStart(start, p)
  const { photo } = p
  useSeen(p, onSeen)
  const { pick: pickFace, question: faceQuestion } = useFacePick(group, onFace)
  const [offered, setOffered] = useState(false)
  const toSave = { session, group, hasOld, offered, onConfirm, onPickFace: pickFace }
  const { leave, keep, saving, question: leaveQuestion } = useLeave(p, toSave, onClose, unsaved)
  const faces = useTargetFaces()
  const face = group.faceId === undefined || !faces ? undefined : findById(faces, group.faceId)
  if (!photo)
    return (
      <Box className="group-target photo-start">
        {p.busy !== 'opening' && <PhotoDrop onPhoto={(file) => void p.open(file)} />}
        {hasStarted ? <PickPhoto p={p} face={face} camera={start === 'camera'} onLeave={leave} /> : <Status p={p} />}
        {leaveQuestion}
      </Box>
    )
  return (
    <>
      <CheckPhoto
        {...props}
        {...{ p, photo, saved, cartridge, face, saving, offered, setOffered }}
        onPickFace={pickFace}
        onKeep={keep}
        onLeave={leave}
      />
      {faceQuestion}
      {leaveQuestion}
    </>
  )
}
