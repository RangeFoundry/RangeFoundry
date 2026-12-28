/** The velocities of a group: a row that opens them in a sheet, from a chronograph file or typed. */
import { Text } from '@mantine/core'
import { shown, shownTo, useText, VelocityTable } from '@rangefoundry/range-ui'
import { type Group, type Reading, withVelocities } from '@rangefoundry/session-model'
import type { GroupStats } from '@rangefoundry/session-stats'
import type { ReactElement, ReactNode } from 'react'
import { EntryList, usePicked } from './EntryList.tsx'
import { DetailsRow } from './SessionDetails.tsx'
import { useSettings } from './settings.tsx'
import type { Change } from './undo.tsx'
import { useVelocityEntry } from './VelocityEntry.tsx'
import { VelocityImport } from './VelocityImport.tsx'

const adding = (added: readonly Reading[]) => (g: Group) => withVelocities(g, [...(g.velocities ?? []), ...added])

/** How many count, their mean and their spread; while none does, how many there are. */
function useLine(velocities: readonly Reading[], { velocity: v }: GroupStats): string {
  const t = useText()
  const { display } = useSettings()
  if (velocities.length === 0) return ''
  if (!v) return t('count.velocities', { n: velocities.length })
  const mean = shown('velocity', display, v.mean)
  if (v.standardDeviation === undefined) return `${t('count.velocities', { n: v.count })} · ${mean}`
  const sd = shownTo('velocity', display, v.standardDeviation, 1)
  return t('velocities.line', { n: v.count, mean, sd })
}

export function Velocities(props: {
  group: Group
  stats: GroupStats
  edit: Change<Group>
  /** What was just done, which the sheet would else cover. */
  notice: ReactNode
}): ReactElement {
  const { group, stats, edit, notice } = props
  const t = useText()
  const { display } = useSettings()
  const { velocities = [] } = group
  const picking = usePicked(velocities)
  const { field, finish, isWaiting } = useVelocityEntry(display, (added) => edit(adding(added)))
  return (
    <DetailsRow
      label={t('velocities.title')}
      value={useLine(velocities, stats)}
      empty={t('velocities.add')}
      onClosing={finish}
      note={isWaiting ? t('velocities.doneAdds') : ''}
    >
      <VelocityImport
        group={group}
        onAdd={(added, focus) =>
          edit(adding(added), {
            done: { text: t('import.added', { n: added.length }), action: t('undo.import'), focus },
          })
        }
      />
      {field}
      {notice}
      <EntryList
        title={t('velocities.title')}
        kind="velocity"
        list={velocities}
        onChange={(list, kind) => edit((g) => withVelocities(g, list), kind)}
        picking={picking}
      >
        {velocities.length > 0 ? (
          <VelocityTable velocities={velocities} display={display} onEdit={(index) => picking.pick(index)} />
        ) : (
          <Text c="dimmed">{t('velocities.none')}</Text>
        )}
      </EntryList>
    </DetailsRow>
  )
}
