import type { Session, WeaponChange } from '@rangefoundry/session-model'
import { normalsFrom, seededUniforms } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  type EffectRecords,
  effectOf,
  type KindValue,
  type SetupSaid,
  setupRuns,
  type WeaponDay,
  weaponDays,
} from '../src/index.ts'

const names = { idNow: (id: string) => id, ammunition: [] }
const origin = { x: si<'length'>(0), y: si<'length'>(0) }
const dayOf = (n: number) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10)

type Over = { value?: number; key?: string; ammunitionId?: string | undefined; position?: string }

/** A session on the `n`th day of 2026 that scored `value` rings a shot. */
function day(n: number, { value = 9, key = 'score d', ammunitionId = 'A', position }: Over = {}): WeaponDay {
  const group = {
    id: 'g',
    name: '',
    aim: origin,
    shots: [origin],
    weaponId: 'w',
    ammunitionId,
    ...(position && { position }),
  }
  const session: Session = { id: `${n}`, date: dayOf(n), groups: [group] }
  const said: SetupSaid = { ammunitionId, lot: undefined, place: { position, rest: undefined } }
  const its: KindValue = { key, kind: 'score', disciplineId: 'd', value, shown: value, groups: [group], said }
  return { session, values: [its] }
}
const change = (n: number, counts?: WeaponChange['counts'], id = 'c'): WeaponChange => ({
  id,
  date: dayOf(n),
  parts: ['trigger'],
  was: {},
  ...(counts && { counts }),
})
const none: EffectRecords = { changes: [], runs: [], r: {} }
const look = (days: readonly WeaponDay[], of: WeaponChange, over: Partial<EffectRecords> = {}) =>
  effectOf(days, { change: of }, { ...none, changes: [of], ...over })
/** Sessions on the days from `from` on, one for each of `values`. */
const days = (from: number, values: readonly number[], over: Over = {}) =>
  values.map((value, i) => day(from + i, { ...over, value }))
const times = (n: number, value: number) => Array.from({ length: n }, () => value)
const sizeOf = (effect: ReturnType<typeof look>) => effect.map((e) => [e.before.of.length, e.after.of.length])

const answer = (before: number[], after: number[]) =>
  look([...days(1, before), ...days(21, after)], change(20)).map((e) => e.answer)

it('judges shooters whose days are all alike, on one side or both', () => {
  expect(answer(times(10, 10), times(10, 10))).toEqual(['none'])
  expect(answer(times(10, 9.5), times(10, 9.8))).toEqual(['better'])
  expect(answer(times(10, 10), [9.5, 9.7, 9.6, 9.55, 9.65, 9.6, 9.7, 9.5, 9.6, 9.6])).toEqual(['worse'])
})

it('promises an answer only where one can still come, and keeps the first one until the last', () => {
  const next = change(40, undefined, 'next')
  const of = (before: number, after: number, isClosed = false) => {
    const all = [...days(1, times(before, 9)), ...days(21, times(after, 9)), ...days(41, times(9, 3))]
    const [effect] = look(isClosed ? all : all.slice(0, before + after), change(20), {
      changes: isClosed ? [change(20), next] : [change(20)],
    })
    return [effect?.answer, effect?.after.of.length, effect?.isFirst]
  }
  expect(of(3, 10)).toEqual(['never', 10, false])
  expect(of(8, 1)).toEqual(['few', 1, false])
  expect(of(8, 4, true)).toEqual(['never', 4, false])
  expect(of(8, 7)).toEqual(['none', 5, true])
  expect(of(8, 7, true)).toEqual(['none', 5, false])
  // differing too much from day to day
  const wild = [7, 9, 8, 10, 6]
  const last = (after: number[]) => look([...days(1, wild), ...days(21, after)], change(20))[0]
  expect(last(wild)).toMatchObject({ answer: 'few', lack: 'days' })
  expect(last([...wild, ...wild])).toMatchObject({ answer: 'never', lack: 'days' })
})

