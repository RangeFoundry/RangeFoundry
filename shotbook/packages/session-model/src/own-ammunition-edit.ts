/** Adding, changing, deleting and joining the ammunition the user entered. */
import type { OwnAmmunition, ShotbookFile } from './model.ts'
import { isListedId } from './own-ammunition.ts'
import { joinedOwn } from './own-face-edit.ts'

/** `file` with `ammunition`, in place of the one with its id. */
export function withOwnAmmunition(file: ShotbookFile, ammunition: OwnAmmunition): ShotbookFile {
  const { ammunition: all = [] } = file
  const isKnown = all.some((a) => a.id === ammunition.id)
  return {
    ...file,
    ammunition: isKnown ? all.map((a) => (a.id === ammunition.id ? ammunition : a)) : [...all, ammunition],
  }
}

/** `file` that no longer offers the ammunition `id`. */
export const withoutOwnAmmunition = (file: ShotbookFile, id: string): ShotbookFile => ({
  ...file,
  ammunition: (file.ammunition ?? []).map((a) => (a.id === id ? { ...a, retired: true } : a)),
})

const valuesIn = (own: OwnAmmunition) => Object.keys(own).length + Object.keys(own.load ?? {}).length

/** `own` with the values it lacks from `other`, the same ammunition from another file: it may have been passed on without its load before. */
function filledFrom(own: OwnAmmunition, other: OwnAmmunition): OwnAmmunition {
  if (own.kind !== other.kind) return own
  const { overallLength: _, baseToOgive: __, ...unsized } = other.load ?? {}
  // a load has one length
  const hasLength = (own.load?.overallLength ?? own.load?.baseToOgive) !== undefined
  const load = { ...(hasLength ? unsized : other.load), ...own.load }
  const filled = { ...other, ...own, ...(Object.keys(load).length > 0 && { load }) }
  return valuesIn(filled) === valuesIn(own) ? own : filled
}

/** `here` joined with `theirs` as {@link joinedOwn}, and with the values it lacks; what is here is never overwritten. */
export function joinedAmmunition(
  here: readonly OwnAmmunition[] = [],
  theirs: readonly OwnAmmunition[] = [],
): OwnAmmunition[] | undefined {
  const others = new Map(theirs.map((a) => [a.id, a]))
  const filled = here.map((a) => filledFrom(a, others.get(a.id) ?? a))
  return joinedOwn(filled, theirs) ?? (filled.some((a, i) => a !== here[i]) ? filled : undefined)
}

/** The ammunition of the user's own in `file` that has another value in `other`. */
export function differingAmmunition(
  { ammunition = [] }: Pick<ShotbookFile, 'ammunition'>,
  other: Pick<ShotbookFile, 'ammunition'>,
): OwnAmmunition[] {
  return ammunition.filter((own) => {
    const theirs = other.ammunition?.find((a) => a.id === own.id)
    if (!theirs || isListedId(own.id)) return false
    const filled = filledFrom(own, theirs)
    const load = { ...filled.load }
    const changed = { ...filled, ...theirs, load: { ...load, ...theirs.load } }
    return JSON.stringify(changed) !== JSON.stringify({ ...filled, load })
  })
}
