/** The hits of all targets of a session on one, folded away until it is asked for. */
import { Box, Loader, Text } from '@mantine/core'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { Fold, useText } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { fromHits, type PlacedGroup, placedGroups, statsOf } from '@rangefoundry/session-stats'
import { addEnglish, enHeat } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useMemo } from 'react'
import { latePart } from './late.ts'
import { useScoring } from './scoring.ts'
import { NotLoaded } from './ui.tsx'

addEnglish(enHeat)

const usePart = latePart(() => import('./AllShots.tsx'))

function Hits({ spots, faces }: { spots: PlacedGroup[][]; faces: readonly TargetFace[] }): ReactElement {
  const t = useText()
  const part = usePart(true)
  const records = useScoring()
  if (part === 'failed') return <NotLoaded>{t('loading.failed')}</NotLoaded>
  if (!part) return <Loader aria-label={t('loading')} />
  return (
    <Box maw={480}>
      <part.Spots {...{ spots, records, faces }} byDistance />
    </Box>
  )
}

/** Nothing unless two groups or more on one target have the hits of a heat map together. */
export function SessionHits({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  const { faces, disciplines, cartridges } = useScoring()
  const spots = useMemo(() => {
    const records = { faces, disciplines, cartridges }
    const { placed } = placedGroups([session], records, () => true)
    const hitsOf = (p: PlacedGroup) => statsOf(p.group, records).shape?.shots.length ?? 0
    return [...Map.groupBy(placed, (p) => p.spot).values()].filter(
      (of) => of.length > 1 && of.reduce((n, p) => n + hitsOf(p), 0) >= fromHits,
    )
  }, [session, faces, disciplines, cartridges])
  if (!faces || spots.length === 0) return null
  return (
    <Fold head={<Text fw={700}>{t('session.allTargets')}</Text>}>
      <Hits spots={spots} faces={faces} />
    </Fold>
  )
}
