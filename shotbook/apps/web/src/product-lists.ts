/** The products to copy into ammunition of the user's own: names and weights only (lists/names/README.md). */
import { rounded } from '@rangefoundry/range-ui'
import type { OwnAmmunition } from '@rangefoundry/session-model'
import { conversions, type Si, si } from '@rangefoundry/units'

interface Maker {
  id: string
  name: string
  aliases?: string[]
}

interface Product {
  id: string
  makerId: string
  name: string
  aliases?: string[]
}

/** A product under its own names and those of its maker. */
export interface Listed {
  id: string
  name: string
  /** Each name with each one of the maker, but for `name`. */
  aliases: string[]
}

/** With the values of ammunition of the user's own that it says. */
export type ListedAmmunition = Listed &
  Pick<OwnAmmunition, 'kind' | 'cartridgeId' | 'bullet' | 'bulletWeight' | 'headSize'>

export interface ListedBullet extends Listed {
  /** m */
  diameter: number
  /** kg */
  weight: Si<'mass'>
}

const makersById = async (): Promise<ReadonlyMap<string, Maker>> => {
  const { makers }: { makers: Maker[] } = (await import('./lists/names/makers.json')).default
  return new Map(makers.map((m) => [m.id, m]))
}

export function listedOf({ id, makerId, name, aliases = [] }: Product, makers: ReadonlyMap<string, Maker>): Listed {
  const maker = makers.get(makerId)
  const by = maker ? [maker.name, ...(maker.aliases ?? [])] : []
  const [first = name, ...others] = by.flatMap((m) => [name, ...aliases].map((n) => `${m} ${n}`))
  // Blazer by Blazer, GSG-9 by GSG
  const isDouble = maker && (maker.name === name || name.startsWith(`${maker.name}-`))
  return { id, name: isDouble ? name : first, aliases: others }
}

const grain = conversions.gr.factor

/** Rounds away what 6 digits lose: 124 gr, not 123.9999. Whole grains go first: 174 gr are 11.275 g in 6 digits. */
function weightOf(kg: number): Si<'mass'> {
  const isWhole = Math.abs(kg / grain - Math.round(kg / grain)) < 2e-3
  const isGrams = !isWhole && Math.abs(kg * 1000 - rounded(kg * 1000, 3)) < 1e-6
  const grains = rounded(kg / grain, 2)
  return si(!isGrams && Math.abs(kg / grain - grains) < 2e-3 ? grains * grain : kg)
}

export const byName = (a: Listed, b: Listed) => a.name.localeCompare(b.name, 'en', { numeric: true })

interface AmmunitionTables {
  ammunition: (Product & { type: string })[]
  ammunitionVariants: {
    ammunitionId: string
    cartridgeId?: string
    bulletWeight?: number
    bulletType?: string
    headSizes?: number[]
  }[]
}

/** Every variant of `tables`, a pellet once for each size of its head. */
function variantsOf(
  { ammunition, ammunitionVariants }: AmmunitionTables,
  makers: ReadonlyMap<string, Maker>,
): ListedAmmunition[] {
  const products = new Map(ammunition.map((a) => [a.id, a]))
  return ammunitionVariants.flatMap(({ ammunitionId, headSizes = [undefined], ...variant }) => {
    const { cartridgeId, bulletWeight, bulletType } = variant
    const product = products.get(ammunitionId)
    if (!product) return []
    return headSizes.map((headSize) => ({
      ...listedOf(product, makers),
      id: [ammunitionId, cartridgeId, bulletWeight, bulletType, headSize].join(' '),
      kind: product.type === 'pellet' ? 'pellet' : 'factory',
      ...(cartridgeId !== undefined && { cartridgeId }),
      ...(bulletWeight !== undefined && { bulletWeight: weightOf(bulletWeight) }),
      ...(bulletType !== undefined && { bullet: bulletType }),
      ...(headSize !== undefined && { headSize: si<'length'>(headSize) }),
    }))
  })
}

export async function loadListedAmmunition(): Promise<readonly ListedAmmunition[]> {
  const [makers, ...files] = await Promise.all([
    makersById(),
    import('./lists/names/ammunition-rimfire.json'),
    import('./lists/names/ammunition-pistol.json'),
    import('./lists/names/ammunition-revolver.json'),
    import('./lists/names/ammunition-rifle.json'),
    import('./lists/names/ammunition-slug.json'),
    import('./lists/names/ammunition-pellet.json'),
  ])
  return files.flatMap((file) => variantsOf(file.default, makers)).toSorted(byName)
}

export async function loadListedBullets(): Promise<readonly ListedBullet[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/bullets.json')])
  return tables.bullets
    .map((b) => ({ ...listedOf(b, makers), diameter: b.diameter, weight: weightOf(b.weight) }))
    .toSorted(byName)
}

export async function loadListedPowders(): Promise<readonly Listed[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/powders.json')])
  return tables.powders.map((p) => listedOf(p, makers)).toSorted(byName)
}
