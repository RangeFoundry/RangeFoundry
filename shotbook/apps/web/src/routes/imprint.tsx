/** The imprint: who runs this copy of the app and how to reach them, from the build (README.md). */
import { Anchor, Box, Paper, Stack, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { imprintScope } from '@rangefoundry/shotbook-texts/imprint'
import { createFileRoute, redirect } from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'
import { owner, withOwner } from '../owner.ts'
import { telOf } from '../phone.ts'
import { AnchorLink, PageHead, PrintButton } from '../ui.tsx'

export const Route = createFileRoute('/imprint')({
  beforeLoad: () => {
    if (owner === undefined) throw redirect({ to: '/settings', replace: true })
  },
  component: Imprint,
})

function Entry({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <Box>
      <Text component="dt" size="sm" c="dimmed">
        {label}
      </Text>
      <Text component="dd" m={0}>
        {children}
      </Text>
    </Box>
  )
}

function Imprint(): ReactElement {
  const t = useText()
  const phone = import.meta.env.VITE_IMPRINT_PHONE
  const tel = phone && telOf(phone)
  const email = import.meta.env.VITE_IMPRINT_EMAIL
  const businessId = import.meta.env.VITE_IMPRINT_BUSINESS_ID
  return (
    <>
      <PageHead
        title={t('imprint.title')}
        back={<AnchorLink to="/settings">{t('nav.settings')}</AnchorLink>}
        actions={<PrintButton of={{ screen: t('imprint.title') }} />}
      />
      <Paper withBorder p="sm">
        <Text fw={700} mb="sm">
          {owner}
        </Text>
        <Stack component="dl" gap="sm" m={0} mb="sm">
          <Entry label={t('imprint.address')}>{import.meta.env.VITE_IMPRINT_ADDRESS}</Entry>
          {phone && (
            <Entry label={t('imprint.phone')}>
              {tel ? (
                <Anchor href={tel} underline="always">
                  {phone}
                </Anchor>
              ) : (
                phone
              )}
            </Entry>
          )}
          <Entry label={t('imprint.email')}>
            <Anchor href={`mailto:${email}`} underline="always">
              {email}
            </Anchor>
          </Entry>
          {businessId && <Entry label={t('imprint.businessId')}>{businessId}</Entry>}
        </Stack>
        <Text mb="sm">{t('imprint.content', withOwner)}</Text>
        <Text>{imprintScope[t.language]}</Text>
      </Paper>
    </>
  )
}
