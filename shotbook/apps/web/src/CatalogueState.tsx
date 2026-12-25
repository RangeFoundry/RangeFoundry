/** What a screen says while the catalogue is not there. */
import { Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { ReactElement } from 'react'
import { useCatalogueFailed } from './catalog.ts'
import { NotLoaded } from './ui.tsx'

/** Over every screen that uses a part of the catalogue which did not load. */
export function CatalogueNotice(): ReactElement | null {
  const t = useText()
  return useCatalogueFailed() ? <NotLoaded sayKept>{t('catalogue.notLoaded')}</NotLoaded> : null
}

/** In place of the records. */
export function CatalogueLoading(): ReactElement {
  const t = useText()
  return <Text c="dimmed">{t(useCatalogueFailed() ? 'loading.failed' : 'loading.shown')}</Text>
}
