import { Group } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { owner } from './owner.ts'
import { AnchorLink } from './ui.tsx'

/** The links to the imprint and the privacy policy; none in a build that names nobody. */
export function LegalLinks(): ReactElement | null {
  const t = useText()
  if (owner === undefined) return null
  return (
    <Group className="link-line" gap="md">
      <AnchorLink to="/imprint">{t('imprint.title')}</AnchorLink>
      <AnchorLink to="/privacy">{t('privacy.title')}</AnchorLink>
    </Group>
  )
}
