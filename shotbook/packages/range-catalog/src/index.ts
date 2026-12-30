import type { z } from 'zod'
import type { Cartridge, CartridgeRule, Discipline, Federation, TargetFace } from './catalog.ts'

export * from './cartridge-order.ts'
export * from './catalog.ts'
export * from './competition-order.ts'
export * from './equal-rings.ts'
export { exactFor, namesBefore } from './exact.ts'
export * from './facets.ts'
export { type Fit, type FitCatalog, fits, type Setup, type SetupPart } from './fits.ts'
export * from './list-values.ts'
export * from './named-cartridges.ts'
export * from './own-face.ts'
export {
  allows,
  cartridgesOf,
  type DisciplineFit,
  disciplinesFor,
  excludes,
  isWideBore,
  objectionTo,
  settles,
} from './rules.ts'
export * from './search.ts'

type Schemas = typeof import('./catalog.ts')

/** Loads one kind on first call, validated; each kind is its own file, and so are the schemas, so a bundler can split them off. */
function loader<T>(
  schemaOf: (schemas: Schemas) => z.ZodType<T>,
  load: () => Promise<{ default: unknown }>,
): () => Promise<readonly T[]> {
  let records: Promise<readonly T[]> | undefined
  return () => {
    records ??= Promise.all([import('./catalog.ts'), load()]).then(([schemas, m]) =>
      schemaOf(schemas).array().parse(m.default),
    )
    return records
  }
}

export const loadCartridges: () => Promise<readonly Cartridge[]> = loader(
  (s) => s.cartridgeSchema,
  () => import('./data/cartridges.json', { with: { type: 'json' } }),
)
export const loadCartridgeRules: () => Promise<readonly CartridgeRule[]> = loader(
  (s) => s.cartridgeRuleSchema,
  () => import('./data/cartridge-rules.json', { with: { type: 'json' } }),
)
export const loadTargetFaces: () => Promise<readonly TargetFace[]> = loader(
  (s) => s.targetFaceSchema,
  () => import('./data/target-faces.json', { with: { type: 'json' } }),
)
export const loadDisciplines: () => Promise<readonly Discipline[]> = loader(
  (s) => s.disciplineSchema,
  () => import('./data/disciplines.json', { with: { type: 'json' } }),
)
export const loadFederations: () => Promise<readonly Federation[]> = loader(
  (s) => s.federationSchema,
  () => import('./data/federations.json', { with: { type: 'json' } }),
)

export const findById = <T extends { id: string }>(records: readonly T[], id: string): T | undefined =>
  records.find((r) => r.id === id)
