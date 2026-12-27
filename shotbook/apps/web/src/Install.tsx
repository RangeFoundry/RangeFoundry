/** The offers to install the app beside the button in the header: a box in Settings, and once a card over the sessions. */
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enInstall } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { AppIcon, useInstall } from './InstallButton.tsx'
import { endCard, useCardOver, useInstallWay } from './install-way.ts'

addEnglish(enInstall)

export function InstallSettings(): ReactElement | null {
  const t = useText()
  const { way, start, steps } = useInstall()
  if (!way) return null
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('install.title')}
      </Title>
      <Group justify="space-between" gap="xs">
        <Text size="sm">{t('install.gain')}</Text>
        <Button className="words-wrap" variant="light" onClick={start}>
          {t('install.action')}
        </Button>
      </Group>
      {steps}
    </Paper>
  )
}

/** Whether the card is over the sessions: once a group with shots is stored, until the user says "Not now" or installs. */
export function useInstallCard(): boolean {
  const way = useInstallWay()
  const over = useCardOver()
  const { file, holdsWork, notStored } = useBook()
  const hasShots = file.sessions.some((s) => s.groups.some((g) => g.shots.length > 0))
  return !over && way !== undefined && hasShots && holdsWork && !notStored
}

export function InstallCard(): ReactElement | null {
  const t = useText()
  const { way, start, steps } = useInstall()
  if (!useInstallCard()) return null
  return (
    <Paper withBorder p="sm" mb="md" role="note" aria-label={t('install.action')}>
      <Group gap="sm" align="flex-start">
        <AppIcon size={48} />
        {/* large text on a small phone goes under the icon */}
        <Stack gap="xs" flex="1 1 11rem" miw={0}>
          <Text>{t('install.gain')}</Text>
          {way === 'share-menu' && (
            <Text size="sm" c="dimmed">
              {t('install.safari')}
            </Text>
          )}
          <Group gap="xs">
            <Button className="words-wrap" onClick={start}>
              {t('install.action')}
            </Button>
            <Button
              className="words-wrap"
              variant="subtle"
              onClick={() => {
                focusTitle()
                endCard()
              }}
            >
              {t('install.notNow')}
            </Button>
          </Group>
        </Stack>
      </Group>
      {steps}
    </Paper>
  )
}
