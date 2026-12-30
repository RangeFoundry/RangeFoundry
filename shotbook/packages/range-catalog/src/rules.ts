/** Which cartridges the rules of a discipline ask for, resolved from what they state: a diameter range, a case length or names. */
import type {
  Cartridge,
  CartridgeKind,
  CartridgeRule,
  CartridgeSelector,
  Discipline,
  Length,
  Range,
} from './catalog.ts'
import { compareDisciplines } from './competition-order.ts'
import type { FitCatalog } from './fits.ts'
import { disciplinesNaming } from './named-cartridges.ts'
import { withinStated } from './stated-calibre.ts'

const inside = (v: Length | undefined, r: Range | undefined) =>
  r === undefined || (v !== undefined && v.value >= (r.min ?? 0) && v.value <= (r.max ?? Number.POSITIVE_INFINITY))

const isOutside = (v: Length | undefined, r: Range | undefined) => v !== undefined && !inside(v, r)

const matches = (c: Cartridge, s: CartridgeSelector): boolean =>
  'cartridges' in s
    ? s.cartridges.includes(c.id)
    : c.kind === s.kind &&
      !s.except?.includes(c.id) &&
      inside(c.bulletDiameter, s.bullet) &&
      inside(c.caseLength, s.case)

/** Whether the rule asks for certain guns: most are service or historic arms. */
const asksForGuns = ({ conditions = [] }: CartridgeRule) =>
  conditions.some((x) => x === 'original' || x === 'converted' || x === 'gun')

/** Whether the size of `c` is not enough, as C.I.P. does not list it and the rules ask for a case it is not. */
const needsOtherCase = ({ cases }: CartridgeRule, { origin }: Cartridge): boolean => {
  if (!origin || !cases || cases === 'unread') return false
  if (cases === 'factory') return origin.by === 'wildcat'
  return cases !== 'listed' || origin.by !== 'saami'
}

/** Whether `c` is within the calibre limits; false also where a size they ask about is unknown, and where only the size of a cartridge that C.I.P. does not list fits, but they ask for other cases or for certain guns: nothing says that those guns shoot it. */
export const covers = (rule: CartridgeRule, c: Cartridge): boolean =>
  rule.any.some(
    (s) => matches(c, s) && ('cartridges' in s || !c.origin || !(asksForGuns(rule) || needsOtherCase(rule, c))),
  )

/** Whether `c`, or any cartridge, within the limits is allowed: they were read in a rule book and ask for nothing else. One C.I.P. does not list is not, where nobody has read which cases they ask for. */
export const settles = (rule: CartridgeRule, c?: Cartridge): boolean =>
  rule.read !== undefined && rule.conditions === undefined && !(c?.origin && rule.cases === 'unread')

/** Whether the rules allow `c`. False also when they ask for more than a calibre, such as the original one of the gun, or were not read in a rule book. */
export const allows = (rule: CartridgeRule, c: Cartridge): boolean => settles(rule, c) && covers(rule, c)

/** Whether the rules name `c` itself, not only its size. */
export const names = (rule: CartridgeRule, c: Cartridge): boolean =>
  rule.any.some((s) => 'cartridges' in s && s.cartridges.includes(c.id))

/** Whether `c` is clearly none the rules ask for: not named, and left out by name, of another size or a pellet where they ask for cartridges. A cartridge of an allowed size but another kind is not judged, nor the length of a case where the rules ask for others. */
export const excludes = (rule: CartridgeRule, c: Cartridge): boolean =>
  rule.any.every((s) =>
    'cartridges' in s
      ? !s.cartridges.includes(c.id)
      : s.except?.includes(c.id) ||
        (c.kind === 'air' && s.kind !== 'air') ||
        isOutside(c.bulletDiameter, s.bullet) ||
        (isOutside(c.caseLength, s.case) && !(c.kind === s.kind && needsOtherCase(rule, c))),
  )

/**
 * What to say against `c` where a rule that was read excludes it: `calibre` when it lies outside the calibre the rule
 * states, `cartridge` when that would not tell why, as the rule states none, or leaves out one of that calibre.
 */
