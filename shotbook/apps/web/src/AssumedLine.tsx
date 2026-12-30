/** What a score rests on that nobody said, in one line, with the way to say it. */
import { Group, Text } from '@mantine/core'
import { type ChoiceSection, type Display, shownTo, unbroken, useText } from '@rangefoundry/range-ui'
import type { Session, SetupChange, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Assumed } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { CartridgePicker } from './CartridgePicker.tsx'
import { DisciplinePicker } from './SetupBar.tsx'
import { useSettings } from './settings.tsx'

/** The size of a hole as shooters name it: "9 mm", "5.6 mm". */
export function holeText(display: Display, m: number): string {
  if (display.units.length.symbol !== 'mm') return shownTo('length', display, m, 2)
  const tenths = Math.round(m * 10_000)
  return shownTo('length', display, tenths / 10_000, tenths % 10 === 0 ? 0 : 1)
}

const wordsOf = ({ hole, fromPhoto, byEdge }: Assumed, display: Display, t: Translate): string =>
  [
    hole !== undefined &&
      t(fromPhoto ? 'score.photoHole' : 'score.assumedHole', { size: unbroken(holeText(display, hole)) }),
    byEdge && t('score.byEdge'),
  ]
    .filter(Boolean)
    .join(' · ')

/** Says what of the score of `group` is `assumed`; Change opens the cartridges, or where only the rule is assumed the disciplines. */
export function AssumedLine(props: {
  assumed: Assumed
  session: Session
  group: ShotGroup
  /** The cartridges to list first. */
  top?: ChoiceSection | undefined
  onSet: (values: SetupChange) => void
}): ReactElement {
  const { assumed, session, group, top, onSet } = props
  const t = useText()
  const { display } = useSettings()
  const shared = { place: { session, group }, action: t('photo.changeValues') }
  return (
    <Group className="assumed-line" gap="0 xs" wrap="nowrap">
      <Text span size="sm" lh={1.3}>
        {wordsOf(assumed, display, t)}
      </Text>
      {assumed.hole === undefined ? (
        <DisciplinePicker {...shared} value={group.disciplineId} onChange={(id) => onSet({ disciplineId: id })} />
      ) : (
        <CartridgePicker
          {...shared}
          value={group.cartridgeId}
          top={top}
          onChange={(id) => onSet({ cartridgeId: id })}
        />
      )}
    </Group>
  )
}
