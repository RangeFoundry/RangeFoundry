/** The number of shots on the target, beside the count of the marks: the user gives it, and it is trusted. */
import { Anchor, Button, Group, NumberInput, Stack } from '@mantine/core'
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

/** Asks for the number, or shows the count in `children`, to change it. */
export function ShotCount({ p, children }: { p: PhotoState; children: ReactNode }): ReactElement {
  const t = useText()
  const [opened, setOpened] = useState(false)
  const [own, setOwn] = useState<number>()
  const { shots, suggestedShots: suggested } = p
  const give = (n: number | undefined) => {
    p.setShots(n)
    setOpened(false)
  }
  return (
    <>
      <Anchor
        component="button"
        type="button"
        className="photo-check-count"
        inherit
        fw={700}
        aria-haspopup="dialog"
        onClick={() => {
          setOwn(shots)
          setOpened(true)
        }}
      >
        {children || t('photo.howMany')}
      </Anchor>
      <Sheet title={t('photo.howMany')} opened={opened} onClose={() => setOpened(false)}>
        <Stack gap="sm">
          {suggested !== undefined && (
            <Button variant="light" onClick={() => give(suggested)}>
              {t('setup.suggestion')}: {t('count.shots', { n: suggested })}
            </Button>
          )}
          <Group gap="xs" grow preventGrowOverflow={false}>
            {common.map((n) => (
              <Button key={n} variant="default" px="xs" aria-pressed={n === shots} onClick={() => give(n)}>
                {n}
              </Button>
            ))}
          </Group>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              give(own)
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
        </Stack>
      </Sheet>
    </>
  )
}
