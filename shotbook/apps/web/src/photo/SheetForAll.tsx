/** What holds for all groups of a sheet, to set once. */
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { AmmunitionPicker } from '../AmmunitionPicker.tsx'
import { DistancePicker } from '../SetupBar.tsx'
import type { StepProps } from './SheetPoints.tsx'

/** The ammunition of all groups, but not where it is what they differ in, and their distance: suggested as for one group. */
export function ForAll({ session, group, kind, suggested, onChange, onDistance }: StepProps): ReactElement {
  const t = useText()
  const place = { session, group }
  return (
    <>
      {kind !== 'ammunition' && (
        <AmmunitionPicker
          place={place}
          label={t('sheet.ammunitionForAll')}
          opened={undefined}
          suggestion={suggested.ammunitionId}
          lot={suggested.lot}
          change={onChange}
        />
      )}
      <DistancePicker place={place} value={group.distance} suggestion={suggested.distance} onChange={onDistance} />
    </>
  )
}
