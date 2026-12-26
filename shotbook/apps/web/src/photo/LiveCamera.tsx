/** The live camera, after a note about it the first time. */
import { Button, Group, Modal, Text } from '@mantine/core'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { useText, useWindow } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import { offersSharing } from '../share/index.ts'
import { Camera } from './Camera.tsx'
import { askOrientation, type CameraFailure, noteSeen, setNoteSeen } from './camera.ts'

/** Shown once, before the browser asks for the camera. */
function CameraNote({ onContinue, onClose }: { onContinue: () => void; onClose: () => void }): ReactElement {
  const t = useText()
  const { zIndex } = useWindow(true, onClose)
  return (
    <Modal
      opened
      zIndex={zIndex}
      onClose={onClose}
      title={t('camera.title')}
      centered
      closeButtonProps={{ 'aria-label': t('close') }}
    >
      <Text mb="sm">
        {t('camera.note')} {offersSharing && t('share.only')}
      </Text>
      <Text size="sm" c="dimmed" mb="md">
        {t('camera.motion')}
      </Text>
      <Group justify="flex-end" gap="xs">
        <Button variant="default" onClick={onClose}>
          {t('cancel')}
        </Button>
        <Button onClick={onContinue}>{t('continue')}</Button>
      </Group>
    </Modal>
  )
}

export function LiveCamera(props: {
  face: TargetFace | undefined
  onClose: () => void
  onFail: (why: CameraFailure) => void
  onPhoto: (photo: File) => void
}): ReactElement {
  const { onClose } = props
  const [seen, setSeen] = useState(noteSeen)
  const goOn = async () => {
    setNoteSeen()
    // iOS answers only in a tap; one question of the browser at a time
    await askOrientation()
    setSeen(true)
  }
  return seen ? <Camera {...props} /> : <CameraNote onContinue={() => void goOn()} onClose={onClose} />
}
