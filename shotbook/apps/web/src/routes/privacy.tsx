/** The privacy policy of this copy of the app; who runs it comes from the build (README.md). */
import { Anchor, Box, Paper, Stack, Text, Title } from '@mantine/core'
import { ExternalLink, useText } from '@rangefoundry/range-ui'
import { authority, type PrivacyPart, privacyDate, privacyPolicies } from '@rangefoundry/shotbook-texts/privacy'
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
const clausesUrl = 'https://eur-lex.europa.eu/eli/dec_impl/2021/914/oj'
const authorityUrl = 'https://www.datenschutz.rlp.de/'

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
  const email = import.meta.env.VITE_IMPRINT_EMAIL
  const date = new Date(`${privacyDate}T12:00`).toLocaleDateString(t.language, { dateStyle: 'long' })
  return (
    <Box maw={640}>
      <PageHead
        title={policy.title}
        back={<AnchorLink to="/settings">{t('nav.settings')}</AnchorLink>}
        actions={<PrintButton of={{ screen: policy.title }} />}
      />
      <Stack gap="lg">
        <Part title={policy.scope.title}>{paragraphs(policy.scope)}</Part>
        <Part title={policy.controller.title}>
          {paragraphs(policy.controller)}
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
        <Part title={policy.hosting.title}>
          {paragraphs(policy.hosting)}
          <Text>
            <ExternalLink href={hostPolicyUrl} inherit underline="always">
              {policy.hostPolicy}
            </ExternalLink>
          </Text>
          <Text>
            <ExternalLink href={clausesUrl} inherit underline="always">
              {policy.clauses}
            </ExternalLink>
          </Text>
        </Part>
        <Part title={policy.device.title}>
          {paragraphs(policy.device)}
          {offersSharing && <Text>{t('share.only')}</Text>}
        </Part>
        <Part title={policy.photos.title}>{paragraphs(policy.photos)}</Part>
        {/* also where sharing was switched off: what was shared before is still kept */}
        {sharing.connected && (
          <Part title={t('share.list')}>
            <SharingPrivacy size="md" />
          </Part>
        )}
        <Part title={policy.contact.title}>{paragraphs(policy.contact)}</Part>
        <Part title={policy.links.title}>{paragraphs(policy.links)}</Part>
        <Part title={policy.automated.title}>{paragraphs(policy.automated)}</Part>
        <Part title={policy.rights.title}>{paragraphs(policy.rights)}</Part>
        <Paper withBorder p="sm">
          <Part title={policy.objection.title}>{paragraphs(policy.objection)}</Part>
        </Paper>
        <Part title={policy.complaint.title}>
          {paragraphs(policy.complaint)}
          <Text lang="de">
            <ExternalLink href={authorityUrl} inherit underline="always">
              {authority}
            </ExternalLink>
          </Text>
        </Part>
        <Part title={policy.changes.title}>{paragraphs(policy.changes)}</Part>
        <Text size="sm" c="dimmed">
          {policy.version.replace('{date}', date)}
        </Text>
      </Stack>
    </Box>
  )
}
