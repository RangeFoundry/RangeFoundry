/** The photos of the groups on this device: kept when their shots are added, and gone or back with them. */

import type { PhotoShots } from '@rangefoundry/photo-marks'
import type { GroupPhoto, PhotoStep } from '@rangefoundry/session-file'
import { type Group, newId, type Session } from '@rangefoundry/session-model'
import { useEffect, useEffectEvent, useState } from 'react'
import { beforeSessions, onSessionsStored, sessionsStored } from './autosave.ts'
import { sayNotDeleted } from './photo-failure.ts'

type Photos = typeof import('./photo-store.ts')

let last: Promise<unknown> = Promise.resolve()
/** Something was asked of the store. */
let asked = false
/** Runs `work` after what was asked of the store before: an Undo right after a change finds it done. */
function inOrder<T>(work: (photos: Photos) => Promise<T>): Promise<T> {
  asked = true
  const next = last.then(() => import('./photo-store.ts')).then(work)
  last = next.catch(() => undefined)
  return next
}

/** How long the sessions wait for a photo at most, ms: less than what is said to be a slow save. */
const longPut = 1000
/** The last change that may put a photo in, until it has ended. */
let putting: Promise<unknown> | undefined
/** {@link inOrder} for a change that may put a photo in: it is on the disk before the sessions that show it, which must change only after this call. */
function putFirst<T>(work: (photos: Photos) => Promise<T>): Promise<T> {
  const next = inOrder(work)
  putting = last
  return next
}
/** Waits for `put`, but not again at a later save: it may hang. */
async function putDone(put: Promise<unknown>): Promise<void> {
  const ends = new AbortController()
  const { signal } = ends
  await Promise.race([
    put,
    new Promise((go) => {
      setTimeout(go, longPut)
      // a phone may end a hidden app at any time: the shots go first then
      document.addEventListener('visibilitychange', go, { signal })
      window.addEventListener('pagehide', go, { signal })
    }),
  ])
  ends.abort()
  if (putting === put) putting = undefined
}
beforeSessions(() => (document.visibilityState === 'hidden' ? undefined : putting && putDone(putting)))

const log = (e: unknown) => console.error(e)

/** The groups whose photo the browser did not take. */
const refused = new Set<string>()
const keyOf = (sessionId: string, groupId: string) => `${sessionId} ${groupId}`

/** Says which photos the browser did not take or did not delete. */
function sayRefused(added: readonly GroupPhoto[], deletes: boolean): void {
  for (const photo of added) {
    const key = keyOf(photo.sessionId, photo.groupId)
    refused.add(key)
    if (screen?.group === key) screen.show(undefined, true)
  }
  if (deletes) sayNotDeleted(true)
}

// what waited for the sessions; without the store loaded nothing waits
let settling = false
onSessionsStored(() => {
  if (!asked || settling) return
  settling = true
  inOrder(async ({ store }) => {
    settling = false
    try {
      await store.settle()
    } catch (e) {
      log(e)
      if (store.deletes()) sayNotDeleted(true)
    }
  }).catch((e: unknown) => {
    // the store did not load: the next save tries again
    settling = false
    log(e)
  })
})

const photoOf = (
  sessionId: string,
  group: Group,
  picture: NonNullable<PhotoShots['picture']>,
  bullet: number | undefined,
): GroupPhoto => ({
  ...picture,
  ...(bullet !== undefined && { bullet }),
  id: newId(),
  sessionId,
  groupId: group.id,
  places: group.shots.map(({ x, y }) => ({ x, y })),
})

/** A step that changed nothing, with `photo` in the store. */
function still(photo: GroupPhoto | undefined): PhotoStep {
  const step: PhotoStep = { photos: photo ? [photo] : [], gone: [], back: () => Promise.resolve(step) }
  return step
}

/** Takes `first` back, then again by turns; `onStep` hears of each, and `onError` of one the browser refused. */
function flipping(
  first: Promise<PhotoStep>,
  onError: (e: unknown, refusedStep: PhotoStep | undefined) => void,
  onStep: (step: PhotoStep) => void = () => undefined,
): () => void {
  let latest = first
  return () => {
    const before = latest
    let step: PhotoStep | undefined
    latest = putFirst(async () => {
      step = await before
      const next = await step.back()
      onStep(next)
      return next
    }).catch((e: unknown) => {
      onError(e, step)
      if (!step) return still(undefined)
      // the way forth again has nothing to do, and the next way back tries it once more
      const tried = step
      return { ...still(undefined), back: () => Promise.resolve(tried) }
    })
  }
}

/** Logs and says that `step` was not taken back: what it took out does not return, what it put in stays. */
function sayStuck(e: unknown, step: PhotoStep | undefined): void {
  log(e)
  if (step) sayRefused(step.gone, step.photos.length > 0)
}

