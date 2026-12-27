/** The faces a photo may show: which one the group takes, and the words for the scale. */
import { Alert, Box, Button, Group, Stack, Text, UnstyledButton } from '@mantine/core'
import { foundNothing, type PhotoScale } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { TargetThumb, useText } from '@rangefoundry/range-ui'
import type { Session, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useFavourites } from '../CartridgePicker.tsx'
import { regionOf, useCatalogue, useFaceSize, useFaceUses, useTargetFaces } from '../catalog.ts'
import { FacePicker } from '../SetupBar.tsx'
import { Confirm, wrapping } from '../ui.tsx'
import { offeredFaces, statedFaces } from './stated.ts'
import type { PhotoState } from './use-photo.ts'

/** Where the scale comes from, in words. */
export function scaleText(scale: PhotoScale | undefined, t: Translate): string {
  if (!scale || foundNothing(scale)) return t('photo.scale.none')
  if (scale.source === 'measured') return t('photo.scale.measured')
  const face = scale.face?.name ?? ''
  if (scale.misfit) return t('photo.scale.misfit', { face })
  if (scale.face?.approximate) return t('photo.scale.approximate', { face })
  if (scale.source === 'guessed') return t('photo.scale.guessed', { face })
  if (scale.face) return t('photo.scale.face', { face })
  return t(scale.source === 'object' ? 'photo.scale.object' : 'photo.scale.objectGuessed', {
    object: scale.object ?? '',
  })
}

/** Whether the group has a face that the catalogue does not know, while the photo shows another. */
function useUnknownFace(scale: PhotoScale | undefined, group: ShotGroup): boolean {
  const faces = useTargetFaces()
  const { faceId } = group
  return scale?.face !== undefined && faceId !== undefined && faces !== undefined && !findById(faces, faceId)
}

/** Says that the positions count from the face on the photo, while the group has none of its own or one the catalogue does not know. */
export function FaceNote({ p, group }: { p: PhotoState; group: ShotGroup }): ReactElement | null {
  const t = useText()
  const { scale } = p
  const unknown = useUnknownFace(scale, group)
  if (!scale?.face) return null
  // of another face the catalogue knows, OtherFace tells
  if (group.faceId) return unknown ? <Text size="sm">{t('photo.otherFace')}</Text> : null
  // Save shots asks about a guess, and the yes makes it the group's
  if (p.isGuess) return <Text size="sm">{t('photo.asksFace', { face: scale.face.name })}</Text>
  return <Text size="sm">{t('photo.getsFace', { face: scale.face.name })}</Text>
}

/** Makes a face the group's, and the photo is searched again for it; `asks` first where the shots of the group would go with it. */
export function useFacePick(
  asks: boolean,
  onFace: (face: TargetFace) => void,
): { pick: (face: TargetFace) => void; question: ReactElement } {
  const t = useText()
  const [asked, setAsked] = useState<TargetFace>()
  // apart from `asked`, whose name stays on the question while it closes
  const [asking, setAsking] = useState(false)
  return {
    pick: (face) => {
      if (!asks) return onFace(face)
      setAsked(face)
      setAsking(true)
    },
    question: (
      <Confirm
        opened={asking}
        title={t('photo.changeFace.title')}
        text={t('photo.changeFace', { face: asked?.name ?? '' })}
        action={t('photo.changeFace.action')}
        onConfirm={() => asked && onFace(asked)}
        onClose={() => setAsking(false)}
      />
    ),
  }
}

/** Puts the faces that look the same on the photo in the order to offer them: those of the group's discipline and the favourites first. */
export function useOfferOrder(
  p: PhotoState,
  group: ShotGroup,
): (faces: readonly TargetFace[]) => readonly TargetFace[] {
  const { language } = useText()
  const { favourites } = useFavourites('face')
  const catalogue = useCatalogue()
  if (!catalogue) return (faces) => faces
  const likely = [...statedFaces(group, catalogue).map((f) => f.id), ...favourites]
  const seen = findById(catalogue.faces, p.scale?.face?.id ?? '')
  return (faces) => offeredFaces(faces, likely, { ...catalogue, region: regionOf(language) }, seen)
}

