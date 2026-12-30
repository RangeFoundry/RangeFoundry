/** Adding, changing, deleting and joining the ammunition the user entered. */
import type { Batch, OwnAmmunition, ShotbookFile } from './model.ts'
import { isListedId } from './own-ammunition.ts'
import { joinedOwn } from './own-face-edit.ts'
import { plainText } from './setup.ts'

export const isLot = (a: string | undefined, b: string | undefined): boolean =>
  a !== undefined && plainText(a) === plainText(b)

/** The batch of the ammunition that is called `lot`; undefined where a lot is only a name. */
export const batchOf = ({ batches = [] }: Pick<OwnAmmunition, 'batches'>, lot: string | undefined): Batch | undefined =>
  batches.find((b) => isLot(b.lot, lot))

/** The batches of the ammunition, that loaded last first; of one day, that entered last. */
export const newestBatches = ({ batches = [] }: Pick<OwnAmmunition, 'batches'> = {}): Batch[] =>
  batches.toReversed().toSorted((a, b) => (b.loadedOn ?? '').localeCompare(a.loadedOn ?? ''))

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

const valuesIn = (own: OwnAmmunition) =>
  [own, own.load ?? {}, ...(own.batches ?? [])].reduce((n, values) => n + Object.keys(values).length, 0)

/** The batches of `own` with the values they lack from those of the same name in `other`, then those of `other` it does not have. */
const filledBatches = (own: OwnAmmunition, other: OwnAmmunition): Batch[] => [
  ...(own.batches ?? []).map((b) => ({ ...batchOf(other, b.lot), ...b })),
  ...(other.batches ?? []).filter((b) => !batchOf(own, b.lot)),
]

/** `own` with the values it lacks from `other`, the same ammunition from another file: it may have been passed on without its load before. */
function filledFrom(own: OwnAmmunition, other: OwnAmmunition): OwnAmmunition {
  if (own.kind !== other.kind) return own
  const { overallLength: _, baseToOgive: __, ...unsized } = other.load ?? {}
  // a load has one length
  const hasLength = (own.load?.overallLength ?? own.load?.baseToOgive) !== undefined
  const load = { ...(hasLength ? unsized : other.load), ...own.load }
  const batches = filledBatches(own, other)
  const filled = {
    ...other,
    ...own,
    ...(Object.keys(load).length > 0 && { load }),
    ...(batches.length > 0 && { batches }),
  }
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

/** The ammunition of the user's own in `file` that has another value in `other`; a batch that only one of them has is no other value. */
export function differingAmmunition(
  { ammunition = [] }: Pick<ShotbookFile, 'ammunition'>,
  other: Pick<ShotbookFile, 'ammunition'>,
): OwnAmmunition[] {
  return ammunition.filter((own) => {
    const theirs = other.ammunition?.find((a) => a.id === own.id)
    if (!theirs || isListedId(own.id)) return false
    const filled = filledFrom(own, theirs)
    const load = { ...filled.load }
    const { batches = [] } = filled
    const changed = {
      ...filled,
      ...theirs,
      load: { ...load, ...theirs.load },
      batches: batches.map((b) => ({ ...b, ...batchOf(theirs, b.lot), lot: b.lot })),
    }
    return JSON.stringify(changed) !== JSON.stringify({ ...filled, load, batches })
  })
}
