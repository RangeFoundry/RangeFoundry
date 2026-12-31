/** "Tell us": a button that opens the two ways to reach the project. The app itself sends nothing. */
import { Button, Stack, Text } from '@mantine/core'
import { ExternalLink, Sheet, useText } from '@rangefoundry/range-ui'
import { addEnglish, enTell } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'

addEnglish(enTell)

const ways = [
  { id: 'issue', href: 'https://github.com/RangeFoundry/RangeFoundry/issues/new' },
  { id: 'discord', href: 'https://discord.gg/hUCSjDYNaa' },
] as const

export function TellUs(): ReactElement {
  const t = useText()
  const [opened, setOpened] = useState(false)
  return (
    <>
      <Button className="words-wrap on-screen" variant="default" onClick={() => setOpened(true)}>
        {t('tell.title')}
      </Button>
      <Sheet title={t('tell.title')} opened={opened} onClose={() => setOpened(false)}>
        <Stack gap="sm">
          <Text>{t('tell.info')}</Text>
          {ways.map(({ id, href }) => (
            <div key={id}>
              <ExternalLink href={href} fw={600} display="inline-block">
                {t(`tell.${id}`)}
              </ExternalLink>
              <Text size="sm">{t(`tell.${id}.info`)}</Text>
            </div>
          ))}
          <Text size="sm" c="dimmed">
            {t('tell.public')}
          </Text>
        </Stack>
      </Sheet>
    </>
  )
}
