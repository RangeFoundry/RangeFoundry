import { scoreShot } from '@rangefoundry/shot-groups'
import { expect, it } from 'vitest'
import { compareTargetFaces, equalRings, isOwnFace, ownTargetFace, targetFaceSchema } from '../src/index.ts'

const face = ownTargetFace({
  id: 'a',
  name: 'Club',
  rings: equalRings(0.05, 0.05, 7).map((r) => ({ ...r, white: r.value === 10 })),
  innerTen: 0.0254,
  blackDiameter: 0.15,
  paper: { width: 0.21, height: 0.297 },
})

it('makes a record of the catalogue, in mm, that is white where the user said so', () => {
  expect(targetFaceSchema.parse(face)).toEqual(face)
  expect(face.rings).toEqual([
    { value: 7, diameter: { value: 200 } },
    { value: 8, diameter: { value: 150 }, fill: 'black' },
    { value: 9, diameter: { value: 100 }, fill: 'black' },
    { value: 10, diameter: { value: 50 }, fill: 'white' },
  ])
  expect(face).toMatchObject({ innerTen: { diameter: { value: 25.4 } }, blackDiameter: { value: 150 } })
  expect(isOwnFace(face)).toBe(true)
})

/** The score of an 8 mm hole `mm` from the centre. */
const at = (mm: number) => scoreShot(face, { x: mm / 1000, y: 0 }, 0.008)

it('scores the ring a hole touches', () => {
  expect([at(0), at(29), at(29.1), at(104), at(104.1)].map((s) => s.value)).toEqual([10, 10, 9, 7, 0])
  expect([at(16).innerTen, at(17).innerTen]).toEqual([true, false])
})

it('stands before the faces of the federations', () => {
  const other = { federation: 'bdmp', name: 'A' }
  expect([other, face].toSorted(compareTargetFaces)).toEqual([face, other])
})
