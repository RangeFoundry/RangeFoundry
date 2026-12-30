import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { changeOf, emptyShotbookFile, type Group, inOldestVersion, newGroup, withGroupSetup } from '../src/index.ts'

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
