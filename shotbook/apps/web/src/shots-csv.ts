/** The shots of sessions as a CSV file, for a spreadsheet. */
import type { FitCatalog } from '@rangefoundry/range-catalog'
import type { Display } from '@rangefoundry/range-ui'
import { shotsCsv } from '@rangefoundry/session-file'
import type { Session, ShotbookFile } from '@rangefoundry/session-model'
import { cartridgeOpen, faceOf, faceOpen, scoreOf, shotPlace } from '@rangefoundry/session-stats'
import { useBook } from './book.tsx'
import { download } from './file-io.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { setupOf } from './setup.ts'

/** Downloads the shots of `sessions`, which are in `file`, as the file `name`, in the units and the number format on the screen. The catalogue says where the bulls of a sheet are, and what each shot scored. */
export function downloadShots(
  sessions: readonly Session[],
  name: string,
  { units, language }: Display,
  { file, ...records }: Pick<FitCatalog, 'cartridges' | 'faces' | 'disciplines'> & { file: ShotbookFile },
): void {
  const text = shotsCsv(sessions, {
    units,
    language,
    ...records,
    weapons: file.weapons ?? [],
    ammunition: file.ammunition ?? [],
    setupOf: (session, group) => ({
      ...setupOf(session, group),
      weaponId: group.weaponId,
      ammunitionId: group.ammunitionId,
      lot: group.lot,
      position: group.position,
      rest: group.rest,
    }),
    placeOf: (group, shot) => (faceOpen(group, records) ? undefined : shotPlace(faceOf(group, records.faces), shot)),
    scoresOf: (session, group) => {
      const score = scoreOf(group, records)
      return score && !('issue' in score) && !cartridgeOpen(file, session, group, records)
        ? score.score.shots
        : undefined
    },
  })
  download(text, name, 'text/csv;charset=utf-8')
}

/** `downloadShots` with what the screen has; undefined until the catalogue is there. */
export function useShotsCsv(): ((sessions: readonly Session[], name: string) => void) | undefined {
  const { file } = useBook()
  const { display } = useSettings()
  const { cartridges, faces, disciplines } = useScoring()
  if (!cartridges || !faces || !disciplines) return undefined
  return (sessions, name) => downloadShots(sessions, name, display, { file, cartridges, faces, disciplines })
}
