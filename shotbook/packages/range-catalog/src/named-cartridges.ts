/** Which cartridges the names of the disciplines hold. */
import type { Cartridge, Discipline } from './catalog.ts'
import { wordsOf } from './search.ts'

/** The words of `s` as search reads them, each with a space before and after. */
const fold = (s: string) => ` ${wordsOf(s).join(' ')} `

interface FoldedName {
  cartridge: Cartridge
  name: string
}

/** The names of each list of cartridges, folded once: folding them for every discipline takes a second. */
const foldedNames = new WeakMap<readonly Cartridge[], FoldedName[]>()

/** Pellets are left out: their aliases name the gun, and rules tell their disciplines. */
function namesOf(cartridges: readonly Cartridge[]): FoldedName[] {
  const known = foldedNames.get(cartridges)
  if (known) return known
  const folded = cartridges
    .filter((c) => c.kind !== 'air')
    .flatMap((cartridge) => [cartridge.name, ...(cartridge.aliases ?? [])].map((n) => ({ cartridge, name: fold(n) })))
  // a bare number such as the alias "36" is a calibre, a size or a course
  const worded = folded.filter(({ name }) => /\p{L}/u.test(name))
  foldedNames.set(cartridges, worded)
  return worded
}

/** The cartridges a discipline's name holds as whole words; of two that overlap the longer one, so ".32 S&W long" is no 32 S&W. */
export function cartridgesNamedIn(discipline: Discipline, cartridges: readonly Cartridge[]): Cartridge[] {
  const text = fold(discipline.name)
  const found = namesOf(cartridges).filter(({ name }) => text.includes(name))
  const longest = found.filter(({ name }) => !found.some((f) => f.name.length > name.length && f.name.includes(name)))
  return [...new Set(longest.map((f) => f.cartridge))]
}

/** The disciplines whose name holds `cartridge`, one of `cartridges`. */
export function disciplinesNaming(
  cartridge: Cartridge,
  cartridges: readonly Cartridge[],
  disciplines: readonly Discipline[],
): Discipline[] {
  const own = namesOf(cartridges).filter((n) => n.cartridge === cartridge)
  return disciplines.filter((d) => {
    const text = fold(d.name)
    return own.some(({ name }) => text.includes(name)) && cartridgesNamedIn(d, cartridges).includes(cartridge)
  })
}
