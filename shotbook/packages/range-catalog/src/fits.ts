/** Which cartridges, target faces, disciplines and distances go together, by the catalogue and by what was shot before. */
import type { Cartridge, CartridgeRule, Discipline, TargetFace } from './catalog.ts'
import { cartridgesNamedIn } from './named-cartridges.ts'
import { covers, excludes, names, settles } from './rules.ts'

/** What a group is shot with, as far as it is set. */
export interface Setup {
  cartridgeId?: string | undefined
  faceId?: string | undefined
  disciplineId?: string | undefined
  /** m */
  distance?: number | undefined
}

export type SetupPart = keyof Setup

export interface FitCatalog {
  cartridges: readonly Cartridge[]
  faces: readonly TargetFace[]
  disciplines: readonly Discipline[]
  rules: readonly CartridgeRule[]
}

/** Entries that go with the same set values for the same reason, best first. */
export interface Fit {
  /** `rules`: the rules of the discipline allow it; `limits`: it is within their calibre limits, but they ask for more or were not read in a rule book; `fits`: the catalogue links them; `before`: shot together before. */
  reason: 'rules' | 'limits' | 'fits' | 'before'
  /** The set values the entries go with. */
  by: SetupPart[]
  /** Ids; distances as the text of their m. */
  values: string[]
}

/** Values that go together: a face at the distance of an event, the discipline and its cartridge rule; or a group shot before. */
interface Row extends Setup {
  rule?: CartridgeRule | undefined
  before?: true
}

/** A chosen discipline says more than all others together; of the others, the more fit, the higher, and one alone the higher the fewer entries it goes with. */
const weights = { disciplineId: 12, faceId: 5, cartridgeId: 4, distance: 2 } as const
const parts = ['cartridgeId', 'faceId', 'disciplineId', 'distance'] as const
const reasons = ['rules', 'limits', 'fits', 'before'] as const

const metres = (d: { value: number }) => d.value / 1000

/** Whether the rules ask for pellets only. */
function asksForPellets({ any }: CartridgeRule, pellets: ReadonlySet<string>): boolean {
  return (
    any.length > 0 &&
    any.every((s) => ('cartridges' in s ? s.cartridges.every((id) => pellets.has(id)) : s.kind === 'air'))
  )
}

/** The faces shot in more disciplines with pellets than with cartridges; one without a rule says neither. */
function airFaces(disciplines: readonly Discipline[], withPellets: (id: string) => boolean | undefined): Set<string> {
  const balance = new Map<string, number>()
  for (const d of disciplines) {
    const pellets = withPellets(d.id)
    if (pellets === undefined) continue
    for (const faceId of new Set(d.targets.map((t) => t.faceId)))
      balance.set(faceId, (balance.get(faceId) ?? 0) + (pellets ? -1 : 1))
  }
  return new Set([...balance].flatMap(([faceId, n]) => (n < 0 ? [faceId] : [])))
}

/** `chosen` is the set discipline: only it links a face for air guns to a cartridge, or another face to a pellet. */
function catalogueRows({ cartridges, faces, disciplines, rules }: FitCatalog, chosen: string | undefined): Row[] {
  const pellets = new Set(cartridges.flatMap((c) => (c.kind === 'air' ? [c.id] : [])))
  const forAir = new Set(rules.filter((rule) => asksForPellets(rule, pellets)))
  const ruleOf = new Map(rules.flatMap((rule) => rule.disciplines.map((id) => [id, rule] as const)))
  const events = new Map(faces.flatMap((f) => f.events.map((e) => [`${f.id} ${e.id}`, metres(e.distance)] as const)))
  const air = airFaces(disciplines, (id) => {
    const rule = ruleOf.get(id)
    return rule && forAir.has(rule)
  })
  const shot = disciplines.flatMap((d): Row[] => {
    const own = { disciplineId: d.id, rule: ruleOf.get(d.id) }
    const withPellets = own.rule !== undefined && forAir.has(own.rule)
    return [
      { ...own, distance: metres(d.distance) },
      ...d.targets.map(({ faceId, eventId, distance }) => ({
        disciplineId: d.id,
        rule: air.has(faceId) === withPellets || d.id === chosen ? own.rule : undefined,
        faceId,
        distance: distance ? metres(distance) : events.get(`${faceId} ${eventId}`),
      })),
    ]
  })
  const unruled = disciplines.find((d) => d.id === chosen && !ruleOf.has(d.id))
  const named = unruled ? cartridgesNamedIn(unruled, cartridges) : []
  return [
    ...shot,
    ...named.map((c) => ({ disciplineId: chosen, cartridgeId: c.id })),
    ...faces.flatMap((f) => f.events.map((e) => ({ faceId: f.id, distance: metres(e.distance) }))),
  ]
}

/** An entry with the row that fits best. */
interface Found {
  value: string
  reason: Fit['reason']
  by: SetupPart[]
  weight: number
  /** Shot before with one of the set values. */
  before: boolean
  /** Every rule at this weight excludes the set cartridge. */
  against: boolean
  /** Rules at this weight that name it. */
  named: number
}

