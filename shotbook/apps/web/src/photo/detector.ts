/** The page's side of the photo worker. */

import type { StraightPicture } from '@rangefoundry/photo-marks'
import { message } from '@rangefoundry/shotbook-texts'
import { stopKeeping } from './files.ts'
import {
  type Answer,
  type Detection,
  type DetectRequest,
  type ModelState,
  type OpenedPhoto,
  PhotoError,
  type Request,
  type StraightenRequest,
} from './protocol.ts'

export interface Detector {
  /** Decodes a photo, upright and scaled to the working size; rejects with a `PhotoError` for what the user can mend. */
  open: (file: File) => Promise<OpenedPhoto>
  /** The scale and the holes on the photo opened last. */
  detect: (request: DetectRequest) => Promise<Detection>
  /** The photo opened last as if taken square on, to keep it with the group. */
  straighten: (request: StraightenRequest) => Promise<StraightPicture>
  /** Ends the worker and frees the photo; calls still running stay unanswered. */
  close: () => void
}

/** The system can end a worker without a word, as when memory runs out: after this many seconds with no message a call fails. */
export const silentFor = 90

export function startDetector(onModel: (state: ModelState) => void): Detector {
  stopKeeping()
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  let last = 0
  let stopped: Error | undefined
  let silent = 0
  const stop = () => {
    worker.terminate()
    clearInterval(clock)
    stopped = new PhotoError(message('photo.stopped'))
    onModel({ loading: false, problem: message('model.stopped') })
    for (const call of waiting.values()) call.reject(stopped)
    waiting.clear()
  }
  // counted by ticks: the clock stands still with the worker while the device sleeps
  const clock = setInterval(() => {
    silent = waiting.size > 0 ? silent + 1 : 0
    if (silent >= silentFor) stop()
  }, 1000)
  worker.addEventListener('message', ({ data }: MessageEvent<Answer | ModelState>) => {
    silent = 0
    if ('loading' in data) {
      onModel(data)
      return
    }
    const call = waiting.get(data.id)
    waiting.delete(data.id)
    if ('error' in data)
      call?.reject(typeof data.error === 'string' ? new Error(data.error) : new PhotoError(data.error))
    else call?.resolve(data.result)
  })
  worker.addEventListener('error', stop)
  const ask = (request: Request): Promise<unknown> =>
    new Promise((resolve, reject) => {
      if (stopped) {
        reject(stopped)
        return
      }
      last += 1
      waiting.set(last, { resolve, reject })
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
      worker.postMessage({ id: last, request })
    })
  // oxlint-disable typescript/no-unsafe-type-assertion -- the worker answers each request with its own type
  return {
    open: (file) => ask({ open: file }) as Promise<OpenedPhoto>,
    detect: (request) => ask({ detect: request }) as Promise<Detection>,
    straighten: (request) => ask({ straighten: request }) as Promise<StraightPicture>,
    close: () => {
      clearInterval(clock)
      worker.terminate()
    },
  }
  // oxlint-enable typescript/no-unsafe-type-assertion
}
