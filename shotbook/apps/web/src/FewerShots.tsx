/** Asks whether a shot is missing where a target has one or two fewer than all others of its session; nothing waits for the answer. */
import { Button, Group } from '@mantine/core'
import { tornHole } from '@rangefoundry/photo-marks'
import { useText } from '@rangefoundry/range-ui'
import { inGroup, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import { fewerShots } from '@rangefoundry/session-stats'
import { type MouseEvent, type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'

/** The groups whose number of shots the user has called right: they are not asked about again until the app loads again. */
const right = new Set<string>()

export interface Fewer {
  /** The question. */
  says: string
  /** How many shots there are. */
  here: number
  /** The user says that these are all. */
  onRight: () => void
}

/** The question for the `group` of `session` as it is on the screen; `hole`: the diameter of the holes that do not say their own, m. */
export function useFewer(
  session: Session,
  { group, hole }: { group?: ShotGroup | undefined; hole?: number | undefined } = {},
): Fewer | undefined {
  const t = useText()
  const { file } = useBook()
  const records = useScoring()
  const [, setRight] = useState<string>()
  // without the disciplines nobody knows whether the programme is complete
  if (!group || right.has(group.id) || !records.faces || !records.disciplines) return undefined
  const fewer = fewerShots(
    file,
    inGroup(session, group.id, () => group),
    group.id,
    records,
  )
  if (!fewer) return undefined
  const { here, others } = fewer
  const holes = group.shots.map(({ x, y, holeDiameter = hole }) => ({ x, y, d: holeDiameter ?? 0 }))
  return {
    says: t(tornHole(holes) ? 'fewer.torn' : 'fewer.ask', { n: others - here, here, others }),
    here,
    onRight: () => {
      right.add(group.id)
      setRight(group.id)
    },
  }
}

/** The answers: to mark the hole, to count a miss, or that nothing is missing. */
export function FewerAnswers(props: {
  fewer: Fewer
  onMark: (e: MouseEvent) => void
  onMiss: (e: MouseEvent) => void
  onRight: (e: MouseEvent) => void
}): ReactElement {
  const { fewer, onMark, onMiss, onRight } = props
  const t = useText()
  return (
    <Group className="fewer-answers" gap={6}>
      <Button data-once variant="default" onClick={onMark}>
        {t('fewer.mark')}
      </Button>
      <Button data-once variant="default" onClick={onMiss}>
        {t('fewer.missed')}
      </Button>
      <Button data-once variant="default" onClick={onRight}>
        {t('fewer.right', { n: fewer.here })}
      </Button>
    </Group>
  )
}
