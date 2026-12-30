import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  askingKeys,
  canStartOn,
  type OwnWeapon,
  weaponBy,
  weaponOn,
  withEdit,
  withEntered,
  withoutChange,
} from '../src/index.ts'

const rad = si<'angle'>
const kg = si<'mass'>
const m = si<'length'>
const rifle: OwnWeapon = { id: 'w', name: 'Rifle', click: rad(1e-4), barrelLength: m(0.66) }
const on = (date: string, over = {}) => ({ id: date, date, isNewBarrel: false, ...over })

describe('an edit in the form of a weapon', () => {
  it('is asked for where a value was there before, and for a suppressor', () => {
    expect(askingKeys(rifle, { ...rifle, name: 'x', optic: 'Scope', triggerPull: kg(1), notes: 'n' })).toEqual([])
    expect(askingKeys(rifle, { ...rifle, click: rad(5e-5), muzzle: 'Can' })).toEqual(['click', 'muzzle'])
    const { click: _, ...without } = rifle
    expect(askingKeys(rifle, without)).toEqual(['click'])
  })

  it('leaves the days before it as they were, and what was only filled in holds there too', () => {
    const next = withEdit(rifle, { ...rifle, name: 'New', click: rad(5e-5), triggerPull: kg(1) }, on('2026-06-01'))
    expect(weaponOn(next, '2026-05-31')).toMatchObject({ name: 'New', click: 1e-4, triggerPull: 1 })
    expect(next).toMatchObject({ click: 5e-5, changes: [{ parts: ['optic'], was: { click: 1e-4 } }] })
  })

  it('leaves a click that comes with another optic out of the days before it, and asks for both', () => {
    const { click: _, ...old } = { ...rifle, optic: 'Old' }
    const next = { ...old, optic: 'New', click: rad(1e-4), clickAcross: rad(5e-5) }
    expect(askingKeys(old, next)).toEqual(['optic', 'click', 'clickAcross'])
    const edited = withEdit(old, next, on('2026-06-01'))
    expect(weaponOn(edited, '2026-05-31')).toEqual({ ...old, changes: edited.changes })
    expect(edited).toMatchObject({ optic: 'New', click: 1e-4, clickAcross: 5e-5 })
    // a click across that comes with another click, too
    expect(askingKeys(rifle, { ...rifle, click: rad(2e-4), clickAcross: rad(5e-5) })).toEqual(['click', 'clickAcross'])
    // of the same optic it was only not noted
    expect(askingKeys(old, { ...old, click: rad(1e-4) })).toEqual([])
  })

  it('starts the count of a new barrel again, also of the same length, and gives all back when it is deleted', () => {
    const shot: OwnWeapon = { ...rifle, otherShots: { count: 900, date: '2026-01-01' } }
    const next = withEdit(shot, shot, on('2026-06-01', { isNewBarrel: true }))
    expect(next).not.toHaveProperty('otherShots')
    expect(next).toMatchObject({
      barrelLength: 0.66,
      changes: [{ parts: ['barrel'], was: { otherShots: shot.otherShots } }],
    })
    expect(withoutChange(next, '2026-06-01')).toEqual(shot)
  })

  it('cannot start before a later change of the same', () => {
    const once = withEdit(rifle, { ...rifle, click: rad(5e-5) }, on('2026-06-01'))
    const clicked = { ...once, click: rad(2e-4) }
    expect(canStartOn(once, clicked, on('2026-05-01'))).toBe(false)
    expect(canStartOn(once, clicked, on('2026-06-02'))).toBe(true)
    expect(canStartOn(once, { ...once, barrelLength: m(0.5) }, on('2026-05-01'))).toBe(true)
  })
})

describe('a change entered later', () => {
  const change = { id: 'c', date: '2026-05-03', parts: ['trigger' as const] }

  it('of the click alone takes the optic from no day', () => {
    const seen: OwnWeapon = { ...rifle, optic: 'Scope' }
    const about = { ...change, parts: ['optic' as const] }
    const next = withEntered(seen, about, { before: {}, now: { optic: 'Scope', click: rad(5e-5) } })
    expect(weaponOn(next, '2026-05-02')).toMatchObject({ optic: 'Scope', click: 1e-4 })
  })

  it('that is still to come does not hold today', () => {
    const seen: OwnWeapon = { ...rifle, triggerPull: kg(0.9) }
    const values = { before: {}, now: { triggerPull: kg(0.7) } }
    const next = withEntered(seen, change, values)
    expect(weaponBy(next, '2026-05-02')).toEqual(seen)
    // whatever the user said of the sessions of that day
    const before = withEntered(seen, { ...change, counts: 'before' }, values)
    expect(weaponBy(before, change.date)).toEqual(before)
  })

  it('has both values where the new one is in the weapon already, and may be changed again', () => {
    const now = { ...rifle, triggerPull: kg(0.8) }
    const next = withEntered(now, change, { before: { triggerPull: kg(1.5) }, now: { triggerPull: kg(0.8) } })
    expect([weaponOn(next, '2026-05-02').triggerPull, next.triggerPull]).toEqual([1.5, 0.8])
    const again = withEntered(next, change, { before: { triggerPull: kg(1.4) }, now: { triggerPull: kg(0.7) } })
    expect([weaponOn(again, '2026-05-02').triggerPull, again.triggerPull, again.changes?.length]).toEqual([1.4, 0.7, 1])
    // nothing said of the time before: it was what the weapon had, or is not known
    const other = withEntered(now, change, { before: {}, now: { triggerPull: kg(0.7) } })
    expect(weaponOn(other, '2026-05-02').triggerPull).toBe(0.8)
    expect(
      weaponOn(withEntered(now, change, { before: {}, now: { triggerPull: kg(0.8) } }), '2026-05-02'),
    ).not.toHaveProperty('triggerPull')
  })

  it('leaves the click of old groups alone where only the name of the optic is said', () => {
    const optic = { ...change, parts: ['optic' as const] }
    const next = withEntered(rifle, optic, { before: {}, now: { optic: 'Scope', click: rad(1e-4) } })
    expect(weaponOn(next, '2026-01-01')).toMatchObject({ click: 1e-4 })
    expect(next).toMatchObject({ optic: 'Scope', click: 1e-4 })
  })

  it('takes the shots counted before it with the old barrel, and none counted since', () => {
    const barrel = { ...change, parts: ['barrel' as const] }
    const values = { before: {}, now: { barrelLength: m(0.66) } }
    const counted = (date: string) => withEntered({ ...rifle, otherShots: { count: 9, date } }, barrel, values)
    expect(counted('2026-05-01')).not.toHaveProperty('otherShots')
    expect(counted('2026-05-01').changes?.[0]?.was).toEqual({ otherShots: { count: 9, date: '2026-05-01' } })
    expect(counted('2026-06-01')).toMatchObject({ otherShots: { count: 9 }, changes: [{ was: {} }] })
  })
})
