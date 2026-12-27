/** When the sessions were last saved to a file, and whether they changed since: known on this device only, as no file can say it. */
import { useEffect } from 'react'
import { readStored, writeStored } from './stored.ts'

const [fileKey, downloadKey, sameKey, laterKey] = [
  'shotbook.fileAt',
  'shotbook.fileDownload',
  'shotbook.fileHolds',
  'shotbook.fileLater',
]

/** How long the reminder waits after a file, and after "Later", ms. */
const day = 24 * 3600 * 1000
const quiet = 28 * day

/** The time under `key`; one far ahead is of a clock that was wrong, one a little ahead of another tab. */
function timeIn(key: string, now: number): number | undefined {
  const at = Number(readStored(key))
  return at > 0 && at < now + day ? at : undefined
}

/** Notes that a file has held the sessions since the time `at`, ms; of a download only its start is known. */
export function noteFile(at: number, isDownload = false): void {
  writeStored(fileKey, String(at))
  writeStored(downloadKey, isDownload ? 'started' : undefined)
}

/** That file, or its sessions, are gone. */
export function forgetFile(): void {
  for (const key of [fileKey, downloadKey, sameKey, laterKey]) writeStored(key, undefined)
}

/** While a file holds the sessions as they are now, notes which save of this browser has the same, once one does: a later one has something else. */
export function useNoteSame(isInFile: boolean, heldAt: Date | undefined): void {
  useEffect(() => {
    if (isInFile && heldAt) writeStored(sameKey, String(heldAt.getTime()))
  }, [isInFile, heldAt])
}

/** The user said "Later" to the reminder. */
export const remindLater = (): void => writeStored(laterKey, String(Date.now()))

/** Whether to remind of a file, for sessions this browser stored last at `storedAt`, and when the last one was saved, where that is known. */
export function fileReminder(
  storedAt: Date | undefined,
  now: number,
): { isDue: boolean; last: Date | undefined; isDownload: boolean } {
  const [last, later] = [timeIn(fileKey, now), timeIn(laterKey, now)]
  const isQuiet = [last, later].some((at) => at !== undefined && now - at < quiet)
  const isDue = !isQuiet && storedAt !== undefined && String(storedAt.getTime()) !== readStored(sameKey)
  return { isDue, last: last === undefined ? undefined : new Date(last), isDownload: readStored(downloadKey) !== null }
}
