/** What the screen of a group shows only for the example target. */
import { Button, Group as Row, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { Group } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { PhotoDrop } from './PhotoDrop.tsx'
import { PhotoWays, useStartPhoto } from './PhotoWays.tsx'
import { useSetupText } from './setup-text.ts'

/** In place of the setup, which is given: what the target was shot with, and that it is drawn. */
export function ExampleTop({ group }: { group: Group }): ReactElement {
  const t = useText()
  const textOf = useSetupText()
  return (
    <div>
      <Text size="sm" fw={700}>
        {textOf(group)}
      </Text>
      <Text size="sm">{t('example.drawn')}</Text>
    </div>
  )
}

/** The way back, and a photo of one's own: under the target, or `inBar` over the bottom bar of a phone. */
export function AfterExample({ inBar = false, onDone }: { inBar?: boolean; onDone: () => void }): ReactElement {
  const t = useText()
  const start = useStartPhoto()
  return (
    <>
      <PhotoDrop many onPhotos={start} />
      <Row className={inBar ? 'action-bar' : ''} gap="xs" wrap="nowrap">
        {/* no wider than its word: beside it are up to two long ones */}
        <Button variant="default" flex="none" px="sm" onClick={onDone}>
          {t('done')}
        </Button>
        <PhotoWays flex={1} many onStart={start} />
      </Row>
    </>
  )
}