/** The faces the photo may show, to tap the one that was shot; `onPick` makes it the group's. The `suggested` one comes first and says so, then those of the group's discipline and the favourites. */
export function FaceList(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  title: string
  suggested?: TargetFace | undefined
  faces: readonly TargetFace[]
  onPick: (face: TargetFace) => void
}): ReactElement {
  const { p, session, group, title, suggested, onPick } = props
  const t = useText()
  const inOrder = useOfferOrder(p, group)
  const usesOf = useFaceUses()
  const sizeOf = useFaceSize()
  const faces = useTargetFaces() ?? []
  const listed = inOrder(props.faces.filter((f) => f.id !== suggested?.id))
  return (
    <Box>
      <Text size="sm" fw={700} mb={4}>
        {title}
      </Text>
      <Stack component="ul" gap={4} p={0} m={0} mb="xs" style={{ listStyle: 'none' }}>
        {[...(suggested ? [suggested] : []), ...listed].map((face) => (
          <li key={face.id}>
            <UnstyledButton
              className="photo-face"
              data-suggested={face === suggested || undefined}
              disabled={p.busy !== undefined}
              onClick={() => onPick(face)}
            >
              <TargetThumb face={face} shots={[]} />
              <span>
                <Text component="span" display="block" fw={700} lh={1.3}>
                  {face.name}
                </Text>{' '}
                <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
                  {usesOf?.(face)}
                </Text>{' '}
                <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
                  {sizeOf(face)}
                </Text>
                {face === suggested && (
                  <>
                    {' '}
                    <Text component="span" display="block" size="sm" fs="italic" lh={1.3}>
                      {t('setup.suggestion')}
                    </Text>
                  </>
                )}
              </span>
            </UnstyledButton>
          </li>
        ))}
      </Stack>
      <FacePicker
        place={{ session, group }}
        value={group.faceId}
        action={t('photo.faces.all')}
        onChange={(id, added) => {
          const face = added ?? findById(faces, id ?? '')
          if (face) onPick(face)
        }}
      />
    </Box>
  )
}

/** The face the photo shows and the one the group has, when they differ; one not confirmed goes with the shots replaced. */
export function useTwoFaces(
  scale: PhotoScale | undefined,
  group: ShotGroup,
): { shown: TargetFace; kept: TargetFace } | undefined {
  const faces = useTargetFaces() ?? []
  const keptId = group.faceId
  if (!scale?.face || keptId === undefined || keptId === scale.face.id) return undefined
  const shown = findById(faces, scale.face.id)
  const kept = findById(faces, keptId)
  return shown && kept && { shown, kept }
}

/** Takes the face the photo shows with one tap, or measures the photo by the one the group has. */
export function TakeFace(props: {
  p: PhotoState
  faces: NonNullable<ReturnType<typeof useTwoFaces>>
  onPick: (face: TargetFace) => void
  /** Either was tapped; without it the button stands beside Save shots, which stays the strongest. */
  onDone?: () => void
}): ReactElement {
  const { p, faces, onPick, onDone } = props
  const t = useText()
  const { shown, kept } = faces
  const busy = p.busy !== undefined
  return (
    <Group gap="xs">
      <Button
        {...wrapping}
        variant={onDone ? 'filled' : 'light'}
        disabled={busy}
        onClick={() => {
          onDone?.()
          onPick(shown)
        }}
      >
        {t('photo.useFace', { face: shown.name })}
      </Button>
      <Button
        {...wrapping}
        variant="default"
        disabled={busy}
        onClick={() => {
          onDone?.()
          void p.search({ by: 'face', face: kept })
        }}
      >
        {t('photo.keepFace', { face: kept.name })}
      </Button>
    </Group>
  )
}

/** Says that the photo shows another face than the group has, and offers to take it. */
export function OtherFace({
  p,
  group,
  onPick,
}: {
  p: PhotoState
  group: ShotGroup
  onPick: (face: TargetFace) => void
}): ReactElement | null {
  const t = useText()
  const faces = useTwoFaces(p.scale, group)
  return (
    <Box aria-live="polite">
      {faces && (
        <Alert color="blue" variant="outline" p="xs">
          <Text size="sm" mb={4}>
            {t('photo.looksFace', { face: faces.shown.name })}
          </Text>
          <TakeFace p={p} faces={faces} onPick={onPick} />
        </Alert>
      )}
    </Box>
  )
}
