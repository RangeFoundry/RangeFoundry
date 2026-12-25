import { expect, it } from 'vitest'
import { historyLimit, noHistory, recorded, redone, type StepHistory, type Stepped, undone } from '../src/index.ts'

const step = (n: number) => ({ n })
type Step = ReturnType<typeof step>

/** `n` counted from 0 up by single changes. */
const counted = (n: number) =>
  Array.from({ length: n }, (_, i) => step(i)).reduce<StepHistory<Step>>((h, s) => recorded(h, s), noHistory)

/** Takes `way` until nothing is left, and names each place. */
function all(way: typeof undone<Step>, from: Stepped<Step>): [number[], Stepped<Step>] {
  const seen: number[] = []
  let at = from
  for (let next = way(at.history, at.to); next; next = way(at.history, at.to)) {
    at = next
    seen.push(at.to.n)
  }
  return [seen, at]
}

it('goes back one change at a time and forward again', () => {
  const [back, first] = all(undone, { to: step(3), history: counted(3) })
  expect(back).toEqual([2, 1, 0])
  const [forward, last] = all(redone, first)
  expect(forward).toEqual([1, 2, 3])
  expect(last.history).toEqual(counted(3))
  expect(undone<Step>(noHistory, step(0))).toBeUndefined()
})

it('leaves nothing to redo after a change', () => {
  const back = undone(counted(2), step(2))
  expect(back?.history.future).toEqual([step(2)])
  expect(recorded(back?.history ?? noHistory, step(1)).future).toEqual([])
})

it('joins the changes of one run, and starts anew for another, for none and after Undo and Redo', () => {
  const typed = [step(1), step(2)].reduce<StepHistory<Step>>(
    (h, s) => recorded(h, s, 'name'),
    recorded(noHistory, step(0), 'name'),
  )
  expect(typed.past).toEqual([step(0)])
  expect(recorded(typed, step(3), 'note').past).toHaveLength(2)
  expect(recorded(recorded(typed, step(3)), step(4)).past).toHaveLength(3)
  const back = undone(typed, step(3))
  expect(recorded(back?.history ?? noHistory, step(0), 'name').past).toEqual([step(0)])
  const again = back && redone(back.history, back.to)
  expect(recorded(again?.history ?? noHistory, step(3), 'name').past).toHaveLength(2)
})

it('drops the oldest changes past the limit', () => {
  const [back] = all(undone, { to: step(historyLimit + 5), history: counted(historyLimit + 5) })
  expect(back).toHaveLength(historyLimit)
  expect(back.at(-1)).toBe(5)
})
