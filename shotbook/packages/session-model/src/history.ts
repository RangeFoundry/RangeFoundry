/** One undo history for anything that is replaced as a whole: what it was before each change, and what Undo took it back from. */

export interface StepHistory<S> {
  /** What came before each change, the last one at the end. */
  past: readonly S[]
  /** What Undo took back, the next one to bring again first. */
  future: readonly S[]
  /** What the last change belongs to, such as the field being typed in or the mark the arrows move: the next change of it is the same step. */
  run?: string | undefined
}

export const noHistory: StepHistory<never> = { past: [], future: [] }

/** So many changes can be undone; older ones are dropped. */
export const historyLimit = 100

/** `h` after a change of `now`, which starts a step unless it goes on with the `run` of the last one; nothing is left to redo. */
export const recorded = <S>(h: StepHistory<S>, now: S, run?: string): StepHistory<S> => ({
  past: run !== undefined && run === h.run ? h.past : [...h.past, now].slice(-historyLimit),
  future: [],
  run,
})

/** What a step goes `to`, and the history there. */
export interface Stepped<S> {
  to: S
  history: StepHistory<S>
}

/** One step back from `now`; undefined when there is none. The next change starts a step of its own. */
export function undone<S>({ past, future }: StepHistory<S>, now: S): Stepped<S> | undefined {
  const to = past.at(-1)
  return to && { to, history: { past: past.slice(0, -1), future: [now, ...future], run: undefined } }
}

/** One step forward again from `now`; undefined when there is none. */
export function redone<S>({ past, future }: StepHistory<S>, now: S): Stepped<S> | undefined {
  const [to, ...rest] = future
  return to && { to, history: { past: [...past, now], future: rest, run: undefined } }
}
