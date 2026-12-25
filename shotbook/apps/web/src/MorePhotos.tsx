/** Another photo for the group on the screen, or one of the next target. */
import { Button, Group } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { TextKey } from '@rangefoundry/shotbook-texts'
import { type ComponentProps, type ReactElement, useState } from 'react'
import { PhotoDrop } from './PhotoDrop.tsx'
import { PhotoField, PhotoWays } from './PhotoWays.tsx'
import { Icon, wrapping } from './ui.tsx'

type OnStart = ComponentProps<typeof PhotoWays>['onStart']

/** A button that opens the ways to a photo. */
function PhotoButton(props: {
  label: Extract<TextKey, 'group.newPhoto' | 'group.nextTarget'>
  variant: 'filled' | 'default'
  onStart: OnStart
}): ReactElement {
  const { label, variant, onStart } = props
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
        <PhotoDrop onPhoto={start} />
        <PhotoField onStart={start} />
      </Sheet>
    </>
  )
}

/** Under the target: an empty group has the ways to its photo there. A photo dropped on the page is of the next target, or of the empty group. */
export function MorePhotos(props: { isEmpty: boolean; onNew: OnStart; onNext: OnStart }): ReactElement {
  const { isEmpty, onNew, onNext } = props
  return (
    <>
      <PhotoDrop onPhoto={isEmpty ? onNew : onNext} />
      <Group gap="xs">
        {isEmpty ? (
          <PhotoWays flex={1} onStart={onNew} />
        ) : (
          <>
            <PhotoButton label="group.newPhoto" variant="default" onStart={onNew} />
            <PhotoButton label="group.nextTarget" variant="filled" onStart={onNext} />
          </>
        )}
      </Group>
    </>
  )
}
