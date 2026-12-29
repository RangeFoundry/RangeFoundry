/** What a group is shot with, in one row that opens a sheet. */
import { useText } from '@rangefoundry/range-ui'
import { type Setup, withSetupAt } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { DetailsRow } from './SessionDetails.tsx'
import { SetupBar, type SetupBarProps } from './SetupBar.tsx'
import { useSetupMarks } from './setup-marks.tsx'
import { useGroupLine } from './setup-text.ts'
import { useDistanceText, useFollows } from './stages.ts'

export function GroupSetup(
  props: SetupBarProps & Required<Pick<SetupBarProps, 'group'>> & { isSaved?: boolean },
): ReactElement {
  const { session, group, suggested, from, change, hasDiscipline, isSaved } = props
  const { disciplineId, ...others } = group
  const t = useText()
  const textOf = useGroupLine()
  // one line has no room to say that it is the one of the session
  const follows = useFollows()(session, group)
  const inWords = useDistanceText()(session, group)
  const ownDistance = follows ? undefined : inWords
  const shows = [
    t('setup.cartridge'),
    t('setup.face'),
    t('setup.distance'),
    ...(hasDiscipline || disciplineId === undefined ? [] : [t('setup.discipline')]),
    // nothing is missing without one
    ...((group.weaponId ?? suggested.weaponId) === undefined ? [] : [t('setup.weapon')]),
    ...((group.ammunitionId ?? suggested.ammunitionId) === undefined ? [] : [t('setup.ammunition')]),
  ]
  /** `setup` in a line, which says when the face is neither set nor suggested; nothing for an empty one. */
  const line = (setup: Setup, distance?: string) =>
    textOf(setup, undefined, distance) &&
    textOf(setup, suggested.faceId === undefined ? t('setup.noFace') : undefined, distance)
  const value = line(hasDiscipline ? others : group, ownDistance)
  return (
    <DetailsRow
      label={isSaved ? t('setup.label') : shows.join(', ')}
      title={t('setup.label')}
      value={value}
      // the missing face is said once
      suggestion={value ? textOf(suggested) : line(suggested)}
      mark={useSetupMarks()({ suggested, from }, !value)}
      id="setup-row"
      {...(isSaved && { empty: shows.join(', '), action: t('edit') })}
      // what is to be confirmed is shown in full
      twoLines={isSaved || textOf(suggested) !== '' || !follows}
      onConfirm={() => change((s) => withSetupAt(s, group.id, suggested))}
    >
      <SetupBar {...props} />
    </DetailsRow>
  )
}
