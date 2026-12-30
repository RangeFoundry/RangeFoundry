/** When the working file is stored: each change at once, one save at a time, and again when that failed. The app says when to try again, and shows what it hears. */
import type { ShotbookFile } from '@rangefoundry/session-model'
import type { AutosaveStore } from './autosave.ts'
import { ChangedElsewhereError } from './error.ts'

/** A save that takes longer than this is reported as not stored, ms; one takes a few. */
const slowAfter = 2500

/** A save has not ended: the browser waits, such as for another tab that holds the storage. */
export class SlowSaveError extends Error {}

/** The changes the user made, by their number: a screen shows one a moment later. */
export interface Changes {
  /** Of the last one made. */
  made: { readonly current: number }
  /** Of the last one in the file. */
  shown: number
}

export interface SaverEvents {
  /** Asked before each save: once it ends, what belongs to the sessions but is kept elsewhere is there. It never rejects; undefined where there is nothing to wait for. */
  before?: () => Promise<void> | undefined
  /** Why the store does not hold what is shown here, or undefined once it does. */
  onResult: (error: unknown) => void
  /** When the saves under way began, ms; undefined once they have ended. */
  onSaving: (since: number | undefined) => void
  /** After each save. */
  onStored: () => void
  /** What the store holds: read from it, or saved to it. */
  onHeld: (file: ShotbookFile) => void
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Saves to `store`, one save at a time. */
export class Saver {
  readonly #store: AutosaveStore
  readonly #on: SaverEvents
  #latest: ShotbookFile | undefined
  #stored: ShotbookFile | undefined
  #busy = false
  /** The save under way has not begun to write. */
  #waits = false
  #held = true
  #shown = 0
  #since: number | undefined

  constructor(store: AutosaveStore, on: SaverEvents) {
    this.#store = store
    this.#on = on
  }

  /** One save at a time, so that an older file never lands after a newer one; `tried` failed just now. */
  async #run(tried?: ShotbookFile): Promise<void> {
    let file = this.#latest
    if (!file || file === this.#stored || file === tried) {
      this.#busy = false
      this.#since = undefined
      this.#on.onSaving(this.#since)
      return
    }
    this.#since ??= Date.now()
    this.#on.onSaving(this.#since)
    const slow = setTimeout(() => this.#on.onResult(new SlowSaveError()), slowAfter)
    try {
      // no wait without need: the page may go away right after a change
      const ready = this.#on.before?.()
      if (ready) {
        this.#waits = true
        await ready
        this.#waits = false
        // what was changed meanwhile goes too: it must not wait again
        file = this.#latest ?? file
      }
      await this.#store.save(file)
      this.#stored = file
      this.#on.onHeld(file)
      this.#on.onResult(undefined)
      this.#on.onStored()
    } catch (error) {
      this.#on.onResult(error)
    } finally {
      clearTimeout(slow)
    }
    await this.#run(file)
  }

  /** Whether no other tab changed the stored copy, as far as it can be read. */
  async #untouched(): Promise<boolean> {
    try {
      if (await this.#store.changedElsewhere()) {
        this.#on.onResult(new ChangedElsewhereError())
        return false
      }
      // the other tab may have taken its change back
      if (this.#latest === this.#stored) this.#on.onResult(undefined)
      return true
    } catch (error) {
      // only the reading failed: the next save tells
      console.error(error)
      return false
    }
  }

  /** `file` was read from the store; an `old` copy still has to be written anew. */
  loaded = (file: ShotbookFile, old: boolean): void => {
    this.#on.onHeld(file)
    if (old) return
    this.#stored = file
    this.#latest = file
  }

  save(file: ShotbookFile, shown: number): void {
    this.#latest = file
    this.#shown = shown
    this.#held = false
    this.retry()
  }

  /** Tries again to store what is not stored yet. */
  retry = (): void => {
    if (this.#busy) return
    this.#busy = true
    void this.#run()
  }

  /** Nothing is saved until the next `save`: the store holds something else than what is shown. */
  hold(): void {
    this.#held = true
  }

  /** Whether the store holds the sessions with the change `made`, also after what another tab did; waits for a save under way, unless that one waits itself: for who asks, maybe. */
  async holds(made: Changes['made']): Promise<boolean> {
    const until = Date.now() + slowAfter
    const early = () => !this.#held && (this.#busy || this.#shown !== made.current)
    while (early()) {
      if (this.#waits || Date.now() > until) return false
      await wait(10)
    }
    return !this.#held && this.#latest === this.#stored && (await this.#untouched())
  }

  /** Finds out whether another tab changed the stored copy, and changes nothing; whether the store holds what is shown. */
  async check(): Promise<boolean> {
    return (await this.#untouched()) && this.#latest === this.#stored
  }
}
