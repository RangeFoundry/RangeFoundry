/** The list of the guides. */
import { Box, List } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { guideIds } from '@rangefoundry/shotbook-guides'
import { createFileRoute, Navigate, useLocation } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { AnchorLink, PageHead } from '../ui.tsx'

export const Route = createFileRoute('/guide/')({ component: GuideList })

/** The guide with the text of each part of the one help page there was before, for links from then. */
const earlier: Readonly<Record<string, (typeof guideIds)[number]>> = { photo: 'photo', scoring: 'score', files: 'data' }

function GuideList(): ReactElement {
  const t = useText()
  const guide = earlier[useLocation({ select: (l) => l.hash })]
  if (guide) return <Navigate to="/guide/$guide" params={{ guide }} replace />
  return (
    <Box maw={760}>
      <PageHead title={t('guide.title')} />
      <List type="ordered" spacing={4}>
        {guideIds.map((id) => (
          <List.Item key={id}>
            <Box className="link-line">
              <AnchorLink to="/guide/$guide" params={{ guide: id }}>
                {t(`guide.title.${id}`)}
              </AnchorLink>
            </Box>
          </List.Item>
        ))}
      </List>
    </Box>
  )
}
