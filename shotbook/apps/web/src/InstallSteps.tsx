/** The sheet with the steps that put the app on the Home Screen of an iPhone or iPad, as Apple's user guides give them for iOS 18 to 27. */
import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import { addEnglish, enInstall } from '@rangefoundry/shotbook-texts'
import type { ReactElement, ReactNode } from 'react'
import { useBook } from './book.tsx'
import { AppIcon } from './InstallButton.tsx'
import { Icon } from './ui.tsx'

addEnglish(enInstall)

const signs = {
  share: 'M12 15V3M8 6.5L12 2.5L16 6.5M8 10H5v11h14V10h-3',
  more: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12h.01M12 12h.01M16 12h.01',
  pageMenu: 'M4 7h16M4 12h16M4 17h10',
  add: 'M6 3h12a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M12 8v8M8 12h8',
}

/** What to do, beside the sign to look for. */
const Step = ({ sign, children }: { sign: ReactNode; children: ReactNode }) => (
  <Group component="li" gap="sm" align="flex-start">
    <Paper
      withBorder
      w="calc(52px)"
      h="calc(52px)"
      c="blue"
      flex="none"
      display="grid"
      style={{ placeItems: 'center' }}
    >
      {sign}
    </Paper>
    {/* large text on a small phone goes under the sign */}
    <Stack gap={4} flex="1 1 11rem" miw={0}>
      {children}
    </Stack>
  </Group>
)

export function InstallSteps({ opened, onClose }: { opened: boolean; onClose: () => void }): ReactElement {
  const t = useText()
  const { file, save } = useBook()
  return (
    <Sheet title={t('install.steps')} opened={opened} onClose={onClose}>
      <Stack component="ol" gap="md" m={0} p={0} style={{ listStyle: 'none' }}>
        <Step sign={<Icon d={signs.share} size={28} />}>
          <Text>{t('install.share')}</Text>
          <Group gap="xs">
            <Text size="sm" c="dimmed">
              {t('install.share.menu')}
            </Text>
            <Icon d={signs.more} />
            <Icon d={signs.pageMenu} />
          </Group>
        </Step>
        <Step sign={<Icon d={signs.add} size={28} />}>
          <Text>{t('install.add')}</Text>
          <Text size="sm" c="dimmed">
            {t('install.add.more')}
          </Text>
        </Step>
        <Step sign={<AppIcon size={36} />}>
          <Text>{t('install.open')}</Text>
        </Step>
      </Stack>
      {file.sessions.length > 0 && (
        <Paper withBorder p="sm" mt="md">
          <Title order={3} size="h5" mb={4}>
            {t('install.move.title')}
          </Title>
          <Text size="sm">{t('install.move')}</Text>
          <Text size="sm" my="xs">
            {t('install.safari')}
          </Text>
          <Button className="words-wrap" variant="default" onClick={() => void save()}>
            {t('save.toFile')}
          </Button>
        </Paper>
      )}
    </Sheet>
  )
}
