import type { TargetFace } from '@rangefoundry/range-catalog'
import { expect, it } from 'vitest'
import type { DetectRequest } from '../src/photo/protocol.ts'
import { keepSearch, searchedBefore } from '../src/photo/searched.ts'

const face = (id: string) => ({ id }) as TargetFace
const [seen, alike, other] = ['seen', 'alike', 'other'].map(face) as [TargetFace, TargetFace, TargetFace]
const request = (prefer: string[], faces = [seen, alike, other]): DetectRequest => ({
  scale: { by: 'search', stated: [] },
  faces,
  cartridges: [],
  insist: false,
  wide: [],
  prefer,
  common: [],
})
const scale = { source: 'picked', toTarget: [1, 0, 0, 0, 1, 0, 0, 0, 1], pxPerM: 1 } as const
const nothing = { marks: [], missed: [], beside: { marks: [], missed: [] }, regions: [] }
/** Whether what a search for `before` gave holds for `now`. */
function holds(before: DetectRequest, now: DetectRequest): boolean {
  const photo = new File([], 'a.jpg')
  keepSearch(photo, before, {
    ...nothing,
    scale: { ...scale, outlines: [], face: { id: 'seen', name: 'Seen', approximate: true }, alternatives: [alike] },
  })
  return searchedBefore(photo, now) !== undefined
}

it('keeps what a search gave while the likeliest of the faces that look the same stays', () => {
  expect(holds(request(['seen']), request(['seen']))).toBe(true)
  expect(holds(request([]), request(['other', 'seen']))).toBe(true)
  expect(holds(request(['other']), request([]))).toBe(true)
  expect(holds(request([]), request(['alike']))).toBe(false)
  // a favourite taken away
  expect(holds(request(['seen']), request([]))).toBe(false)
})

it('searches again once there is another face to find', () => {
  expect(holds(request([]), request([], [seen, alike, other, face('own')]))).toBe(false)
})
