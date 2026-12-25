/** One guide: what the reader has at the end, the steps, what to do when it does not work, and the next guide. */
import { Anchor, Box, List, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import {
  type GuideId,
  guideIds,
  guides,
  isGuideId,
  type Picture,
  type Step,
  textParts,
} from '@rangefoundry/shotbook-guides'
import { createFileRoute, Navigate, useCanGoBack, useRouter } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { GuidePicture } from '../guide-pictures.tsx'
import { AnchorLink, PageHead } from '../ui.tsx'

export const Route = createFileRoute('/guide/$guide')({ component: GuideScreen })

/** A text of a guide, with its bold words and those of the app. */
function Words({ children }: { children: string }): ReactElement[] {
  const t = useText()
  return textParts(children, t).map(({ kind, text }, i) => {
    const key = `${i} ${text}`
    if (kind === 'plain') return <span key={key}>{text}</span>
    return (
      <b key={key} {...(kind === 'app' && { lang: t.language })}>
        {text}
      </b>
    )
  })
}

function Pictures({ of: pictures }: { of: readonly Picture[] }): ReactElement {
  return (
    <SimpleGrid cols={3} spacing="sm" my="xs" maw={480}>
      {pictures.map(({ name, caption }) => (
        <Box component="figure" m={0} key={name}>
          <GuidePicture name={name} />
          <Text component="figcaption" size="sm" mt={4} style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>
            <Words>{caption}</Words>
          </Text>
        </Box>
      ))}
    </SimpleGrid>
  )
}

function StepItem({ step, see }: { step: Step; see: string }): ReactElement {
  return (
    <List.Item>
      <Text>
        <Words>{step.text}</Words>
      </Text>
      {step.pictures && <Pictures of={step.pictures} />}
      {step.see && (
        <Text c="dimmed">
          {see} <Words>{step.see}</Words>
        </Text>
      )}
    </List.Item>
  )
}

function Points({ of: points }: { of: readonly string[] }): ReactElement {
  return (
    <List spacing="xs" pr="md">
      {points.map((point) => (
        <List.Item key={point}>
          <Words>{point}</Words>
        </List.Item>
      ))}
    </List>
  )
}

function GuidePage({ id }: { id: GuideId }): ReactElement {
  const t = useText()
  const { history } = useRouter()
  const canGoBack = useCanGoBack()
  const { labels, guides: all } = guides[t.language]
  const { result, steps, more, trouble } = all[id]
  const next = guideIds[guideIds.indexOf(id) + 1]
  return (
    <Box maw={640}>
      <PageHead
        title={t(`guide.title.${id}`)}
        back={
          canGoBack ? (
            <Anchor component="button" type="button" onClick={() => history.back()}>
              {t('back')}
            </Anchor>
          ) : (
            <AnchorLink to="/guide">{t('guide.title')}</AnchorLink>
          )
        }
      />
      <Stack gap="md">
        <Text fw={700}>
          <Words>{result}</Words>
        </Text>
        <List type="ordered" spacing="sm" pr="md">
          {steps.map((step) => (
            <StepItem key={step.text} step={step} see={labels.see} />
          ))}
        </List>
        {more && (
          <Box component="section">
            <Title order={2} size="h4" mb={4}>
              {more.title}
            </Title>
            {more.pictures && <Pictures of={more.pictures} />}
            <Points of={more.points} />
          </Box>
        )}
        <Box component="section">
          <Title order={2} size="h4" mb={4}>
            {labels.trouble}
          </Title>
          <Points of={trouble} />
        </Box>
        {next && (
          <Text className="link-line">
            {labels.next}{' '}
            <AnchorLink to="/guide/$guide" params={{ guide: next }}>
              {t(`guide.title.${next}`)}
            </AnchorLink>
          </Text>
        )}
      </Stack>
    </Box>
  )
}

function GuideScreen(): ReactElement {
  const { guide } = Route.useParams()
  // each guide is a screen of its own, whose title takes the focus
  return isGuideId(guide) ? <GuidePage key={guide} id={guide} /> : <Navigate to="/guide" replace />
}
