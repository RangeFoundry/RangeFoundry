import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const isRunning = (pid: number): boolean => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}

/** Deletes the results of the runs that ended, each in a folder named by its process; anything else stays. */
export default function clearRuns(): void {
  const folder = join(import.meta.dirname, '../test-results')
  for (const run of readdirSync(folder))
    if (/^\d+$/.test(run) && !isRunning(Number(run))) rmSync(join(folder, run), { recursive: true, force: true })
}
