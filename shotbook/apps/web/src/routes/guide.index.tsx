/** The list of the guides: the first one for who is new, the others to choose from. */
import { Box, Text, Title } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type GuideId, guideIds, guides } from '@rangefoundry/shotbook-guides'
import { createFileRoute, Link, Navigate, useLocation } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { GuideCard } from '../guide-parts.tsx'
import { Drawn } from '../guide-pictures.tsx'
import { TellUs } from '../TellUs.tsx'
import { Icon, PageHead, PrintButton } from '../ui.tsx'

export const Route = createFileRoute('/guide/')({ component: GuideList })

/** The guide with the text of each part of the one help page there was before, for links from then. */
const earlier: Readonly<Record<string, GuideId>> = { photo: 'photo', scoring: 'score', files: 'data' }

const [first, ...others] = guideIds

/** What the first guide does: the paper, the marks on it, the size. */
const FirstWay = (): ReactElement => (
  <span className="guide-way">
    <Drawn name="good" square />
    <Icon d="M9 6l6 6l-6 6" />
    <Drawn name="marked" square />
    <Icon d="M9 6l6 6l-6 6" />
    <Drawn name="spread" square />
  </span>
)

function GuideList(): ReactElement {
  const t = useText()
  const { labels, guides: all } = guides[t.language]
  const guide = earlier[useLocation({ select: (l) => l.hash })]
  if (guide) return <Navigate to="/guide/$guide" params={{ guide }} replace />
  return (
    <Box maw={1000}>
      <PageHead title={t('guide.title')} actions={<PrintButton of={{ screen: t('guide.title') }} />} />
      <Title order={2} size="h4" mb="xs">
        {labels.start}
      </Title>
      <Link className="guide-card guide-first session-card" to="/guide/$guide" params={{ guide: first }}>
        <FirstWay />
        <span>
          <Text component="span" display="block" fw={700} size="xl" lh={1.3}>
            {t(`guide.title.${first}`)}
          </Text>
          <Text component="span" display="block" mt={4}>
            {all[first].result}
          </Text>
        </span>
      </Link>
      <Title order={2} size="h4" mt="xl" mb="xs">
        {labels.others}
      </Title>
      <ul className="guide-cards">
        {others.map((id) => (
          <li key={id}>
            <GuideCard id={id} />
          </li>
        ))}
      </ul>
      <Box mt="xl">
        <TellUs />
      </Box>
    </Box>
  )
}
