/** The ways to a photo of a target: from the camera, or one already taken. */
import { Button, type ButtonProps, FileButton, Group, Stack, Text } from '@mantine/core'
import { useSecondTap, useText } from '@rangefoundry/range-ui'
import { today } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { useDisciplines } from './catalog.ts'
import { askOrientation, noteSeen, photoFiles, useCameraWay, useMouse } from './photo/camera.ts'
import { Icon, wrapping } from './ui.tsx'
import { type Start as AnyStart, type Dated, groupOf, unsavedIn, useOpenUnsaved, useStartBatch } from './unsaved.ts'

/** A photo just taken, or the live camera to open; a list: photos there already, each of the day it says. */
type Start = Exclude<AnyStart, 'shared'> | readonly File[]

/** `photos` with the day of each, in the order they were taken. */
export async function dated(photos: readonly File[]): Promise<Dated[]> {
  try {
    return await (await import('./photo/taken.ts')).inOrderTaken(photos)
  } catch (e) {
    // the part did not load
    console.error(e)
    return photos.map((start) => ({ start, day: today() }))
  }
}

/** Goes on with a photo, or the live camera, on the screen of a new group: in `session`, else in one of the day of the photo. Of several each gets a group, one after the other. */
export function useStartPhoto(session?: string): (start: Start) => void {
  const t = useText()
  const { file } = useBook()
  const open = useOpenUnsaved()
  const startBatch = useStartBatch()
  const disciplines = useDisciplines()
  const go = (photos: readonly Dated[]) => {
    const [first] = photos
    if (!first) return
    const at = photos.length > 1 ? 0 : undefined
    const goal = { ...first, from: session, at, disciplines }
    const own = unsavedIn(file, first.start, (n) => t('group.defaultName', { n }), goal)
    const disciplineId = groupOf(own)?.disciplineId
    if (at === 0) startBatch(photos, session, disciplineId === undefined ? {} : { disciplineId })
    open(own)
  }
  return (start) => {
    if (typeof start === 'string' || start instanceof File) go([{ start, day: today() }])
    else void dated(start).then(go)
  }
}

interface PhotoWaysProps extends Pick<ButtonProps, 'disabled' | 'flex'> {
  onStart: (start: Start) => void
  /** Several photos can be chosen. */
  many?: boolean
  /** The live camera did not open: the phone's own takes the photo. */
  ownCamera?: boolean
}

/** Take photo and Choose photo; with a mouse, or without a camera, only the second. */
export function PhotoWays({ onStart, many = false, ownCamera = false, ...look }: PhotoWaysProps): ReactElement {
  const t = useText()
  const mouse = useMouse()
  const cameraWay = useCameraWay()
  const way = mouse ? 'none' : cameraWay
  const button = { ...wrapping, px: 8, ...look } as const
  const openCamera = async () => {
    // iOS answers only in a tap; before the note, its Continue is that tap
    if (noteSeen()) await askOrientation()
    onStart('camera')
  }
  return (
    <>
      {way === 'live' && !ownCamera && (
        <Button {...button} onClick={() => void openCamera()}>
          {t('camera.take')}
        </Button>
      )}
      {(way === 'phone' || (way === 'live' && ownCamera)) && (
        <FileButton accept="image/*" capture="environment" onChange={(file) => file && onStart(file)}>
          {(file) => (
            <Button {...file} {...button}>
              {t('camera.take')}
            </Button>
          )}
        </FileButton>
      )}
      <FileButton
        accept={photoFiles}
        multiple={many}
        onChange={(chosen) => {
          const files = [chosen].flat().filter((f) => f !== null)
          if (files.length > 0) onStart(files)
        }}
      >
        {(file) => (
          <Button {...file} {...button} variant={way === 'none' ? 'filled' : 'default'}>
            {t('photo.choose')}
          </Button>
        )}
      </FileButton>
    </>
  )
}

/** The big field with those buttons; with a mouse it also says that a photo can be dropped. */
export function PhotoField({ title, ...ways }: PhotoWaysProps & { title?: string }): ReactElement {
  const t = useText()
  return (
    <Stack className="photo-field" gap="xs">
      <Icon
        size={40}
        d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 9a4 4 0 1 0 0 8a4 4 0 0 0 0-8"
      />
      {title && (
        <Text fw={700} size="lg" ta="center">
          {title}
        </Text>
      )}
      <PhotoWays {...ways} />
      {useMouse() && <Text>{t('photo.orDrop')}</Text>}
    </Stack>
  )
}

/** On a phone both buttons in a bar over the bottom one, in reach of the thumb. */
export function PhotoBar({ onStart }: Pick<PhotoWaysProps, 'onStart'>): ReactElement {
  // the next screen can have its own bar there: it takes no second tap of a double tap
  useSecondTap(true)
  return (
    <Group className="action-bar" gap="xs" wrap="nowrap">
      <PhotoWays flex={1} many onStart={onStart} />
    </Group>
  )
}
