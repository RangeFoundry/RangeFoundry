/** Adding, changing and deleting the ammunition the user entered. */
import type { OwnAmmunition, ShotbookFile } from './model.ts'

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