/** Deletes photos by `work`; the way to put them back, and to delete them again. */
function taking(work: (photos: Photos) => Promise<PhotoStep>): () => void {
  const taken = inOrder(work).catch((e: unknown) => {
    log(e)
    sayNotDeleted(true)
    return still(undefined)
  })
  return flipping(taken, sayStuck, () => sayNotDeleted(false))
}

/** Deletes the photos of `groups`; the way to put them back, and to delete them again. */
export const takePhotos = (sessionId: string, groups: readonly Group[]): (() => void) =>
  taking(({ store }) => store.take(sessionId, groups))

/** Keeps the pictures of groups just added to a session, all or none; the way to delete them, and to put them back. */
export function addPhotos(
  sessionId: string,
  added: readonly { group: Group; picture: NonNullable<PhotoShots['picture']> }[],
): () => void {
  const photos = added.map(({ group, picture }) => photoOf(sessionId, group, picture, undefined))
  const kept = putFirst(async ({ store }) => {
    try {
      return await store.swap(undefined, photos)
    } catch (e) {
      log(e)
      sayRefused(photos, false)
      return still(undefined)
    }
  }).catch((e: unknown) => {
    log(e)
    return still(undefined)
  })
  return flipping(kept, sayStuck)
}

/** Copies the photos of `session` for its duplicate `to`, whose screens tell when the browser does not; the way to delete the copies, and to put them back. */
export function copyPhotos({ id, groups }: Session, to: string): () => void {
  const copied = putFirst(async ({ store }) => {
    try {
      return await store.copy(id, groups, { sessionId: to }, newId)
    } catch (e) {
      log(e)
      for (const group of groups) if (await store.find(id, group)) refused.add(keyOf(to, group.id))
      return still(undefined)
    }
  }).catch((e: unknown) => {
    log(e)
    return still(undefined)
  })
  return flipping(copied, sayStuck)
}

/** How long a save of the sessions is waited for, ms: a browser may store none at all. */
const longSave = 3000
/** How long the photo of a moved group stays at its old place too, ms: longer than the notice with the Undo. */
const undoTime = 10_000

/** Waits for a save of the sessions that is under way. */
const sessionsSaved = async (): Promise<void> => {
  if (await sessionsStored()) return
  await new Promise<void>((go) => {
    const end = () => {
      stop()
      clearTimeout(timer)
      go()
    }
    const stop = onSessionsStored(end)
    const timer = setTimeout(end, longSave)
  })
}

/**
 * Copies the photo of the group that `groupNow` finds in the session, for the group `to`, which it becomes; undefined when the browser does not take it, or the group is gone: then nothing has changed.
 * Call `moved` once the sessions say so too: only after them, and once Undo is over, the photo leaves its old place. Until then it is at both, so whatever fails in between loses none. It stays there too if the group is back by then.
 * shortcut: a page closed before that keeps the old copy, which nothing shows; delete it at the next start if that takes much room.
 */
export async function movePhoto(
  sessionId: string,
  groupNow: () => Group | undefined,
  to: { sessionId: string; groupId: string },
): Promise<{ moved: () => void; flip: () => void } | undefined> {
  await sessionsSaved()
  const copying = await inOrder(async ({ store }) => {
    const group = groupNow()
    return group && { old: await store.find(sessionId, group), copied: await store.copy(sessionId, [group], to, newId) }
  }).catch(log)
  if (!copying) return undefined
  const { old, copied } = copying
  let timer: ReturnType<typeof setTimeout> | undefined
  let back: (() => void) | undefined
  return {
    moved: () => {
      timer = setTimeout(() => {
        back = taking(async ({ store }) => {
          const group = groupNow()
          const isShown = group && (await store.find(sessionId, group))?.id === old?.id
          return isShown ? still(undefined) : store.swap(old, undefined)
        })
      }, undoTime)
    },
    flip: () => {
      clearTimeout(timer)
      back?.()
      flipping(Promise.resolve(copied), sayStuck)()
    },
  }
}

/** The bullets, m, that the holes on the kept photos of `groups` clearly speak for, by the id of the group. */
export const bulletsOf = (sessionId: string, groups: readonly Group[]): Promise<ReadonlyMap<string, number>> =>
  inOrder(async ({ store }) => {
    const photos = await Promise.all(groups.map((g) => store.find(sessionId, g)))
    return new Map(photos.flatMap((p) => (p?.bullet === undefined ? [] : [[p.groupId, p.bullet] as const])))
  })

export const photosUsed = () => inOrder(({ store }) => store.usage())
export const deleteAllPhotos = () => inOrder(({ store }) => store.clear())

