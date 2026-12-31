/** Asks whether a shot is missing where a target has one or two fewer than all others of its session; nothing waits for the answer. */
import { Button, Group } from '@mantine/core'
import { tornHole } from '@rangefoundry/photo-marks'
import { useText } from '@rangefoundry/range-ui'
import { inGroup, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import { fewerShots } from '@rangefoundry/session-stats'
import { type MouseEvent, type ReactElement, type RefObject, useEffect, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'

/** The groups whose number of shots the user has called right, or saved with the question in view: they are not asked about again until the app loads again. */
const right = new Set<string>()

export interface Fewer {
  /** The question. */
  says: string
  /** How many shots there are. */
  here: number
  /** How many more the others have. */
  missing: number
  /** They may have gone through a torn hole. */
  isTorn: boolean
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
  const missing = others - here
  const holes = group.shots.map(({ x, y, holeDiameter = hole }) => ({ x, y, d: holeDiameter ?? 0 }))
  const isTorn = tornHole(holes) !== undefined
  return {
    says: t(isTorn ? 'fewer.torn' : 'fewer.ask', { n: missing, here, others }),
    here,
    missing,
    isTorn,
    onRight: () => {
      right.add(group.id)
      setRight(group.id)
    },
  }
}

/** What an open photo tells the one that saves it: what to do as its shots are saved. */
export type AtSave = RefObject<(() => void) | undefined>

/**
 * Saving the photo `of` once its question was in view calls the number right: the saved target does not ask the same
 * again. Gives what to call before a press that saves, as the page may have been scrolled.
 */
export function useSavedAsRight(
  fewer: Fewer | undefined,
  { of, isInView, atSaveRef }: { of: string; isInView: () => boolean; atSaveRef: AtSave },
): () => void {
  const seen = useRef<string>(undefined)
  const look = () => {
    const question = fewer && `${of} ${fewer.says}`
    if (question && isInView()) seen.current = question
    atSaveRef.current = question && seen.current === question ? fewer.onRight : undefined
  }
  // no list of what it goes by: whatever is drawn may move the question
  useEffect(look)
  return look
}

/** The answers: to mark the hole, or yes where it is a torn one, to count a miss, or that nothing is missing. */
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
        {t(fewer.isTorn ? 'fewer.yes' : 'fewer.mark')}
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