export function objectionTo(rule: CartridgeRule, c: Cartridge): 'calibre' | 'cartridge' | undefined {
  if (!rule.read || !excludes(rule, c)) return undefined
  const byName = rule.any.some((s) => 'except' in s && s.except?.includes(c.id))
  return rule.calibre === undefined || byName || withinStated(rule.calibre, c) ? 'cartridge' : 'calibre'
}

/** The cartridges within the limits of `rule`, common ones first; none that it does not allow where it allows the others. */
export const cartridgesOf = (rule: CartridgeRule, cartridges: readonly Cartridge[]): Cartridge[] =>
  cartridges
    .filter((c) => covers(rule, c) && settles(rule, c) === settles(rule))
    .toSorted((a, b) => (a.common ?? 3) - (b.common ?? 3))

/** A discipline a cartridge goes with. */
export interface DisciplineFit {
  discipline: Discipline
  /** The rules allow it. Else they ask for more, or the limit was not read in a rule book. */
  allowed: boolean
  /** The name of the discipline or its rule holds the cartridge itself. */
  named: boolean
  /** None where only the name of the discipline holds the cartridge. */
  rule?: CartridgeRule | undefined
}

/** A pistol shot as a carbine: a special match, whatever its firearm. The data has no mark for it, only the names. */
const withStock = /anschlagschaft|carbine kit/i

/** Whether `discipline` is shot with a musket, a matchlock or a shotgun, whose holes can be wider than those of all other guns. The data has no mark for it, only the names, for the matches of the MLAIC those of the match. */
export const isWideBore = ({ name }: Pick<Discipline, 'name'>): boolean =>
  /musk|luntenschlo|flinte|mi[gq]uelet|tanegashima|hizadai|tanzutsu/i.test(name)

const firearmOf: Partial<Record<CartridgeKind, Discipline['firearm']>> = { rifle: 'rifle', handgun: 'pistol' }

/**
 * The disciplines `cartridge`, one of `cartridges`, goes with: by `place`, the lowest first, then those that name it,
 * then those for its usual firearm, then those whose rule covers the fewest cartridges, the closest match. A carbine
 * match for handgun cartridges comes after the pistol matches.
 */
export function disciplinesFor(
  cartridge: Cartridge,
  { cartridges, rules, disciplines }: Omit<FitCatalog, 'faces'>,
  place: (d: Discipline) => number = () => 0,
): DisciplineFit[] {
  const covering = rules.filter((r) => covers(r, cartridge))
  const ruleOf = new Map(covering.flatMap((rule) => rule.disciplines.map((id) => [id, rule] as const)))
  const width = new Map(covering.map((rule) => [rule, cartridges.filter((c) => covers(rule, c)).length]))
  const widthOf = ({ rule }: DisciplineFit) => (rule && width.get(rule)) ?? cartridges.length
  const naming = new Set(disciplinesNaming(cartridge, cartridges, disciplines))
  const usual = cartridge.kind && firearmOf[cartridge.kind]
  const otherFirearm = ({ firearm, name }: Discipline) => {
    if (!usual || (firearm === usual && !withStock.test(name))) return 0
    if (firearm === usual) return 1
    return firearm ? 2 : 1
  }
  return disciplines
    .flatMap((discipline): DisciplineFit[] => {
      const rule = ruleOf.get(discipline.id)
      const inName = naming.has(discipline)
      if (!rule && !inName) return []
      const named = inName || (rule !== undefined && names(rule, cartridge))
      return [{ discipline, allowed: rule !== undefined && settles(rule, cartridge), named, rule }]
    })
    .toSorted(
      (a, b) =>
        place(a.discipline) - place(b.discipline) ||
        Number(b.named) - Number(a.named) ||
        otherFirearm(a.discipline) - otherFirearm(b.discipline) ||
        widthOf(a) - widthOf(b) ||
        compareDisciplines(a.discipline, b.discipline),
    )
}
