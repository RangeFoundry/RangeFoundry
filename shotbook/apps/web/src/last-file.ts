/** When the sessions were last saved to a file, and whether they changed since: known on this device only, as no file can say it. */
import { useEffect } from 'react'
import { readStored, writeStored } from './stored.ts'

const [fileKey, sameKey, laterKey] = ['shotbook.fileAt', 'shotbook.fileHolds', 'shotbook.fileLater']

/** How long the reminder waits after a file, and after "Later", ms. */
const quiet = 28 * 24 * 3600 * 1000

const timeIn = (key: string): number | undefined => Number(readStored(key)) || undefined

/** Notes that a file has held the sessions since the time `at`, ms. */
export const noteFile = (at: number): void => writeStored(fileKey, String(at))

/** While a file holds the sessions as they are now, notes which save of this browser that was: a later one has something else. */
export function useNoteSame(isInFile: boolean, storedAt: Date | undefined): void {
  useEffect(() => {
    if (isInFile && storedAt) writeStored(sameKey, String(storedAt.getTime()))
  }, [isInFile, storedAt])
}

/** The user said "Later" to the reminder. */
export const remindLater = (): void => writeStored(laterKey, String(Date.now()))

/** Whether to remind of a file, for sessions this browser stored last at `storedAt`, and when the last one was saved, where that is known. */
export function fileReminder(storedAt: Date | undefined, now: number): { isDue: boolean; last: Date | undefined } {
  const [last, later] = [timeIn(fileKey), timeIn(laterKey)]
  const isQuiet = [last, later].some((at) => at !== undefined && now - at < quiet)
  const isDue = !isQuiet && storedAt !== undefined && storedAt.getTime() !== timeIn(sameKey)
  return { isDue, last: last === undefined ? undefined : new Date(last) }
}
