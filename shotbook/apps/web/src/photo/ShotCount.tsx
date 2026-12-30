/** The number of shots on the target, beside the count of the marks: the user gives it, and it is trusted. */
import { Anchor, Button, Group, NumberInput, Stack, Text } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import type { Group as ShotGroup } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import type { PhotoState } from './use-photo.ts'

/** The series most disciplines have. */
const common = [5, 10, 15, 20]

/** How many shots missed the paper: those the group has, and those marked on the photo. */
export const missesOf = ({ marking }: PhotoState, { misses = 0 }: ShotGroup): number =>
  Math.max(0, misses + marking.misses)

/** How many shots still have no mark and are no misses; none while a mark waits for a yes, as it may be one of them. */
export const missingShots = (p: PhotoState, group: ShotGroup): number => {
  const { marks, ofShots } = p.marking
  if (ofShots || marks.some((m) => m.look === 'unsure')) return 0
  return Math.max(0, (p.shots ?? 0) - missesOf(p, group) - marks.length)
}

/** The question for the number of shots, with any number to type. */
export function ShotSheet(props: {
  title?: string
  shots: number | undefined
  suggested?: number | undefined
  opened: boolean
  onGive: (n: number | undefined) => void
  onClose: () => void
  /** Stands above the numbers. */
  children?: ReactNode
}): ReactElement {
  const { shots, suggested, opened, onGive, onClose } = props
  const t = useText()
  const { title = t('photo.howMany') } = props
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="sm">
        {props.children}
        {suggested !== undefined && (
          <Button variant="light" onClick={() => onGive(suggested)}>
            {t('setup.suggestion')}: {t('count.shots', { n: suggested })}
          </Button>
        )}
        <Group gap="xs" grow preventGrowOverflow={false}>
          {common.map((n) => (
            <Button key={n} variant="default" px="xs" aria-pressed={n === shots} onClick={() => onGive(n)}>
              {n}
            </Button>
          ))}
        </Group>
        <OwnNumber shots={shots} onGive={onGive} />
      </Stack>
    </Sheet>
  )
}

function OwnNumber({ shots, onGive }: { shots: number | undefined; onGive: (n: number | undefined) => void }) {
  const t = useText()
  const [own, setOwn] = useState(shots)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onGive(own)
      }}
    >
      <Group gap="xs" align="flex-end">
        <NumberInput
          flex={1}
          label={t('photo.shots')}
          allowDecimal={false}
          allowNegative={false}
          hideControls
          inputMode="numeric"
          value={own ?? ''}
          onChange={(n) => setOwn(Number(n) || undefined)}
        />
        <Button type="submit">{t('photo.done')}</Button>
      </Group>
    </form>
  )
}

/** The way to a shot that has no mark, or to the number of shots: a button, or the count in `children`, to change it. */
export function ShotCount({
  p,
  missedBy,
  onMiss,
  onMark,
  children,
}: {
  p: PhotoState
  /** The group that all of them count as misses of, as none hit the target. */
  missedBy?: ShotGroup | undefined
  /** Counts one more as a miss; none where nothing scores. */
  onMiss?: (() => void) | undefined
  /** The user wants to mark a hole on the photo. */
  onMark?: (() => void) | undefined
  children?: ReactNode
}): ReactElement {
  const t = useText()
  const [opened, setOpened] = useState(false)
  const open = () => setOpened(true)
  const close = () => setOpened(false)
  const give = (n: number | undefined) => {
    // first: the number brings marks to check up to it
    if (missedBy) p.edit({ do: 'miss', by: n === undefined ? -p.marking.misses : n - missesOf(p, missedBy), all: true })
    p.setShots(n)
    close()
  }
  return (
    <>
      {children ? (
        <Anchor
          component="button"
          type="button"
          className="photo-check-count"
          inherit
          fw={700}
          aria-haspopup="dialog"
          onClick={open}
        >
          {children}
        </Anchor>
      ) : (
        <Button variant="default" aria-haspopup="dialog" onClick={open}>
          {t('photo.oneMissing')}
        </Button>
      )}
      <ShotSheet
        title={t(children ? 'photo.howMany' : 'photo.oneMissing')}
        shots={p.shots}
        suggested={p.suggestedShots}
        opened={opened}
        onGive={give}
        onClose={close}
      >
        {!children && (
          <>
            <Button
              variant="default"
              onClick={() => {
                onMark?.()
                close()
              }}
            >
              {t('photo.oneMissing.hole')}
            </Button>
            {onMiss && (
              <Button
                variant="default"
                onClick={() => {
                  onMiss()
                  close()
                }}
              >
                {t('score.miss')}
              </Button>
            )}
            <Text fw={700}>{t('photo.howMany')}</Text>
          </>
        )}
      </ShotSheet>
    </>
  )
}
