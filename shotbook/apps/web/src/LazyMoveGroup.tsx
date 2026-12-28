/** The move of a group to another session, whose code is loaded when it is first asked for. */
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { latePart } from './late.ts'
import type { MoveGroupProps } from './MoveGroup.tsx'
import { NotLoaded } from './ui.tsx'

const usePart = latePart(() => import('./MoveGroup.tsx'))

export function MoveGroup(props: MoveGroupProps): ReactElement | null {
  const t = useText()
  const part = usePart(true)
  if (part === 'failed')
    return (
      <Sheet title={t('group.move')} opened={props.opened} onClose={props.onClose}>
        <NotLoaded>{t('loading.failed')}</NotLoaded>
      </Sheet>
    )
  return part ? <part.MoveGroup {...props} /> : null
}
