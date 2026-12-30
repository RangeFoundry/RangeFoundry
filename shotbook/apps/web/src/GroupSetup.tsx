/** What a group is shot with, in one row that opens a sheet. */
import { colon, useText } from '@rangefoundry/range-ui'
import { type Setup, withSetupAt } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { DetailsRow } from './DetailsRow.tsx'
import { SetupBar, type SetupBarProps } from './SetupBar.tsx'
import { useSetupMarks } from './setup-marks.tsx'
import { useGroupLine } from './setup-text.ts'
import { useDistanceText, useFollows } from './stages.ts'

export function GroupSetup(props: SetupBarProps & Required<Pick<SetupBarProps, 'group'>>): ReactElement {
  const { session, group, suggested, from, change } = props
  const t = useText()
  const textOf = useGroupLine()
  // one line has no room to say that it is the one of the session
  const follows = useFollows()(session, group)
  const inWords = useDistanceText()(session, group)
  const ownDistance = follows ? undefined : inWords
  const missing = [
    ...((group.distance ?? inWords) === undefined ? [t('setup.distance')] : []),
    ...(group.cartridgeId === undefined ? [t('setup.cartridge')] : []),
    ...(group.weaponId === undefined ? [t('setup.weapon')] : []),
    ...(group.disciplineId === undefined ? [t('setup.discipline')] : []),
  ].join(', ')
  /** `setup` in a line, which says when the face is neither set nor suggested; nothing for an empty one. */
  const line = (setup: Setup, distance?: string) =>
    textOf(setup, undefined, distance) &&
    textOf(setup, suggested.faceId === undefined ? t('setup.noFace') : undefined, distance)
  const value = line(group, ownDistance)
  return (
    <DetailsRow
      label={value && missing ? `${t('setup.statistics')}${colon(t)}${missing}` : t('setup.statistics')}
      title={t('setup.statistics')}
      value={value}
      // the missing face is said once
      suggestion={value ? textOf(suggested) : line(suggested)}
      mark={useSetupMarks()({ suggested, from }, !value)}
      id="setup-row"
      empty={missing}
      action={t('edit')}
      twoLines
      onConfirm={() => change((s) => withSetupAt(s, group.id, suggested))}
    >
      <SetupBar {...props} />
    </DetailsRow>
  )
}
