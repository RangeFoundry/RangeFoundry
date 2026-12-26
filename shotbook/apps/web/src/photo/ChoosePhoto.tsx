/** Where a photo comes from, the first or another one, and what becomes of it. */
import { Alert, Box, Group, Loader, Stack, Text, VisuallyHidden } from '@mantine/core'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { Sheet, useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { PhotoField } from '../PhotoWays.tsx'
import type { CameraFailure } from './camera.ts'
import { LiveCamera } from './LiveCamera.tsx'
import type { PhotoState } from './use-photo.ts'
import { downloadText, useSlow } from './Veil.tsx'

/** Takes a photo: one there already, or one just taken. */
export type OnPhoto = (photo: File, isTaken?: boolean) => void

/** The field with the ways to a photo; the live camera opens over it. */
export function ChoosePhoto(props: {
  face: TargetFace | undefined
  disabled: boolean
  /** Opens the live camera without a tap. */
  camera: boolean
  onPhoto: OnPhoto
}): ReactElement {
  const { face, disabled, camera, onPhoto } = props
  const t = useText()
  const [open, setOpen] = useState(camera)
  const [failed, setFailed] = useState<CameraFailure>()
  const close = () => setOpen(false)
  return (
    <>
      {failed && (
        <Text size="sm" role="status">
          {t(failed)} {t('camera.ownCamera')}
        </Text>
      )}
      <PhotoField
        disabled={disabled}
        ownCamera={failed !== undefined}
        onStart={(start) => {
          if (start === 'camera') setOpen(true)
          else if (start instanceof File) onPhoto(start, true)
          else if (start[0]) onPhoto(start[0])
        }}
      />
      {open && (
        <LiveCamera
          face={face}
          onClose={close}
          onFail={(why) => {
            close()
            setFailed(why)
          }}
          onPhoto={(photo) => {
            close()
            onPhoto(photo, true)
          }}
        />
      )}
    </>
  )
}

/** The window for another photo in place of the open one. */
export function ChangePhoto(props: {
  face: TargetFace | undefined
  opened: boolean
  onClose: () => void
  onPhoto: OnPhoto
}): ReactElement {
  const { face, opened, onClose, onPhoto } = props
  const t = useText()
  const change: OnPhoto = (photo, isTaken) => {
    onClose()
    onPhoto(photo, isTaken)
  }
  return (
    <Sheet title={t('photo.change')} opened={opened} onClose={onClose}>
      <Stack gap="sm" pb="md">
        <PhotoDrop onPhotos={([photo]) => photo && change(photo)} />
        <ChoosePhoto face={face} disabled={false} camera={false} onPhoto={change} />
      </Stack>
    </Sheet>
  )
}

/** What is running, and what went wrong; `brief`: in one line, as the sign on the photo has the rest. */
export function Status({ p, brief = false }: { p: PhotoState; brief?: boolean }): ReactElement {
  const t = useText()
  const slow = useSlow(p.busy !== undefined)
  return (
    <Box>
      <Box aria-live="polite">
        {p.busy && (
          <Group gap="xs" wrap="nowrap">
            <Loader size="sm" aria-hidden="true" />
            <Text size="sm">{t(p.busy === 'opening' ? 'photo.opening' : 'photo.searching')}</Text>
          </Group>
        )}
        {slow &&
          (brief ? <VisuallyHidden>{t('photo.slow')}</VisuallyHidden> : <Text size="sm">{t('photo.slow')}</Text>)}
        {p.error && (
          <Alert color="red" variant="outline" p="xs">
            {p.error}
          </Alert>
        )}
      </Box>
      {/* outside the live area, which would read out every step */}
      {!brief && p.model.downloaded !== undefined && (
        <Text size="sm" c="dimmed">
          {downloadText(t, p.model.downloaded)}
        </Text>
      )}
    </Box>
  )
}
