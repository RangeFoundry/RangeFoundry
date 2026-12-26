/** Another photo for the group on the screen, or one of the next target. */
import { Button, Group, Stack } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { TextKey } from '@rangefoundry/shotbook-texts'
import { type ComponentProps, type ReactElement, type ReactNode, useState } from 'react'
import { PhotoDrop } from './PhotoDrop.tsx'
import { PhotoField, PhotoWays } from './PhotoWays.tsx'
import { Icon, wrapping } from './ui.tsx'
import type { Start } from './unsaved.ts'

type OnStart = ComponentProps<typeof PhotoWays>['onStart']

/** A button that opens the ways to a photo. */
function PhotoButton(props: {
  label: Extract<TextKey, 'group.newPhoto' | 'group.nextTarget'>
  variant: 'filled' | 'default'
  many?: boolean
  /** What the photo takes the place of. */
  says?: ReactNode
  onStart: OnStart
}): ReactElement {
  const { label, variant, many = false, says, onStart } = props
  const t = useText()
  const [open, setOpen] = useState(false)
  const start: OnStart = (photo) => {
    setOpen(false)
    onStart(photo)
  }
  return (
    <>
      <Button
        {...wrapping}
        flex={1}
        miw="min-content"
        px="xs"
        variant={variant}
        aria-haspopup="dialog"
        leftSection={
          <Icon
            size={20}
            d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 9a4 4 0 1 0 0 8a4 4 0 0 0 0-8"
          />
        }
        onClick={() => setOpen(true)}
      >
        {t(label)}
      </Button>
      <Sheet title={t(label)} opened={open} onClose={() => setOpen(false)}>
        <PhotoDrop many={many} onPhotos={start} />
        <Stack gap="sm">
          {says}
          <PhotoField many={many} onStart={start} />
        </Stack>
      </Sheet>
    </>
  )
}

/** Under the target: an empty group has the ways to its photo there. A photo dropped on the page is of the next target, or of the empty group. A group has one photo. */
export function MorePhotos(props: {
  isEmpty: boolean
  /** What a new photo takes the place of. */
  replaces: ReactNode
  onNew: (start: Start) => void
  onNext: OnStart
}): ReactElement {
  const { isEmpty, onNext } = props
  const onNew: OnStart = (start) => {
    const [one] = [start].flat()
    if (one) props.onNew(one)
  }
  return (
    <>
      <PhotoDrop many={!isEmpty} onPhotos={isEmpty ? onNew : onNext} />
      <Group gap="xs">
        {isEmpty ? (
          <PhotoWays flex={1} onStart={onNew} />
        ) : (
          <>
            <PhotoButton label="group.newPhoto" variant="default" says={props.replaces} onStart={onNew} />
            <PhotoButton label="group.nextTarget" variant="filled" many onStart={onNext} />
          </>
        )}
      </Group>
    </>
  )
}
