import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  currentFaceId,
  emptyShotbookFile,
  isEmptyFile,
  maxFaceSize,
  newGroup,
  newId,
  newSession,
  type OwnFace,
  ownFaceSchema,
  ownFaces,
  type ShotbookFile,
  shotbookFileSchema,
  suggestionsFor,
  withFaces,
  withFreeFaceIds,
  withOwnFace,
  withoutOwnFace,
} from '../src/index.ts'

const face = (id: string): OwnFace => ({
  id,
  name: 'Club',
  rings: [
    { value: 9, diameter: si(0.1) },
    { value: 10, diameter: si(0.05), white: true },
  ],
  innerTen: si(0.02),
  blackDiameter: si(0.1),
  paper: { width: si(0.2), height: si(0.2) },
})

const first = withOwnFace(emptyShotbookFile(), face('a'))

describe('the faces of a file', () => {
  it('keep the sizes of an edited one under its id, and offer the new one', () => {
    const twice = withOwnFace(withOwnFace(first, face('b'), 'a'), face('c'), 'b')
    expect(ownFaces(twice).map((f) => f.id)).toEqual(['c'])
    expect(twice.faces?.[0]).toEqual({ ...face('a'), retired: { next: 'b' } })
    expect(['a', 'b', 'c', 'issf-50m-rifle'].map((id) => currentFaceId(twice, id))).toEqual([
      'c',
      'c',
      'c',
      'issf-50m-rifle',
    ])
    expect(shotbookFileSchema.parse(twice)).toEqual(twice)
  })

  it('keep a deleted one for its groups, and offer nothing in its place', () => {
    const gone = withoutOwnFace(withOwnFace(first, face('b'), 'a'), 'b')
    expect(ownFaces(gone)).toEqual([])
    expect(gone.faces?.map((f) => f.id)).toEqual(['a', 'b'])
    expect(currentFaceId(gone, 'a')).toBeUndefined()
  })

  it('end the way to the edited one where a damaged file leads in a circle', () => {
    const faces: OwnFace[] = [
      { ...face('a'), retired: { next: 'b' } },
      { ...face('b'), retired: { next: 'a' } },
    ]
    expect(currentFaceId({ ...first, faces }, 'a')).toBeUndefined()
  })

  it('take a new name alone in place, under the same id', () => {
    const renamed = withOwnFace(withOwnFace(first, face('b')), { ...face('a'), name: 'New' }, 'a')
    expect(renamed.faces).toEqual([{ ...face('a'), name: 'New' }, face('b')])
  })

  it('are something to keep, but for a deleted one that no group is left for', () => {
    expect(isEmptyFile(withoutOwnFace(first, 'a'))).toBe(true)
    expect([isEmptyFile(emptyShotbookFile()), isEmptyFile(first)]).toEqual([true, false])
  })

  it('suggest to a new group the edited face, not the one the group before was shot on', () => {
    const groups = [{ ...newGroup('1', '1'), faceId: 'a' }, newGroup('2', '2')]
    const session = { ...newSession('s'), groups }
    const suggested = (file: typeof first) => suggestionsFor(file, session, groups[1]).faceId
    const edited = withOwnFace(first, face('b'), 'a')
    expect(suggested({ ...first, sessions: [session] })).toBe('a')
    expect(suggested({ ...edited, sessions: [session] })).toBe('b')
    expect(suggested({ ...withoutOwnFace(first, 'a'), sessions: [session] })).toBeUndefined()
    // the photo of the group itself showed it, and its shots count from it
    const seen = { ...newGroup('2', '2'), suggestedFaceId: 'a' }
    expect(suggestionsFor(edited, { ...session, groups: [seen] }, seen).faceId).toBe('a')
  })
})

it('follow the id that the edited one gets when two files are joined', () => {
  const old: OwnFace = { ...face('z'), retired: { next: 'a' } }
  const next = { ...emptyShotbookFile(), faces: [old, { ...face('a'), blackDiameter: si<'length'>(0.09) }] }
  const [z, edited] = withFreeFaceIds(next, first, () => 'free').faces ?? []
  expect([z?.retired, edited?.id]).toEqual([{ next: 'free' }, 'free'])
})

