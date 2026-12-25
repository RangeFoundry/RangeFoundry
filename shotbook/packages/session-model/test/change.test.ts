import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { changeOf, type Group, newGroup } from '../src/index.ts'

const at = (x: number) => ({ x: si<'length'>(x), y: si<'length'>(0) })
const [a, b, c] = [at(1), at(2), at(3)]
const group: Group = { ...newGroup('g', 'Group 1'), shots: [a, b] }

it.each<[string | undefined, Partial<Group>]>([
  [undefined, {}],
  ['addShot', { shots: [a, b, c] }],
  // a photo brings its shots, and may set the face
  ['shots', { shots: [a, b, c, at(4)], faceId: 'f' }],
  ['shots', { shots: [] }],
  // a photo in place of the shots, with one more
  ['shots', { shots: [at(5), at(6), at(7)] }],
  ['deleteShot', { shots: [b] }],
  ['moveShot', { shots: [a, c] }],
  ['flyer', { shots: [a, { ...b, excluded: true }] }],
  ['shots', { shots: [a, { ...b, coldBore: true }] }],
  ['faceId', { faceId: 'f' }],
  // the question which face it is was closed
  ['faceId', { leftOpen: ['faceId'] }],
  ['setup', { faceId: 'f', distance: si(50) }],
  ['velocities', { velocities: [{ velocity: si(800) }] }],
  ['name', { name: 'Cold' }],
])('names the change %s', (what, edit) => {
  expect(changeOf(group, { ...group, ...edit })).toBe(what)
})
