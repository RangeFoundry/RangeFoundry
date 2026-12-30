/** The batches of an own load: each time it was loaded. A group names one by its lot, and keeps that name whatever happens to the batch. */
import type { Batch, Group, OwnAmmunition, Session, ShotbookFile } from './model.ts'
import { ammunitionOf } from './own-ammunition.ts'
import { batchOf, isLot, withOwnAmmunition } from './own-ammunition-edit.ts'

/** Whether another batch of `ammunition` than `own` is called `lot`, or all of it is: the groups that name none would get its details. */
export const isLotTaken = (ammunition: OwnAmmunition, lot: string, own?: string): boolean =>
  isLot(ammunition.lot, lot) || (batchOf(ammunition, lot) !== undefined && !isLot(own, lot))

/** `item` with `next` as its lot, where it has the lot `was` of the ammunition `id`. */
const renamed =
  (id: string, was: string, next: string) =>
  <T extends Group | Session>(item: T): T =>
    item.ammunitionId === id && isLot(item.lot, was) && item.lot !== next ? { ...item, lot: next } : item

/** `file` with `batch` for the ammunition `id`, in place of its batch `was` where one is given: its groups and sessions go with another name. */
export function withBatch(file: ShotbookFile, id: string, batch: Batch, was?: string): ShotbookFile {
  const ammunition = ammunitionOf(file, { ammunitionId: id })
  if (!ammunition) return file
  const { batches = [] } = ammunition
  const next = withOwnAmmunition(file, {
    ...ammunition,
    batches: was === undefined ? [...batches, batch] : batches.map((b) => (isLot(b.lot, was) ? batch : b)),
  })
  if (was === undefined) return next
  const move = renamed(id, was, batch.lot)
  return { ...next, sessions: next.sessions.map((s) => ({ ...move(s), groups: s.groups.map(move) })) }
}

/** `file` without the details of the batch `lot` of the ammunition `id`: its groups and sessions keep the name. */
export function withoutBatch(file: ShotbookFile, id: string, lot: string): ShotbookFile {
  const ammunition = ammunitionOf(file, { ammunitionId: id })
  if (!ammunition) return file
  const { batches = [], ...rest } = ammunition
  const kept = batches.filter((b) => !isLot(b.lot, lot))
  return withOwnAmmunition(file, { ...rest, ...(kept.length > 0 && { batches: kept }) })
}
