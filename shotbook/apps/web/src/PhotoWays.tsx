/** The ways to a photo of a target: from the camera, or one already taken. */
import { Button, type ButtonProps, FileButton, Group, Stack, Text } from '@mantine/core'
import { useSecondTap, useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { askOrientation, noteSeen, photoFiles, useCameraWay, useMouse } from './photo/camera.ts'
import { Icon, wrapping } from './ui.tsx'
import { type Start as AnyStart, unsavedIn, useOpenUnsaved } from './unsaved.ts'

/** A photo, or the live camera to open. */
type Start = Exclude<AnyStart, 'shared'>

/** Goes on with a photo, or the live camera, on the screen of a new group: in `session`, else in one of today. */
export function useStartPhoto(session?: string): (start: Start) => void {
  const t = useText()
  const { file } = useBook()
  const open = useOpenUnsaved()
  return (start) => open(unsavedIn(file, start, (n) => t('group.defaultName', { n }), session))
}

interface PhotoWaysProps extends Pick<ButtonProps, 'disabled' | 'flex'> {
  onStart: (start: Start) => void
  /** The live camera did not open: the phone's own takes the photo. */
  ownCamera?: boolean
}

/** Take photo and Choose photo; with a mouse, or without a camera, only the second. */
export function PhotoWays({ onStart, ownCamera = false, ...look }: PhotoWaysProps): ReactElement {
  const t = useText()
  const mouse = useMouse()
  const cameraWay = useCameraWay()
  const way = mouse ? 'none' : cameraWay
  const button = { ...wrapping, px: 8, ...look } as const
  const onFile = (file: File | null) => file && onStart(file)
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
        <FileButton accept="image/*" capture="environment" onChange={onFile}>
          {(file) => (
            <Button {...file} {...button}>
              {t('camera.take')}
            </Button>
          )}
        </FileButton>
      )}
      <FileButton accept={photoFiles} onChange={onFile}>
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
    <>
      {/* room for the bar under the last card */}
      <div className="action-bar-room" />
      <Group className="action-bar" gap="xs" wrap="nowrap">
        <PhotoWays flex={1} onStart={onStart} />
      </Group>
    </>
  )
}
