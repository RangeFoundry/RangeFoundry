import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  changeOf,
  emptyShotbookFile,
  type Group,
  inGroup,
  inOldestVersion,
  newGroup,
  type Session,
  withGroupSetup,
  withSetupOf,
  withShared,
} from '../src/index.ts'

const hole = si<'length'>(0.00903)
const read: Group = { ...newGroup('g', ''), suggestedFaceId: 'pistol', holeFromPhoto: hole }
const versionOf = (group: Group) =>
  inOldestVersion({ ...emptyShotbookFile(), sessions: [{ id: 's', date: '2026-12-30', groups: [group] }] }).version

it('only a file with a hole read from a photo needs version 11', () => {
  const { holeFromPhoto: _, ...plain } = read
  expect([read, plain].map(versionOf)).toEqual([11, 5])
})

it('the hole goes once there is a cartridge, or a face it was not measured by', () => {
  expect(withGroupSetup(read, { faceId: 'pistol', distance: si<'length'>(25) }).holeFromPhoto).toBe(hole)
  expect(withGroupSetup(read, { faceId: 'rifle' })).not.toHaveProperty('holeFromPhoto')
  const said = withGroupSetup(read, { cartridgeId: '9-mm-luger' })
  expect(said).not.toHaveProperty('holeFromPhoto')
  expect(changeOf(read, said)).toBe('cartridgeId')
})

it('Undo of a cartridge set for all groups brings the hole back', () => {
  const session: Session = { id: 's', date: '2026-12-30', groups: [read, { ...read, id: 'h' }] }
  const said = withShared(session, 'cartridgeId', '9-mm-luger')
  expect(said.groups.map((g) => g.holeFromPhoto)).toEqual([undefined, undefined])
  expect(withSetupOf(said, session)).toEqual(session)
})

const at = (x: number) => ({ x: si<'length'>(x), y: si<'length'>(0) })

it('the hole goes with the last shot of its photo, and stays when one of them is moved', () => {
  const session: Session = { id: 's', date: '2026-12-30', groups: [{ ...read, shots: [at(0)] }] }
  const moved = inGroup(session, 'g', (g) => ({ ...g, shots: [at(0.01)] }))
  expect(moved.groups[0]?.holeFromPhoto).toBe(hole)
  const emptied = inGroup(moved, 'g', (g) => ({ ...g, shots: [] }))
  expect(inGroup(emptied, 'g', (g) => ({ ...g, shots: [at(0.02)] })).groups[0]).not.toHaveProperty('holeFromPhoto')
})
