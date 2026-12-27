/** One guide: what the reader has at the end, the steps with their pictures, what to do when it does not work, and the way on. */
import { Anchor, Box, List, Paper, Stack, Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import {
  type Guide,
  type GuideId,
  guideIds,
  guides,
  isGuideId,
  type Picture,
  type Step,
  textParts,
} from '@rangefoundry/shotbook-guides'
import { createFileRoute, useCanGoBack, useRouter } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { GuideCard, Words } from '../guide-parts.tsx'
import { GuidePicture } from '../guide-scenes.tsx'
import { AnchorLink, Icon, PageHead, PrintButton } from '../ui.tsx'

export const Route = createFileRoute('/guide/$guide')({ component: GuideScreen })

function Say({ children }: { children: string }): ReactElement {
  return <Words parts={textParts(children, useText())} />
}

/** The pictures of a step on one ground, side by side where there are several. */
const Pictures = ({ of: pictures, rows = '' }: { of: readonly Picture[]; rows?: string }): ReactElement => (
  <div className={pictures.length > 1 ? `guide-picture guide-pictures ${rows}` : 'guide-picture'}>
    {pictures.map(({ name, caption }) =>
      caption ? (
        <Box component="figure" m={0} key={name}>
          <GuidePicture name={name} />
          <figcaption>
            <Say>{caption}</Say>
          </figcaption>
        </Box>
      ) : (
        <GuidePicture name={name} key={name} />
      ),
    )}
  </div>
)

function StepItem({ step, n, see }: { step: Step; n: number; see: string }): ReactElement {
  return (
    <li>
      <span className="guide-number">{n}</span>
      <Stack gap={6}>
        <Text size="lg" fw={600} lh={1.5}>
          <Say>{step.text}</Say>
        </Text>
        {step.note && (
          <Text>
            <Say>{step.note}</Say>
          </Text>
        )}
        {step.see && (
          <Text c="dimmed" className="guide-see">
            <Icon d="M5 12.5l4.5 4.5L19 7.5" size={20} />
            <span>
              {see} <Say>{step.see}</Say>
            </span>
          </Text>
        )}
      </Stack>
      {step.pictures && <Pictures of={step.pictures} />}
    </li>
  )
}

function More({ of: { title, pictures, points } }: { of: NonNullable<Guide['more']> }): ReactElement {
  return (
    <section>
      <Title order={2} size="h3" mb="sm">
        {title}
      </Title>
      {pictures && (
        <Box mb="sm" maw={pictures.length > 1 ? 680 : 480}>
          <Pictures of={pictures} rows="guide-rows" />
        </Box>
      )}
      <List spacing="xs" pr="md" maw={680}>
        {points.map((point) => (
          <List.Item key={point}>
            <Say>{point}</Say>
          </List.Item>
        ))}
      </List>
    </section>
  )
}

/** A problem as a row; a tap shows what to do. As the browser's own element, its answer is found by a search in the page, and printed. */
function Problem({ children }: { children: string }): ReactElement {
  const parts = textParts(children, useText())
  const end = parts.findIndex((p) => p.kind === 'bold') + 1
  return (
    <Paper component="details" withBorder radius="md" className="guide-problem">
      <summary className="fold-head">
        <span>
          <Words parts={parts.slice(0, end)} />
        </span>
        <Icon d="M6 9l6 6l6-6" size={18} />
      </summary>
      <Text className="fold-body">
        <Words parts={parts.slice(end)} />
      </Text>
    </Paper>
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
    <Box maw={1000} className="guide">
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
        actions={<PrintButton of={{ screen: t(`guide.title.${id}`) }} />}
      />
      <Stack gap="xl">
        <Text size="lg">{result}</Text>
        <ol className="guide-steps">
          {steps.map((step, i) => (
            <StepItem key={step.text} step={step} n={i + 1} see={labels.see} />
          ))}
        </ol>
        {more && <More of={more} />}
        <section>
          <Title order={2} size="h3" mb="sm">
            {labels.trouble}
          </Title>
          <Stack gap="xs" maw={680}>
            {trouble.map((problem) => (
              <Problem key={problem}>{problem}</Problem>
            ))}
          </Stack>
        </section>
        {next ? (
          <Box component="section" maw={480} className="on-screen">
            <Title order={2} size="h3" mb="sm">
              {labels.next}
            </Title>
            <GuideCard id={next} />
          </Box>
        ) : (
          <Text className="link-line">
            <AnchorLink to="/guide">{t('guide.title')}</AnchorLink>
          </Text>
        )}
      </Stack>
    </Box>
  )
}

/** An address without a guide: says so above all there are. */
function UnknownGuide(): ReactElement {
  const t = useText()
  return (
    <Box maw={1000}>
      <PageHead title={t('guide.title')} />
      <Text mb="md">{t('guide.unknown')}</Text>
      <ul className="guide-cards">
        {guideIds.map((id) => (
          <li key={id}>
            <GuideCard id={id} />
          </li>
        ))}
      </ul>
    </Box>
  )
}

function GuideScreen(): ReactElement {
  const { guide } = Route.useParams()
  // each guide is a screen of its own, whose title takes the focus
  return isGuideId(guide) ? <GuidePage key={guide} id={guide} /> : <UnknownGuide />
}
