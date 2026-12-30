import { Text } from '@mantine/core'
import { fromHits, mostOnMap } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { overlayColours } from './CompareOverlay.tsx'
import { useText } from './text.ts'

/** On paper the variables stand in, with a dashed edge in place of the colours. */
export const heatColours = {
  half: 'var(--heat-half, #d9480f)',
  most: 'var(--heat-most, #ffc078)',
  edge: 'var(--heat-edge, #8a2c04)',
}

/** What the areas and the dots of the heat map of `n` hits are, or below as many as it needs that a curve stands for it. On a photo it has outlines alone, and each hole its ring. */
export function HeatLegend({ n, onPhoto = false }: { n: number; onPhoto?: boolean | undefined }): ReactElement {
  const t = useText()
  if (n < fromHits) return <Text size="sm">{t('heat.below', { n: fromHits })}</Text>
  const lookOf = (colour: string) =>
    onPhoto ? { fill: 'none', stroke: colour, strokeWidth: 2.5 } : { fill: colour, stroke: heatColours.edge }
  const hasRest = n > mostOnMap && !onPhoto
  const samples = [
    { key: 'heat.half', ...lookOf(heatColours.half), rx: 2 },
    { key: 'heat.most', ...lookOf(heatColours.most), rx: 2 },
    ...(hasRest ? [{ key: 'heat.rest' as const, fill: overlayColours[0], stroke: 'none', rx: 6 }] : []),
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
        {hasRest && (
          <>
            {' · '}
            <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
              <circle cx={4} cy={4} r={2.5} fill={overlayColours[0]} />
            </svg>{' '}
            {t('heat.rest')}
          </>
        )}
      </Text>
    </>
  )
}
