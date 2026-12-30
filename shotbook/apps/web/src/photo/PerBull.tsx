/** A face with several bulls: one group of all shots, or with one tap a group for each bull. */
import { Button, Group, Text, UnstyledButton } from '@mantine/core'
import { counted, noAims, onBullPoints } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { disciplinesIn, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import type { SheetProps } from './SheetKind.tsx'
import type { PhotoState } from './use-photo.ts'

/** What the check of one group says of its bulls: the way to a group for each of the `n`, or that a discipline has put them back to one. */
export type BullsNote = { n: number; split: () => void } | 'back'

/** The bulls that can have a group each: those of the face on the photo, with every shot on one of them. */
export function bullsOn(
  { scale, byHand, marking }: PhotoState,
  group: ShotGroup,
  faces: readonly TargetFace[] | undefined,
): TargetFace['bulls'] {
  const face = scale?.face
  if (!face || face.bullUnknown || byHand) return undefined
  // a face just changed is searched for first; a miss is on no bull, and would be lost
  if ((group.faceId ?? face.id) !== face.id || (group.misses ?? 0) + marking.misses !== 0) return undefined
  const bulls = findById(faces ?? [], face.id)?.bulls
  return bulls && bulls.length > 1 ? bulls : undefined
}

/** How many of the `bulls` have shots. */
export const usedBulls = ({ scale, marking }: PhotoState, bulls: TargetFace['bulls']): number =>
  scale ? onBullPoints({ ...noAims, bulls }, counted(marking.marks), scale).points.length : 0

/** Whether the shots of a match may be on the bulls, which count together. */
export const hasDiscipline = (session: Session): boolean =>
  session.disciplineId !== undefined || disciplinesIn(session).length > 0

/** Says that all bulls are one group, and offers one for each. */
export function PerBull({ note, onSplit }: { note: BullsNote | undefined; onSplit: () => void }): ReactElement | null {
  const t = useText()
  if (!note) return null
  if (note === 'back')
    return (
      <Text size="sm" role="status">
        {t('sheet.bulls.back')}
      </Text>
    )
  return (
    <Group className="per-bull" gap="xs" wrap="nowrap" justify="space-between">
      <Text size="sm" lh={1.3}>
        <b>{t('sheet.bulls', { n: note.n })}</b> · {t('sheet.bulls.text')}
      </Text>
      <UnstyledButton
        data-once
        className="per-bull-link"
        onClick={() => {
          onSplit()
          note.split()
        }}
      >
        {t('sheet.bulls.split')}
      </UnstyledButton>
    </Group>
  )
}

const tests = ['ladder', 'ammunition'] as const

/** What the groups on the bulls are, where that is a test, and the way back to one group. */
export function PerBullKind({ kind, onKind }: SheetProps): ReactElement {
  const t = useText()
  return (
    <Group gap={6}>
      {tests.map((test) => (
        <Button
          key={test}
          variant="default"
          px="sm"
          aria-pressed={kind === test}
          onClick={() => onKind(kind === test ? 'several' : test)}
        >
          {t(`sheet.${test}`)}
        </Button>
      ))}
      <Button data-once variant="subtle" px={6} onClick={() => onKind('one')}>
        {t('sheet.bulls.one')}
      </Button>
    </Group>
  )
}
