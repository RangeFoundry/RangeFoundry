/** What a group is shot with, in one row that opens a sheet. */
import { useText } from '@rangefoundry/range-ui'
import { type Setup, withSetupAt } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { DetailsRow } from './SessionDetails.tsx'
import { SetupBar, type SetupBarProps } from './SetupBar.tsx'
import { useSetupMarks, useSetupText } from './setup-text.ts'

export function GroupSetup(props: SetupBarProps & Required<Pick<SetupBarProps, 'group'>>): ReactElement {
  const { group, suggested, from, change, hasDiscipline } = props
  const { disciplineId, ...others } = group
  const t = useText()
  const textOf = useSetupText()
  const shows = [
    t('setup.cartridge'),
    t('setup.face'),
    t('setup.distance'),
    ...(hasDiscipline || disciplineId === undefined ? [] : [t('setup.discipline')]),
  ]
  /** `setup` in a line, which says when the face is neither set nor suggested; nothing for an empty one. */
  const line = (setup: Setup) =>
    textOf(setup) && textOf(setup, suggested.faceId === undefined ? t('setup.noFace') : undefined)
  const value = line(hasDiscipline ? others : group)
  return (
    <DetailsRow
      label={shows.join(', ')}
      title={t('setup.label')}
      value={value}
      // the missing face is said once
      suggestion={value ? textOf(suggested) : line(suggested)}
      mark={useSetupMarks()({ suggested, from }, !value)}
      id="setup-row"
      // what is to be confirmed is shown in full
      twoLines={textOf(suggested) !== ''}
      onConfirm={() => change((s) => withSetupAt(s, group.id, suggested))}
    >
      <SetupBar {...props} column />
    </DetailsRow>
  )
}