/** The photo kept with the group on the screen. */
export interface PhotoOfGroup {
  /** With a URL to show it by. */
  photo: (GroupPhoto & { src: string }) | undefined
  /** The browser did not take the photo of the shots added last. */
  notKept: boolean
  /** Keeps the photo of shots just added to `group` in place of the one before, with the `bullet` its holes speak for; gives the way back. */
  keep: (group: Group, added: PhotoShots, bullet: number | undefined) => () => void
  remove: () => void
}

const urlOf = ({ picture }: GroupPhoto) => URL.createObjectURL(new Blob([picture], { type: 'image/jpeg' }))

/** The photo shown, and its URL, which is freed with it. */
function useShown(): [GroupPhoto | undefined, string | undefined, (photo: GroupPhoto | undefined) => void] {
  const [shown, setShown] = useState<{ photo: GroupPhoto; src: string }>()
  const src = shown?.src
  useEffect(() => () => (src === undefined ? undefined : URL.revokeObjectURL(src)), [src])
  return [shown?.photo, src, (photo) => setShown(photo && { photo, src: urlOf(photo) })]
}

/** The group on the screen with its shots now, and the way to show its photo: Undo may come after the screen was closed and opened again. */
let screen:
  | { group: string; shots: Group['shots']; show: (photo: GroupPhoto | undefined, notKept?: boolean) => void }
  | undefined

/** Notes on `photo` where the shots `on` a screen are: they may have moved or gone since it was asked for, and may again while it is noted, and the screen closed. */
async function followLast(
  store: Photos['store'],
  photo: GroupPhoto,
  on: Pick<NonNullable<typeof screen>, 'shots'>,
  isWanted: () => boolean,
): Promise<void> {
  const { shots } = on
  await store.follow(photo, shots).catch(log)
  if (isWanted() && on.shots !== shots) await followLast(store, photo, on, isWanted)
}

export function useGroupPhoto(
  sessionId: string,
  group: Group,
): Omit<PhotoOfGroup, 'remove'> & { remove: () => () => void } {
  const [photo, src, setPhoto] = useShown()
  const [notKept, setNotKept] = useState(false)
  const key = keyOf(sessionId, group.id)
  const onShow = useEffectEvent((next: GroupPhoto | undefined, isNotKept = false) => {
    setPhoto(next)
    setNotKept(isNotKept)
  })
  const find = useEffectEvent((mine: NonNullable<typeof screen>, isWanted: () => boolean) =>
    inOrder(async ({ store }) => {
      const found = await store.find(sessionId, group)
      if (found && isWanted()) await followLast(store, found, mine, isWanted)
      return found
    }),
  )
  const shotsNow = useEffectEvent(() => group.shots)
  useEffect(() => {
    /** Nothing newer is on the screen than what the store had. */
    let asStored = true
    const mine: NonNullable<typeof screen> = {
      group: key,
      shots: shotsNow(),
      show: (next, isNotKept) => {
        asStored = false
        onShow(next, isNotKept)
      },
    }
    screen = mine
    find(mine, () => asStored).then((found) => asStored && screen === mine && onShow(found, refused.has(key)), log)
    return () => {
      if (screen === mine) screen = undefined
    }
  }, [key])
  // the shots may all move or go: the photo stays with their group
  useEffect(() => {
    if (screen?.group === key) screen.shots = group.shots
    if (photo) putFirst(({ store }) => store.follow(photo, group.shots)).catch(log)
  }, [key, photo, group.shots])
  const show = (next: GroupPhoto | undefined, isNotKept?: boolean) => {
    if (screen?.group === key) screen.show(next, isNotKept)
  }
  /** Shows and stores what `work` puts in place of the photo, at first `next`; the way back, and forward again. */
  const change = (next: GroupPhoto | undefined, work: (photos: Photos) => Promise<PhotoStep>) => {
    show(next)
    refused.delete(key)
    const done = putFirst(work).catch((e: unknown) => {
      log(e)
      show(photo)
      sayNotDeleted(true)
      return still(photo)
    })
    return flipping(
      done,
      (e, step) => {
        log(e)
        // the one before, as long as the screen is open: the browser does not take it back
        show(step?.gone[0], true)
      },
      ({ photos: [now] }) => show(now),
    )
  }
  return {
    photo: photo && src !== undefined ? { ...photo, src } : undefined,
    notKept,
    keep: (after, { picture }, bullet) => {
      const next = picture && photoOf(sessionId, after, picture, bullet)
      return change(next, async ({ store }) => {
        try {
          if (!next) throw new Error('No picture.')
          return await store.swap(photo, next)
        } catch (e) {
          log(e)
          // the photo before goes with its shots
          show(undefined, true)
          return photo ? store.swap(photo, undefined) : still(undefined)
        }
      })
    },
    remove: () => change(undefined, ({ store }) => store.swap(photo, undefined)),
  }
}
