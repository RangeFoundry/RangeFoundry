/** Where the hits of groups of any discipline lie, narrowed to one weapon or one ammunition. */
import { Box } from '@mantine/core'
import type { ShotbookFile } from '@rangefoundry/session-model'
import { type PlacedGroup, placedGroups, type ShotGroup, spotsOf } from '@rangefoundry/session-stats'
import { type ComponentProps, type ReactElement, type ReactNode, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { type OwnKey, shotWith, useOwnFilter } from './OwnFilter.tsx'
import { useScoring } from './scoring.ts'

interface Hits {
  placed: readonly PlacedGroup[]
  open: readonly ShotGroup[]
}

/** `placed` and `open` of the one weapon or ammunition chosen, and the way to choose where there are several. */
function useNarrowed(key: OwnKey, { placed, open }: Hits): { own: Hits; select: ReactNode } {
  const { id, select } = useOwnFilter(
    key,
    placed.map((p) => p.group[key]),
    (own) => spotsOf(shotWith(placed, key, own)).length > 0,
  )
  const own = useMemo(
    () => ({ placed: shotWith(placed, key, id), open: shotWith(open, key, id) }),
    [placed, open, key, id],
  )
  return { own, select }
}

/** The hits of `placed`, to narrow to one weapon and to one ammunition. */
export function FilteredHits(
  props: Hits & Omit<ComponentProps<typeof AllShots>, 'of' | 'open' | 'filters'>,
): ReactElement | null {
  const { placed, open, ...rest } = props
  const weapon = useNarrowed('weaponId', { placed, open })
  const ammunition = useNarrowed('ammunitionId', weapon.own)
  const isChoice = Boolean(weapon.select) || Boolean(ammunition.select)
  return (
    <AllShots
      {...rest}
      of={ammunition.own.placed}
      open={ammunition.own.open}
      filters={
        isChoice && (
          <>
            {weapon.select}
            {ammunition.select}
          </>
        )
      }
    />
  )
}

/** Where the hits of the weapon or the ammunition `id` lie, in any discipline and without one; `file` where it is not the open one as it stands. */
export function OwnHits(props: { of: OwnKey; id: string; file?: ShotbookFile }): ReactElement | null {
  const { of: key, id } = props
  const book = useBook()
  const { sessions } = props.file ?? book.file
  const { faces, disciplines, cartridges } = useScoring()
  const records = useMemo(
    () => faces && disciplines && cartridges && { faces, disciplines, cartridges },
    [faces, disciplines, cartridges],
  )
  const hits = useMemo(
    () => records && placedGroups(sessions, records, (g) => g[key] === id),
    [sessions, records, key, id],
  )
  return records && hits ? (
    <Box mt="lg">
      <FilteredHits {...hits} records={records} faces={records.faces} byDistance />
    </Box>
  ) : null
}
