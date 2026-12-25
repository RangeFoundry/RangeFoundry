/** The catalogue records that `ScoringRecords` of `@rangefoundry/session-stats` asks for. */
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'

/** The scoring records, loaded on first use. */
export const useScoring = () => ({
  faces: useTargetFaces(),
  disciplines: useDisciplines(),
  cartridges: useCartridges(),
})
