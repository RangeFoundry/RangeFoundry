/** The page's side of the photo worker. */

import type { StraightPicture } from '@rangefoundry/photo-marks'
import { message } from '@rangefoundry/shotbook-texts'
import { savesData } from './files.ts'
import {
  type Answer,
  type Detection,
  type DetectRequest,
  type ModelState,
  type OpenedPhoto,
  PhotoError,
  type Request,
  type RoundPatch,
  type StraightenRequest,
} from './protocol.ts'

export interface Detector {
  /** Decodes a photo, upright and scaled to the working size; rejects with a `PhotoError` for what the user can mend. */
  open: (file: File) => Promise<OpenedPhoto>
  /** The scale and the holes on the photo opened last. */
  detect: (request: DetectRequest) => Promise<Detection>
  /** The photo opened last as if taken square on, to keep it with the group. */
  straighten: (request: StraightenRequest) => Promise<StraightPicture>
  /** The round patches on the photo opened last; only while no search runs, which it would replace. */
  patches: () => Promise<RoundPatch[]>
  /** Ends the worker and frees the photo, once the model is there or cannot come, or at once with `now`; calls still running, and later ones, stay unanswered. */
  close: (now?: boolean) => void
}

/** The system can end a worker without a word, as when memory runs out: after this many seconds with no message a call fails. */
export const silentFor = 90

/** A worker whose screen closed while it loads the model: the next screen takes it, so that the download goes on. */
let spare: { worker: Worker; state: ModelState; last: number } | undefined

/** Keeps `worker` until it has the model or cannot get it, or a screen takes it. */
function keepLoading(worker: Worker, state: ModelState, last: number): void {
  const own = { worker, state, last }
  spare = own
  const end = () => {
    if (spare !== own) return
    worker.terminate()
    spare = undefined
  }
  worker.addEventListener('message', ({ data }: MessageEvent<Answer | ModelState>) => {
    if (!('loading' in data)) return
    own.state = data
    if (!data.loading) end()
  })
  worker.addEventListener('error', end)
}

/** How many screens have a detector. */
let inUse = 0

/** Downloads the model in the background, unless a screen does; Photo goes on with it when it opens. */
export function loadAhead(): void {
  if (inUse === 0 && !spare) startDetector(() => undefined).close()
}

export function startDetector(onModel: (state: ModelState) => void): Detector {
  const worker = spare?.worker ?? new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  // with a data saver on the model waits for the first search
  let state: ModelState = spare?.state ?? { loading: !savesData() }
  // counted on: a worker taken again may still answer a call of the screen before
  let last = spare?.last ?? 0
  if (spare) onModel(state)
  spare = undefined
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  let stopped: Error | undefined
  let closed = false
  let silent = 0
  inUse += 1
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
      state = data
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
      // its worker may be the next screen's, which counts on from the same number
      if (closed) return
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
    patches: () => ask({ patches: true }) as Promise<RoundPatch[]>,
    close: (now = false) => {
      closed = true
      inUse -= 1
      clearInterval(clock)
      if (state.loading && !stopped && !spare && !now) keepLoading(worker, state, last)
      else worker.terminate()
    },
  }
  // oxlint-enable typescript/no-unsafe-type-assertion
}
