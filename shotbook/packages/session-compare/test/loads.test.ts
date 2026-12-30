import type { Group, Load, OwnAmmunition } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { itemsOf, loadDifferences } from '../src/index.ts'

const charge = (gr: number) => ({ charge: si<'mass'>(gr * 6.479891e-5) })
const base: OwnAmmunition = { id: '', name: 'Load', kind: 'load', cartridgeId: 'c', bullet: 'HP' }
const powder = { powder: 'P' }

/** The differences of two groups, or more, each shot with its own ammunition. */
function all(...of: (Partial<OwnAmmunition> & { group?: Partial<Group> })[]) {
  const ammunition = of.map(({ group: _, ...own }, i) => ({ ...base, ...own, id: String(i) }))
  const groups = of.map(({ group }, i) => ({
    id: String(i),
    name: '',
    aim: { x: si<'length'>(0), y: si<'length'>(0) },
    shots: [],
    ammunitionId: String(i),
    weaponId: 'w',
    faceId: 'f',
    cartridgeId: 'c',
    distance: si<'length'>(100),
    ...group,
  }))
  const sessions = [{ id: 's', date: '2026-01-01', groups }]
  return loadDifferences(itemsOf({ format: 'shotbook', version: 10, sessions, ammunition }, 'groups'), { ammunition })
}
/** The only one, undefined where there is none or another. */
const between = (...of: Parameters<typeof all>) => {
  const [first, ...others] = all(...of)
  return others.length === 0 ? first : undefined
}
const load = (own: Load) => ({ load: { ...powder, ...own } })
/** Of the list, whose lot the group has. */
const lotOf = (lot: string) => ({ kind: 'factory' as const, group: { ammunitionId: '0', lot } })

it('names the one value in which loads differ', () => {
  const sizes = [42, 42.3, 42.6].map((gr) => charge(gr).charge)
  expect(between(...[42, 42.3, 42.6].map((gr) => load(charge(gr))))).toEqual({ key: 'charge', sizes })
  // one load, changed for a group
  const same = { ...load(charge(42)), group: { ammunitionId: '0' } }
  expect(between(same, { ...same, group: { ammunitionId: '0', loadChange: charge(42.3) } })?.key).toBe('charge')
  // bought, of two lots
  expect(between({ kind: 'factory', lot: 'A' }, { kind: 'factory', lot: 'B' })).toEqual({
    key: 'lot',
    texts: ['A', 'B'],
  })
  expect(between(lotOf('A'), lotOf('B'))).toEqual({ key: 'lot', texts: ['A', 'B'] })
  expect(between(lotOf('A'), lotOf('a '))).toBeUndefined()
})

it('names none where two differ, one lacks a value, the names may say more or the rest is not the same', () => {
  const two = [load(charge(42)), load(charge(42.3))] as const
  const [a, b] = two
  expect(between(a, load({ ...charge(42.3), primer: 'Z' }))).toBeUndefined()
  expect(between(a, load({}))).toBeUndefined()
  expect(between(a, load({ ...charge(42), overallLength: si(0.07) }))).toBeUndefined()
  // the two ways to say a length are never compared
  expect(between(load({ overallLength: si(0.07) }), load({ baseToOgive: si(0.055) }))).toBeUndefined()
  expect(between(a, { ...b, name: 'Other' })?.key).toBe('charge')
  expect(between({ load: charge(42) }, { load: charge(42.3), name: 'Other' })).toBeUndefined()
  expect(between(a, { ...b, group: { weaponId: 'v' } })).toBeUndefined()
  expect(between(a, { ...b, group: { disciplineId: 'd' } })).toBeUndefined()
  expect(between(a, { ...b, notes: 'Annealed' })).toBeUndefined()
  // not known of both
  for (const key of ['weaponId', 'faceId', 'cartridgeId', 'distance'])
    expect(between(...two.map((of) => ({ ...of, group: { [key]: undefined } })))).toBeUndefined()
  expect(between(a, a)).toBeUndefined()
})

it('names all that differs of two batches: a lot of powder never leaves the credit to the charge', () => {
  const batches = [{ lot: 'A', powderLot: 'P1', loadedOn: '2026-06-01' }, { lot: 'B', powderLot: 'P2' }, { lot: 'C' }]
  const own = { ...load(charge(42)), batches }
  const of = (lot: string, over: Partial<Group> = {}) => ({ ...own, group: { ammunitionId: '0', lot, ...over } })
  expect(all(of('A'), of('b ', { loadChange: charge(42.3) }))).toEqual([
    { key: 'charge', sizes: [42, 42.3].map((gr) => charge(gr).charge) },
    { key: 'powderLot', texts: ['P1', 'P2'] },
  ])
  // of a batch without details its name is all there is
  expect(all(of('A'), of('C'))).toEqual([{ key: 'lot', texts: ['A', 'C'] }])
  // the position counts where both say it
  expect(all(of('A', { position: 'prone' }), of('A', { position: 'sitting' })).map((d) => d.key)).toEqual(['position'])
  expect(all(of('A', { position: 'prone' }), of('A'))).toEqual([])
})
