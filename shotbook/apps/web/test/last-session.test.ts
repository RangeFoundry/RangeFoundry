import { loadCartridgeRules, loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import {
  emptyShotbookFile,
  type Group,
  newGroup,
  newSession,
  type Session,
  type Setup,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { lastSetup } from '../src/last-session.ts'
import { withOpenSet } from '../src/open-values.ts'

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const faceId = 'issf-50m-rifle'
const shots = Array.from({ length: 10 }, (_, i) => ({ x: si<'length'>(i / 1000), y: si<'length'>(0) }))
const target = (id: string, own: Partial<Group> = {}): Group => ({ ...newGroup(id, id), shots, faceId, ...own })
const session = (id: string, date: string, groups: Group[]): Session => ({ ...newSession(id), date, groups })
const usual: Setup = {
  distance: si<'length'>(50),
  cartridgeId: '22-long-rifle',
  weaponId: 'w',
  disciplineId: 'dsb-kk-sportgewehr-50m-3x20',
}
const weapon = { id: 'w', name: 'KK', cartridgeId: '22-long-rifle' } as const
const fileOf = (now: Session, before: Session[], own: Partial<ShotbookFile> = {}): ShotbookFile => ({
  ...emptyShotbookFile(),
  weapons: [weapon],
  sessions: [now, ...before],
  ...own,
})
const last = session('last', '2026-12-22', [target('a', { ...usual, lot: 'L1' }), target('b', usual)])
const today = (...groups: Group[]) => session('now', '2026-12-26', groups)
const of = (now: Session, before = [last], bullets?: ReadonlyMap<string, number>, own?: Partial<ShotbookFile>) =>
  lastSetup(fileOf(now, before, own), now, catalog, bullets)

it('has the values of the last session on the same face, without its lot', () => {
  const older = session('older', '2026-12-01', [target('c', { ...usual, distance: si<'length'>(100) })])
  expect(of(today(target('x')), [last, older])).toEqual({ date: '2026-12-22', values: usual })
})

it('goes back past a session that says too little, or was on another face', () => {
  const poor = session('poor', '2026-12-24', [target('c', { distance: si<'length'>(50) })])
  const other = session('other', '2026-12-25', [target('d', { ...usual, faceId: 'issf-10m-air-rifle' })])
  expect(of(today(target('x')), [other, poor, last])?.date).toBe('2026-12-22')
  expect(of(today(target('x')), [other, poor])).toBeUndefined()
  // nor from a later one
  expect(of(today(target('x')), [{ ...last, date: '2026-12-28' }])).toBeUndefined()
})

it('leaves out what the photo speaks against, and all of it where one value is left', () => {
  // holes of 9 mm: neither the .22, nor the rifle for it, nor a discipline that allows .22 alone
  expect(of(today(target('x')), [last], new Map([['x', 0.009]]))).toBeUndefined()
  expect(of(today(target('x')), [last], new Map([['x', 0.0057]]))?.values).toEqual(usual)
  // 70 shots are more than 3x20
  const seven = Array.from({ length: 7 }, (_, i) => target(`x${i}`))
  const { disciplineId, ...rest } = usual
  expect(of(today(...seven))?.values).toEqual(rest)
})

it('leaves out what the user has said otherwise for one of the targets', () => {
  const { distance, disciplineId, ...gun } = usual
  expect(of(today(target('x', { distance: si<'length'>(100) }), target('y')))?.values).toEqual(gun)
  const { cartridgeId, weaponId, ...rest } = usual
  expect(of(today(target('x', { cartridgeId: '308-win' }), target('y')))?.values.weaponId).toBeUndefined()
  expect(of(today(target('x', { cartridgeId: '22-long-rifle' }), target('y')))?.values).toMatchObject(rest)
})

it('leaves out a weapon that is no longer used', () => {
  const { weaponId, ...rest } = usual
  expect(of(today(target('x')), [last], undefined, { weapons: [{ ...weapon, retired: true }] })?.values).toEqual(rest)
})

it('fills only what is empty', () => {
  const now = today(target('x', { weaponId: 'mine' }), target('y'))
  const set = withOpenSet(now, new Set(['x', 'y']), usual)
  expect(set.groups.map((g) => g.weaponId)).toEqual(['mine', 'w'])
  expect(set.groups.map((g) => g.distance)).toEqual([50, 50])
})

it('leaves out a cartridge and weapon that the discipline of a target does not allow', () => {
  const on = { faceId: 'issf-25m-precision-50m-pistol' }
  const at = { ...on, distance: si<'length'>(25) }
  const shotWith = (cartridgeId: string) => [
    session('b', '2026-12-22', [target('a', { ...at, weaponId: 'w', cartridgeId })]),
  ]
  const now = today(target('x', { ...on, disciplineId: 'dsb-25m-pistole' }))
  expect(of(now, shotWith('22-long-rifle'))?.values.weaponId).toBe('w')
  expect(of(now, shotWith('38-special'))).toBeUndefined()
})

it('leaves out a discipline that does not allow the cartridge of the weapon', () => {
  const own = { weapons: [weapon, { id: 'large', name: 'Large', cartridgeId: '308-win' }] }
  expect(of(today(target('x', { weaponId: 'large' })), [last], undefined, own)).toBeUndefined()
  expect(of(today(target('x', { weaponId: 'w' })), [last], undefined, own)?.values.disciplineId).toBe(
    usual.disciplineId,
  )
})

it('leaves out a cartridge, weapon and ammunition of several targets that do not go together', () => {
  const { cartridgeId, weaponId, ...both } = usual
  const large = { id: 'large', name: 'Large', cartridgeId: '308-win' }
  const own = {
    weapons: [weapon, large],
    ammunition: [
      { id: 'load', kind: 'factory' as const, name: 'Load', cartridgeId: '308-win' },
      { id: 'small', kind: 'factory' as const, name: 'Small', cartridgeId: '22-long-rifle' },
    ],
  }
  const shotWith = (...sets: Partial<Group>[]) => [
    session(
      'b',
      '2026-12-22',
      sets.map((set, i) => target(`b${i}`, { ...both, ...set })),
    ),
  ]
  const values = (...sets: Partial<Group>[]) => of(today(target('x')), shotWith(...sets), undefined, own)?.values
  const small = { cartridgeId: '22-long-rifle' }
  expect(values(small, { weaponId: 'large' })).toEqual(both)
  expect(values(small, { ammunitionId: 'load' })).toEqual(both)
  expect(values(small, { weaponId: 'w' })).toEqual(usual)
  // one target was shot with both: a conversion kit
  const kit = { ...small, weaponId: 'large' }
  expect(values(kit)).toEqual({ ...both, ...kit })
  // also where another has the ammunition for it
  expect(values(kit, { ...small, ammunitionId: 'small' })).toEqual({ ...both, ...kit, ammunitionId: 'small' })
})