it('give two of one file never the same id, also when a copy of both is here', () => {
  const other = { ...face('a'), blackDiameter: si<'length'>(0.09) }
  const here = [face('a'), face('b'), { ...other, id: 'copy' }]
  const next = { ...emptyShotbookFile(), faces: [other, { ...other, id: 'b' }] }
  const ids = withFreeFaceIds(next, { faces: here }, () => 'free').faces?.map((f) => f.id)
  expect(ids).toEqual(['copy', 'free'])
})

describe('the faces of two files', () => {
  it('take in those that are not there, and leave the others', () => {
    const own = withoutOwnFace(first, 'a')
    expect(withFaces(own, [face('a')])).toBe(own)
    expect(withFaces(own, [face('a'), face('z')]).faces?.map((f) => [f.id, !f.retired])).toEqual([
      ['a', false],
      ['z', true],
    ])
  })

  it('are not offered once one of two copies retired them, and lead on to the last edited one', () => {
    const edited = withOwnFace(first, face('b'), 'a')
    const twice = withOwnFace(edited, face('c'), 'b')
    // the backup of an edit before, opened here, and the other way round
    for (const [file, other] of [
      [edited, twice],
      [twice, edited],
      [first, twice],
    ] as const) {
      const joined = withFaces(file, other.faces)
      expect(ownFaces(joined).map((f) => f.id)).toEqual(['c'])
      expect(['a', 'b', 'c'].map((id) => currentFaceId(joined, id))).toEqual(['c', 'c', 'c'])
    }
    expect(ownFaces(withFaces(first, withoutOwnFace(first, 'a').faces))).toEqual([])
  })

  it('get an id of their own, with their groups, where it stands for other sizes', () => {
    const theirs: OwnFace = { ...face('a'), blackDiameter: si(0.09), retired: { next: 'b' } }
    const groups = [
      { ...newGroup('1', '1'), faceId: 'a' },
      { ...newGroup('2', '2'), faceId: 'b', suggestedFaceId: 'a' },
      newGroup('3', '3'),
    ]
    const next: ShotbookFile = { ...first, sessions: [{ ...newSession('s'), groups }], faces: [theirs, face('b')] }
    const freed = withFreeFaceIds(next, first, newId)
    const id = freed.faces?.[0]?.id ?? ''
    expect(id).not.toBe('a')
    expect(freed.faces).toEqual([{ ...theirs, id }, face('b')])
    expect(freed.sessions[0]?.groups).toEqual([
      { ...groups[0], faceId: id },
      { ...groups[1], suggestedFaceId: id },
      groups[2],
    ])
    expect(withFaces(first, freed.faces).faces?.map((f) => f.id)).toEqual(['a', id, 'b'])
    // opened again it gets the same id, and one edited since stays so
    const here = withFaces(first, freed.faces)
    expect(withFreeFaceIds(next, here, newId)).toEqual(freed)
    expect(withFaces(here, freed.faces)).toBe(here)
    // another name is no other size
    const renamed = { ...next, faces: [{ ...face('a'), name: 'New' }] }
    expect(withFreeFaceIds(renamed, first, newId)).toBe(renamed)
  })
})

it.each([
  ['a ring as wide as the one outside it', { rings: [face('a').rings[0], { value: 10, diameter: 0.1 }] }],
  ['a ring of no higher value', { rings: [face('a').rings[0], { value: 9, diameter: 0.05 }] }],
  ['no ring', { rings: [] }],
  ['a size of 0', { blackDiameter: 0 }],
  ['a size over the largest', { rings: [{ value: 9, diameter: maxFaceSize + 0.001 }] }],
  ['a sheet smaller than the black', { paper: { width: 0.2, height: 0.099 } }],
  ['an inner ten as wide as the ten', { innerTen: 0.05 }],
  ['no name', { name: '' }],
])('refuses %s', (_, wrong) => {
  expect(ownFaceSchema.safeParse(face('a')).success).toBe(true)
  expect(ownFaceSchema.safeParse({ ...face('a'), ...wrong }).success).toBe(false)
})

it('refuses two faces of one id', () => {
  expect(shotbookFileSchema.safeParse({ ...emptyShotbookFile(), faces: [face('a'), face('a')] }).success).toBe(false)
})