/** The entries for `part` a row gives, each with its reason and whether a rule names it. */
function entriesOf(
  row: Row,
  part: SetupPart,
  by: SetupPart[],
  cartridges: readonly Cartridge[],
): Pick<Found, 'value' | 'reason' | 'named'>[] {
  const { rule } = row
  if (row.before || part !== 'cartridgeId' || row.cartridgeId !== undefined) {
    const reason: Fit['reason'] = row.before ? 'before' : 'fits'
    return row[part] === undefined ? [] : [{ value: `${row[part]}`, reason, named: 0 }]
  }
  // a cartridge is shot at many distances: that alone links it to none
  if (!rule || by.every((p) => p === 'distance')) return []
  const chosen = by.includes('disciplineId')
  const why = (c: Cartridge): Fit['reason'] => (settles(rule, c) ? 'rules' : 'limits')
  return cartridges
    .filter((c) => covers(rule, c))
    .map((c) => ({ value: c.id, reason: chosen ? why(c) : 'fits', named: names(rule, c) ? 1 : 0 }))
}

/** What two rows say about one entry: the one that fits more, or the earlier. What the rules say stays, also where it was shot before with more of the set values. */
function joined(old: Found, one: Found): Found {
  const before = old.before || one.before
  if (one.weight > old.weight && one.before && (old.reason === 'rules' || old.reason === 'limits'))
    return { ...old, before, weight: one.weight }
  if (one.weight > old.weight) return { ...one, before }
  if (one.weight < old.weight || one.before) return { ...old, before }
  return { ...old, before, against: old.against && one.against, named: old.named + one.named }
}

/** `found`, best first, in sections of one reason and the same set values. */
function sectionsOf(
  found: Iterable<Found>,
  place: (value: string) => number,
  common: (value: string) => number,
): Fit[] {
  const sorted = [...found].toSorted(
    (a, b) =>
      b.weight - a.weight ||
      reasons.indexOf(a.reason) - reasons.indexOf(b.reason) ||
      Number(b.before) - Number(a.before) ||
      Number(a.against) - Number(b.against) ||
      common(a.value) - common(b.value) ||
      b.named - a.named ||
      place(a.value) - place(b.value),
  )
  const sections = new Map<string, Fit>()
  for (const { value, reason, by } of sorted) {
    const key = [reason, ...by].join(' ')
    const section = sections.get(key)
    if (section) section.values.push(value)
    else sections.set(key, { reason, by, values: [value] })
  }
  return [...sections.values()]
}

/** `cartridges`, those first that the rules of the most disciplines name. */
function mostNamed({ cartridges, rules }: FitCatalog): Cartridge[] {
  const uses = new Map<string, number>()
  for (const { any, disciplines } of rules)
    for (const id of new Set(any.flatMap((s) => ('cartridges' in s ? s.cartridges : []))))
      uses.set(id, (uses.get(id) ?? 0) + disciplines.length)
  return cartridges.toSorted((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0))
}

/** The place of an entry in its list, for a cartridge in the order of `mostNamed`, and how common it is: 1 the most. */
function orderOf(part: SetupPart, catalog: FitCatalog): [(value: string) => number, (value: string) => number] {
  if (part === 'distance') return [Number, () => 0]
  const { cartridges, faces, disciplines } = catalog
  const order = new Map(
    { cartridgeId: mostNamed(catalog), faceId: faces, disciplineId: disciplines }[part].map((r, i) => [r.id, i]),
  )
  const common = new Map(part === 'cartridgeId' ? cartridges.map((c) => [c.id, c.common]) : [])
  return [(id) => order.get(id) ?? Number.POSITIVE_INFINITY, (id) => common.get(id) ?? 3]
}

/** The entries for `part` that go with what `set` holds of the other three, in sections with their reason: the entries that fit most first. Empty when nothing is set. `history` is what was shot before, a row a group. */
export function fits(part: SetupPart, set: Setup, history: readonly Setup[], catalog: FitCatalog): Fit[] {
  const { cartridges, rules } = catalog
  const cartridge = cartridges.find((c) => c.id === set.cartridgeId)
  // judged once a rule: many rows share one
  const allowing = new Set(cartridge && rules.filter((r) => covers(r, cartridge)))
  const excluding = new Set(cartridge && rules.filter((r) => excludes(r, cartridge)))
  // a face for air guns leads to no pellet that the chosen discipline does not shoot
  const ruled = rules.find((r) => r.disciplines.some((id) => id === set.disciplineId))
  const offered = ruled ? cartridges.filter((c) => c.kind !== 'air' || covers(ruled, c)) : cartridges

  const agrees = (row: Row, p: SetupPart): boolean => {
    if (p === part || set[p] === undefined) return false
    if (p === 'distance') return Math.abs((row.distance ?? Number.NaN) - (set.distance ?? Number.NaN)) < 0.05
    if (p !== 'cartridgeId' || row.before) return row[p] === set[p]
    // a cartridge is shot at many distances: only what was shot before links the two
    return part !== 'distance' && row.rule !== undefined && allowing.has(row.rule)
  }

  const found = new Map<string, Found>()
  for (const row of [
    ...catalogueRows(catalog, set.disciplineId),
    ...history.map((h): Row => ({ ...h, before: true })),
  ]) {
    const by = parts.filter((p) => agrees(row, p))
    if (by.length === 0) continue
    const weight = by.reduce((sum, p) => sum + weights[p], 0)
    const against = row.rule !== undefined && excluding.has(row.rule)
    for (const entry of entriesOf(row, part, by, offered)) {
      const one = { ...entry, by, weight, before: row.before ?? false, against }
      const old = found.get(one.value)
      found.set(one.value, old ? joined(old, one) : one)
    }
  }

  return sectionsOf(found.values(), ...orderOf(part, catalog))
}
