/** The shots of sessions as a CSV file, for a spreadsheet. */
import type { Cartridge, TargetFace } from '@rangefoundry/range-catalog'
import type { Display } from '@rangefoundry/range-ui'
import { shotsCsv } from '@rangefoundry/session-file'
import type { Session } from '@rangefoundry/session-model'
import { faceOf, faceOpen, shotPlace } from '@rangefoundry/session-stats'
import { useCartridges, useTargetFaces } from './catalog.ts'
import { download } from './file-io.ts'
import { useSettings } from './settings.tsx'
import { setupOf } from './setup.ts'

/** Downloads the shots of `sessions` as the file `name`, in the units and the number format on the screen. The catalogue says where the bulls of a sheet are. */
export function downloadShots(
  sessions: readonly Session[],
  name: string,
  { units, language }: Display,
  { cartridges, faces }: { cartridges: readonly Cartridge[]; faces: readonly TargetFace[] },
): void {
  const text = shotsCsv(sessions, {
    units,
    language,
    cartridges,
    faces,
    setupOf,
    placeOf: (group, shot) => (faceOpen(group, { faces }) ? undefined : shotPlace(faceOf(group, faces), shot)),
  })
  download(text, name, 'text/csv;charset=utf-8')
}

/** `downloadShots` with what the screen has; undefined until the catalogue is there. */
export function useShotsCsv(): ((sessions: readonly Session[], name: string) => void) | undefined {
  const { display } = useSettings()
  const [cartridges, faces] = [useCartridges(), useTargetFaces()]
  if (!cartridges || !faces) return undefined
  return (sessions, name) => downloadShots(sessions, name, display, { cartridges, faces })
}
