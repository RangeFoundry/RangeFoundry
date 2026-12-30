import { Text } from '@mantine/core'
import { fromHits, mostOnMap } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { useText } from './text.ts'

/** On paper the variables stand in, with a dashed edge in place of the colours. */
export const heatColours = {
  half: 'var(--heat-half, #d9480f)',
  most: 'var(--heat-most, #ffc078)',
  edge: 'var(--heat-edge, #8a2c04)',
}

/** What the areas and the dots of the heat map of `n` hits are, or below as many as it needs that a curve stands for it. */
export function HeatLegend({ n }: { n: number }): ReactElement {
  const t = useText()
  if (n < fromHits) return <Text size="sm">{t('heat.below', { n: fromHits })}</Text>
  const samples = [
    { key: 'heat.half', fill: heatColours.half, stroke: heatColours.edge, rx: 2 },
    { key: 'heat.most', fill: heatColours.most, stroke: heatColours.edge, rx: 2 },
    ...(n > mostOnMap
      ? [{ key: 'heat.rest' as const, fill: 'var(--mantine-color-blue-filled)', stroke: 'none', rx: 6 }]
      : []),
  ] as const
  return (
    <>
      <Text component="div" size="sm" className="heat-legend on-screen">
        {samples.map(({ key, ...look }) => (
          <span key={key}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <rect x={1} y={1} width={10} height={10} {...look} />
            </svg>
            {t(key)}
          </span>
        ))}
      </Text>
      <Text size="sm" className="paper-only">
        {t('heat.paper')}
      </Text>
    </>
  )
}
