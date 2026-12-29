/** What becomes of several photos chosen together, as they are checked one after the other. */

import { useText } from '@rangefoundry/range-ui'
import type { Group, Session } from '@rangefoundry/session-model'
import { useRouter } from '@tanstack/react-router'
import { useBook } from './book.tsx'
import { useDisciplines } from './catalog.ts'
import {
  type Batch,
  type BatchPhoto,
  batchNow,
  setBatch,
  type Unsaved,
  unsavedIn,
  useBatch,
  useOpenUnsaved,
} from './unsaved.ts'

const isOpen = (p: BatchPhoto): boolean => !p.saved && !p.isSkipped

/** The places of the photos still to check besides the one at `at`, those after it first. */
export function openBeside({ photos }: Batch, at: number): number[] {
  const all = photos.flatMap((p, i) => (i !== at && isOpen(p) ? [i] : []))
  return [...all.filter((i) => i > at), ...all.filter((i) => i < at)]
}

/** The place of the photo whose group is `groupId` among those chosen together: that of `own`, not saved yet, or one saved; undefined for any other group. */
export function placeIn(
  batch: Batch | undefined,
  own: Pick<Unsaved, 'at'> | undefined,
  groupId: string,
): number | undefined {
  if (own) return own.at
  const at = batch?.photos.findIndex((p) => p.saved?.groupId === groupId) ?? -1
  return at < 0 ? undefined : at
}

/** Notes what became of the photo at `at`. */
export function notePhoto(at: number | undefined, change: Partial<BatchPhoto>): void {
  const batch = batchNow()
  if (batch && at !== undefined)
    setBatch({ ...batch, photos: batch.photos.map((p, i) => (i === at ? { ...p, ...change } : p)) })
}

/** How many photos are still to check besides that of the group `groupId`, which is `own` while it is not saved. */
export function useOpenBeside(own: Pick<Unsaved, 'at'> | undefined, groupId: string): number {
  const batch = useBatch()
  const at = placeIn(batch, own, groupId)
  return batch && at !== undefined ? openBeside(batch, at).length : 0
}

/** Where a photo is left for another one. */
export type LeftAt = Pick<Unsaved, 'session' | 'day'> & { at: number }

/** The photo of `group` as the one to leave; undefined where it is none of several. */
export function leftAt(session: Session, group: Group, own: Unsaved | undefined): LeftAt | undefined {
  const batch = batchNow()
  const at = placeIn(batch, own, group.id)
  return at === undefined ? undefined : { session, at, day: own?.day ?? batch?.photos[at]?.day ?? session.date }
}

/** Gives the unsaved group for the photo at `at` of `batch`: in the session that the one before went into where it is of the same day. */
export function useGroupFor(): (batch: Batch, at: number, before?: LeftAt) => Unsaved | undefined {
  const t = useText()
  const { file } = useBook()
  const disciplines = useDisciplines()
  return ({ photos, from, setup }, at, before) => {
    const photo = photos[at]
    // a test takes only what the user adds to it there
    const isNear = photo?.day === before?.day && before?.session.test === undefined
    const into = from ?? (isNear ? before?.session.id : undefined)
    const goal = photo && { ...photo, from, into, at, setup, disciplines }
    return goal && unsavedIn(file, goal.start, (n) => t('group.defaultName', { n }), goal)
  }
}

/** Goes from the photo `from` to the one the user wants, else to the next to check: in place of this screen with `replace`; after the last one to the session, but not while a skipped one can be reached only from here. */
export function useNextPhoto(): (from: LeftAt, replace: boolean) => void {
  const router = useRouter()
  const openUnsaved = useOpenUnsaved()
  const groupFor = useGroupFor()
  return (from, replace) => {
    const batch = batchNow()
    if (!batch) return
    const at = batch.next ?? openBeside(batch, from.at)[0]
    if (at === undefined) {
      if (batch.photos.every((p) => p.saved))
        void router.navigate({
          to: '/sessions/$sessionId',
          params: { sessionId: from.session.id },
          replace,
          ignoreBlocker: true,
        })
      return
    }
    const { saved } = batch.photos[at] ?? {}
    setBatch({ ...batch, next: undefined })
    notePhoto(at, { isSkipped: false })
    if (saved)
      void router.navigate({
        to: '/sessions/$sessionId/groups/$groupId',
        params: saved,
        replace,
        ignoreBlocker: true,
      })
    else {
      const next = groupFor(batch, at, from)
      if (next) openUnsaved(next, { replace, ignoreBlocker: true })
    }
  }
}
