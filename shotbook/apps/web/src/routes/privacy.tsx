/** The privacy policy of this copy of the app; who runs it comes from the build (README.md). */
import { Anchor, Box, Paper, Stack, Text, Title } from '@mantine/core'
import { ExternalLink, useText } from '@rangefoundry/range-ui'
import { type PrivacyPart, privacyDate, privacyPolicies } from '@rangefoundry/shotbook-texts/privacy'
import { createFileRoute, redirect } from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'
import { owner } from '../owner.ts'
import { offersSharing, sharing } from '../share/index.ts'
import { SharingPrivacy } from '../share/SharedPhotos.tsx'
import { AnchorLink, PageHead, PrintButton, withBold } from '../ui.tsx'

export const Route = createFileRoute('/privacy')({
  beforeLoad: () => {
    if (owner === undefined) throw redirect({ to: '/settings', replace: true })
  },
  component: Privacy,
})

const hostPolicyUrl = 'https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement'

function Part({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <Box component="section">
      <Title order={2} size="h4" mb="xs">
        {title}
      </Title>
      <Stack gap="xs">{children}</Stack>
    </Box>
  )
}

/** No line ends between "§" or "Art." and its number. */
const together = (words: string) => words.replaceAll(/(§|art\.|čl\.) (?=\d)/gi, '$1\u00a0')

const paragraphs = ({ text }: PrivacyPart) => text.map((words) => <Text key={words}>{withBold(together(words))}</Text>)

function Privacy(): ReactElement {
  const t = useText()
  const policy = privacyPolicies[t.language]
  const { device, photos, hosting, contact, links, rights, objection } = policy
  const email = import.meta.env.VITE_IMPRINT_EMAIL
  const date = new Date(`${privacyDate}T12:00`).toLocaleDateString(t.language, { dateStyle: 'long' })
  return (
    <Box maw={640}>
      <PageHead
        title={t('privacy.title')}
        back={<AnchorLink to="/settings">{t('nav.settings')}</AnchorLink>}
        actions={<PrintButton of={{ screen: t('privacy.title') }} />}
      />
      <Stack gap="lg">
        <Stack gap="xs">
          <Text>
            {withBold(policy.short)} {offersSharing && t('share.only')}
          </Text>
          <Text>{policy.scope}</Text>
        </Stack>
        <Part title={policy.responsible}>
          <Text style={{ overflowWrap: 'anywhere' }}>
            {owner}
            <br />
            {import.meta.env.VITE_IMPRINT_ADDRESS}
            <br />
            <Anchor href={`mailto:${email}`} underline="always">
              {email}
            </Anchor>
          </Text>
        </Part>
        <Part title={device.title}>{paragraphs(device)}</Part>
        <Part title={photos.title}>{paragraphs(photos)}</Part>
        {/* also where sharing was switched off: what was shared before is still kept */}
        {sharing.connected && (
          <Part title={t('share.list')}>
            <SharingPrivacy size="md" />
          </Part>
        )}
        <Part title={hosting.title}>
          {paragraphs(hosting)}
          <Text>
            <ExternalLink href={hostPolicyUrl} inherit underline="always">
              {policy.hostPolicy}
            </ExternalLink>
          </Text>
        </Part>
        <Part title={contact.title}>{paragraphs(contact)}</Part>
        <Part title={links.title}>{paragraphs(links)}</Part>
        <Part title={rights.title}>{paragraphs(rights)}</Part>
        <Paper withBorder p="sm">
          <Part title={objection.title}>{paragraphs(objection)}</Part>
        </Paper>
        <Text size="sm" c="dimmed">
          {policy.version.replace('{date}', date)}
        </Text>
      </Stack>
    </Box>
  )
}