it('takes the day of the change for neither side but the one that was named, and nothing past the next change', () => {
  const all = days(1, times(30, 9))
  expect(sizeOf(look(all.slice(4, 16), change(10)))).toEqual([[5, 5]])
  const near = [day(9), day(10), day(11)]
  expect(sizeOf(look(near, change(10)))).toEqual([[1, 1]])
  expect(sizeOf(look(near, change(10, 'before')))).toEqual([[2, 1]])
  expect(sizeOf(look(near, change(10, 'after')))).toEqual([[1, 2]])
  const [first, second] = [change(10), change(13, 'before', 'd')]
  const both = { changes: [first, second] }
  expect(sizeOf(look(all, first, both))).toEqual([[9, 3]])
  expect(sizeOf(look(all, second, both))).toEqual([[3, 10]])
})

it('compares sessions that do not say their position with those that do, and says how many', () => {
  const before = days(1, times(6, 9))
  const after = days(21, times(6, 9), { position: 'prone' })
  expect(look([...before, ...after], change(20))).toMatchObject([
    { answer: 'none', unknownPlaces: 6, also: { setup: [] } },
  ])
  const kneeling = days(1, times(6, 9), { position: 'kneeling' })
  const [effect] = look([...kneeling, ...after], change(20))
  expect(effect?.also.setup).toMatchObject([{ kind: 'position', now: { position: 'prone' } }])
})

const shotOf = (from: number, n: number, ammunitionId: string) => days(from, times(n, 9), { ammunitionId })

it('ends the comparison of an ammunition with the next one, and leaves out a session with another in between', () => {
  const all = [
    ...shotOf(1, 6, 'A'),
    ...shotOf(11, 3, 'B'),
    day(14, { ammunitionId: 'C', value: 1 }),
    ...shotOf(15, 1, 'B'),
    ...shotOf(21, 6, 'C'),
  ]
  const runs = setupRuns(
    all.map((d) => d.session),
    'w',
    names,
  )
  const b = runs.find((r) => r.kind === 'ammunition' && r.now === 'B')
  if (!b) throw new Error('no run')
  const effect = effectOf(all, { run: b }, { ...none, runs })
  expect(effect).toMatchObject([{ answer: 'never', also: { setup: [] } }])
  expect(effect[0]?.after.of.map((v) => v.said.ammunitionId)).toEqual(['B', 'B', 'B', 'B'])
  // for a change on the weapon the other ammunition is named
  expect(look(all.slice(0, 9), change(10))[0]?.also.setup).toEqual([{ kind: 'ammunition', was: 'A', now: 'B' }])
})

it('reads no change of size from the number of shots', () => {
  const normal = normalsFrom(seededUniforms(7))
  const shot = () => ({ x: si<'length'>(0.01 * normal()), y: si<'length'>(0.01 * normal()) })
  let wrong = 0
  for (let run = 0; run < 60; run++) {
    const sessions = Array.from({ length: 20 }, (_, i): Session => {
      const [groups, shots] = i < 10 ? [3, 5] : [1, 15]
      return {
        id: `${i}`,
        date: dayOf(i < 10 ? i + 1 : i + 11),
        groups: Array.from({ length: groups }, (_g, k) => ({
          id: `${k}`,
          name: '',
          aim: origin,
          weaponId: 'w',
          cartridgeId: 'c',
          distance: si<'length'>(100),
          shots: Array.from({ length: shots }, shot),
        })),
      }
    })
    const file = { format: 'shotbook' as const, version: 10 as const, sessions }
    const [effect] = look(weaponDays(file, 'w', {}, names), change(20))
    expect(effect).toMatchObject({ kind: 'size', distance: 100 })
    if (effect?.answer === 'better' || effect?.answer === 'worse') wrong++
  }
  expect(wrong).toBeLessThanOrEqual(3)
})
