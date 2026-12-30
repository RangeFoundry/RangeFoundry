/** The products to refer to, or to copy into ammunition of the user's own: names and weights only (lists/names/README.md). */
import { rounded } from '@rangefoundry/range-ui'
import { listedId, type OwnAmmunition } from '@rangefoundry/session-model'
import { conversions, type Si, si } from '@rangefoundry/units'

interface Maker {
  id: string
  name: string
  aliases?: string[]
}

interface Product {
  id: string
  makerId: string
  /** Left out where the maker alone names it. */
  name?: string
  aliases?: string[]
}

/** A product under its own names and those of its maker. */
export interface Listed {
  id: string
  name: string
  maker?: string
  /** Each name with each one of the maker, but for `name`. */
  aliases: string[]
}

/** The values of ammunition of the user's own that a list may say. */
export type AmmunitionValues = Pick<
  OwnAmmunition,
  'name' | 'kind' | 'cartridgeId' | 'bullet' | 'bulletWeight' | 'headSize'
>

/** Its id is the one a file refers to it by. */
export type ListedAmmunition = Listed &
  AmmunitionValues & {
    /** The ids it had before: it stands in for them. */
    formerIds?: string[]
  }

export interface ListedBullet extends Listed {
  /** m; where the maker does not say it, the name has the calibre. */
  diameter?: number
  /** kg */
  weight?: Si<'mass'>
  /** Its shape in short, such as HPBT. */
  form?: string
}

export interface ListedPrimer extends Listed {
  size: string
  kind?: string
}

export interface ListedCase extends Listed {
  /** Left out for the maker of factory cases, who has them for many. */
  cartridgeIds?: string[]
  primerSize?: string
}

export interface ListedOptic extends Listed {
  type: string
  /** One for each turret it is made with; `click` and `across`, where a click sideways differs, in radians. */
  clicks?: { click: number; unit: string; across?: number }[]
}

const makersById = async (): Promise<ReadonlyMap<string, Maker>> => {
  const { makers }: { makers: Maker[] } = (await import('./lists/names/makers.json')).default
  return new Map(makers.map((m) => [m.id, m]))
}

export function listedOf(
  { id, makerId, name = '', aliases = [] }: Product,
  makers: ReadonlyMap<string, Maker>,
): Listed {
  const maker = makers.get(makerId)
  const by = maker ? [maker.name, ...(maker.aliases ?? [])] : []
  const [first = name, ...others] = by.flatMap((m) => [name, ...aliases].map((n) => (n ? `${m} ${n}` : m)))
  // Blazer by Blazer, GSG-9 by GSG
  const isDouble = maker && (maker.name === name || name.startsWith(`${maker.name}-`))
  return { id, name: isDouble ? name : first, ...(maker && { maker: maker.name }), aliases: others }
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
    formerIds?: string[]
  }[]
}

/** The id of a variant, by the rule in lists/names/README.md: files hold it, so the rule never changes. */
const variantId = (v: AmmunitionTables['ammunitionVariants'][number], headSize: number | undefined) =>
  [
    v.ammunitionId,
    v.cartridgeId,
    v.bulletWeight && `${Math.round(v.bulletWeight * 1e6)}mg`,
    v.bulletType?.toLowerCase(),
    headSize && `${Math.round(headSize * 1e6)}um`,
  ]
    .filter(Boolean)
    .join('-')

/** Every variant of `tables`, a pellet once for each size of its head. */
function variantsOf(
  { ammunition, ammunitionVariants }: AmmunitionTables,
  makers: ReadonlyMap<string, Maker>,
): ListedAmmunition[] {
  const products = new Map(ammunition.map((a) => [a.id, a]))
  return ammunitionVariants.flatMap((variant) => {
    const { ammunitionId, headSizes = [undefined], cartridgeId, bulletWeight, bulletType, formerIds } = variant
    const product = products.get(ammunitionId)
    if (!product) return []
    return headSizes.map((headSize) => ({
      ...listedOf(product, makers),
      id: listedId(variantId(variant, headSize)),
      kind: product.type === 'pellet' ? 'pellet' : 'factory',
      ...(cartridgeId !== undefined && { cartridgeId }),
      ...(bulletWeight !== undefined && { bulletWeight: weightOf(bulletWeight) }),
      ...(bulletType !== undefined && { bullet: bulletType }),
      ...(headSize !== undefined && { headSize: si<'length'>(headSize) }),
      ...(formerIds && { formerIds: formerIds.map(listedId) }),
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
    .map(({ diameter, weight, ...b }) => ({
      ...listedOf(b, makers),
      ...(diameter !== undefined && { diameter }),
      ...(weight !== undefined && { weight: weightOf(weight) }),
    }))
    .toSorted(byName)
}

/** About a thousandth of an inch, m: bullets that differ less are of one calibre. */
const calibreStep = 0.03e-3

/** One of unknown diameter comes after those up to three steps off, as lead bullets are, and before the next calibre. */
const unknownSteps = 3.5

/** How far a bullet is from `calibre`, the largest one the cartridge allows, both in metres: a .308 bullet has 7.82 mm of 7.85. A thicker one is further off. */
export const stepsFrom = (calibre: number, diameter: number | undefined): number =>
  diameter === undefined
    ? unknownSteps
    : Math.floor((diameter > calibre ? 2 * (diameter - calibre) : calibre - diameter) / calibreStep)

export async function loadListedPowders(): Promise<readonly Listed[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/powders.json')])
  return tables.powders.map((p) => listedOf(p, makers)).toSorted(byName)
}

export async function loadListedPrimers(): Promise<readonly ListedPrimer[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/primers.json')])
  const primers: (Product & Pick<ListedPrimer, 'size' | 'kind'>)[] = tables.primers
  return primers
    .map((p) => ({ ...listedOf(p, makers), size: p.size, ...(p.kind && { kind: p.kind }) }))
    .toSorted(byName)
}

export async function loadListedCases(): Promise<readonly ListedCase[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/cases.json')])
  const cases: (Product & Pick<ListedCase, 'cartridgeIds' | 'primerSize'> & { line?: string })[] = [
    ...tables.cases,
    ...tables.headStamps,
  ]
  return cases
    .map(({ line, cartridgeIds, primerSize, ...c }) => ({
      ...listedOf({ ...c, ...(line && { name: line }) }, makers),
      ...(cartridgeIds && { cartridgeIds }),
      ...(primerSize && { primerSize }),
    }))
    .toSorted(byName)
}

export async function loadListedOptics(): Promise<readonly ListedOptic[]> {
  const [makers, { default: tables }] = await Promise.all([makersById(), import('./lists/names/optics.json')])
  const optics: (Product & Pick<ListedOptic, 'type' | 'clicks'>)[] = tables.optics
  return optics
    .map((o) => ({ ...listedOf(o, makers), type: o.type, ...(o.clicks && { clicks: o.clicks }) }))
    .toSorted(byName)
}
