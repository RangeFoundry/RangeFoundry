/** The offers to install the app: in Settings, and once on the sessions screen. */
import { Box, Button, Group, Paper, Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { type InstallWay, install, isHomeScreenApp, useInstallWay } from './install-way.ts'
import { readStored, writeStored } from './stored.ts'

const seenKey = 'shotbook.install-hint'
const markSeen = () => writeStored(seenKey, 'seen')

function InstallText({ way }: { way: InstallWay }): ReactElement {
  const t = useText()
  return <Text size="sm">{t(way === 'dialog' ? 'install.dialog' : 'install.shareMenu')}</Text>
}

function InstallButton(): ReactElement {
  const t = useText()
  return (
    <Button
      variant="light"
      onClick={() => {
        markSeen()
        void install()
      }}
    >
      {t('install.action')}
    </Button>
  )
}

export function InstallSettings(): ReactElement | null {
  const t = useText()
  const way = useInstallWay()
  if (!way) return null
  return (
    <Paper withBorder p="sm" mb="md">
      <Title order={2} size="h4" mb="xs">
        {t('install.title')}
      </Title>
      <Group justify="space-between" gap="xs">
        <InstallText way={way} />
        {way === 'dialog' && <InstallButton />}
      </Group>
    </Paper>
  )
}

/** In the Home Screen app of an iPhone or iPad while it is empty: where sessions made in the browser are, and how to get them. */
export function CarryOverHint(): ReactElement | null {
  const t = useText()
  const { file, loadProblems } = useBook()
  if (!isHomeScreenApp() || file.sessions.length > 0 || loadProblems) return null
  return (
    <Paper withBorder p="sm" mb="md" role="note" aria-label={t('install.carryOver.label')}>
      <Text size="sm" fw={700}>
        {t('install.carryOver.title')}
      </Text>
      <Text size="sm">{t('install.carryOver')}</Text>
    </Paper>
  )
}

/** Shown on the sessions screen once a session is stored, until the user closes it or installs. */
export function InstallHint(): ReactElement | null {
  const t = useText()
  const way = useInstallWay()
  const { file, notStored } = useBook()
  const [open, setOpen] = useState(() => readStored(seenKey) === null)
  if (!open || !way || file.sessions.length === 0 || notStored) return null
  return (
    <Paper withBorder p="xs" pl="sm" mb="md" role="note" aria-label={t('install.hint')}>
      <Group justify="space-between" gap="xs">
        <Box flex={1} miw={200}>
          <InstallText way={way} />
        </Box>
        <Group gap="xs">
          {way === 'dialog' && <InstallButton />}
          <Button
            variant="subtle"
            onClick={() => {
              markSeen()
              setOpen(false)
            }}
          >
            {t('close')}
          </Button>
        </Group>
      </Group>
    </Paper>
  )
}
