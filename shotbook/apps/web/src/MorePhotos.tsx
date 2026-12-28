/** The ways to go on from a saved target: a photo of the next one or the session, another photo for this one, and the first photo of an empty group. */
import { Button, Group, Stack } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { TextKey } from '@rangefoundry/shotbook-texts'
import { type ComponentProps, type ReactElement, type ReactNode, useState } from 'react'
import { PhotoDrop } from './PhotoDrop.tsx'
import { PhotoField, PhotoWays } from './PhotoWays.tsx'
import { ButtonLink, wrapping } from './ui.tsx'
import type { Start } from './unsaved.ts'

type OnStart = ComponentProps<typeof PhotoWays>['onStart']

/** The one photo a group takes. */
const oneOf =
  (onNew: (start: Start) => void): OnStart =>
  (start) => {
    const [one] = [start].flat()
    if (one) onNew(one)
  }

/** The ways to a photo, in a sheet. */
function PhotoSheet(props: {
  label: Extract<TextKey, 'group.newPhoto' | 'group.nextTarget'>
  many?: boolean
  /** What the photo takes the place of. */
  says?: ReactNode
  onStart: OnStart
  opened: boolean
  onClose: () => void
}): ReactElement {
  const { label, many = false, says, onStart, opened, onClose } = props
  const t = useText()
  const start: OnStart = (photo) => {
    onClose()
    onStart(photo)
  }
  return (
    <Sheet title={t(label)} opened={opened} onClose={onClose}>
      <PhotoDrop many={many} onPhotos={start} />
      <Stack gap="sm">
        {says}
        <PhotoField many={many} onStart={start} />
      </Stack>
    </Sheet>
  )
}

/** Another photo for the group, which has one. */
export const NewPhoto = ({
  onNew,
  ...sheet
}: {
  says: ReactNode
  onNew: (start: Start) => void
  opened: boolean
  onClose: () => void
}): ReactElement => <PhotoSheet {...sheet} label="group.newPhoto" onStart={oneOf(onNew)} />

/** An empty group has the ways to its photo under the target. */
export function FirstPhoto({ onNew }: { onNew: (start: Start) => void }): ReactElement {
  const onStart = oneOf(onNew)
  return (
    <>
      <PhotoDrop onPhotos={onStart} />
      <Group gap="xs">
        <PhotoWays flex={1} onStart={onStart} />
      </Group>
    </>
  )
}

/** The way to the session, and the next target. */
export function NextSteps({ sessionId, onNext }: { sessionId: string; onNext: OnStart }): ReactElement {
  const t = useText()
  const [open, setOpen] = useState(false)
  return (
    <>
      <ButtonLink
        {...wrapping}
        variant="default"
        px="sm"
        to="/sessions/$sessionId"
        params={{ sessionId }}
        // the page of a group is not that of its session
        activeOptions={{ exact: true }}
      >
        {t('group.toSession')}
      </ButtonLink>
      <Button {...wrapping} px="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t('group.nextTarget')}
      </Button>
      <PhotoSheet label="group.nextTarget" many onStart={onNext} opened={open} onClose={() => setOpen(false)} />
    </>
  )
}
