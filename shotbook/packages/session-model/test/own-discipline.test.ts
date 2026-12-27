import { describe, expect, it } from 'vitest'
import {
  emptyShotbookFile,
  inOldestVersion,
  isEmptyFile,
  type OwnDiscipline,
  type OwnFace,
  ownDisciplineSchema,
  ownDisciplines,
  ownFaceSchema,
  type Session,
  type ShotbookFile,
  sessionSchema,
  sessionsIn,
  withFreeIds,
  withOwn,
  withOwnDiscipline,
  withoutOwnDiscipline,
} from '../src/index.ts'

const face = (id: string, diameter = 0.05): OwnFace =>
  ownFaceSchema.parse({ id, name: id, rings: [{ value: 10, diameter }], blackDiameter: 0.05 })
const discipline = (id: string, over: object = {}): OwnDiscipline =>
  ownDisciplineSchema.parse({ id, name: id, stages: [{ faceId: 'own', distance: 25, shots: 20 }], ...over })
const shotIn = (disciplineId: string): Session =>
  sessionSchema.parse({
    id: 's',
    date: '2026-12-27',
    groups: [{ id: 'g', name: '1', faceId: 'own', disciplineId, distance: 25, aim: { x: 0, y: 0 }, shots: [] }],
  })
const file: ShotbookFile = {
  ...emptyShotbookFile(),
  sessions: [shotIn('club')],
  faces: [face('own')],
  disciplines: [discipline('club')],
}

describe('the disciplines of a file', () => {
  it('offer a deleted one no more, keep it for its sessions and drop it with the last of them', () => {
    const deleted = withoutOwnDiscipline(file, 'club')
    expect(ownDisciplines(deleted)).toEqual([])
    expect(sessionsIn(deleted, 'club')).toEqual(file.sessions)
    expect(inOldestVersion(deleted)).toMatchObject({ version: 7, disciplines: [{ id: 'club', retired: true }] })
    const unused = { ...deleted, sessions: [] }
    expect(inOldestVersion(unused)).not.toHaveProperty('disciplines')
    expect(isEmptyFile({ ...unused, faces: [] })).toBe(true)
  })

  it('keep a deleted one that a stage of another counts for', () => {
    const [stage] = discipline('club').stages
    const kombi = discipline('kombi', { stages: [{ ...stage, alsoScoredAs: 'club' }] })
    const both = withoutOwnDiscipline(withOwnDiscipline({ ...file, sessions: [] }, kombi), 'club')
    expect(inOldestVersion(both).disciplines?.map((d) => d.id)).toEqual(['club', 'kombi'])
  })
})

describe('disciplines of two files together', () => {
  it('comes back without a second copy, and leaves what was changed here since', () => {
    const back = withFreeIds(file, file, () => 'free')
    expect(withOwn(file, back)).toBe(file)
    const renamed = withOwnDiscipline(file, { ...discipline('club'), name: 'New name' })
    expect(
      withOwn(
        renamed,
        withFreeIds(file, renamed, () => 'free'),
      ),
    ).toBe(renamed)
  })

  it('keeps its result where its id stands for another programme, and is told once however often it comes', () => {
    const here = withOwnDiscipline(file, discipline('club', { best: 10 }))
    const come = () => withFreeIds(file, here, () => 'free')
    expect(come().sessions[0]?.groups[0]?.disciplineId).toBe('free')
    const joined = withOwn(here, come())
    expect(joined.disciplines).toEqual([discipline('club', { best: 10 }), { ...discipline('club'), id: 'free' }])
    const again = withFreeIds(file, joined, () => 'another')
    expect(again.sessions[0]?.groups[0]?.disciplineId).toBe('free')
    expect(withOwn(joined, again)).toBe(joined)
  })

  it('gets the free id of its own target on its stages too', () => {
    const here = { ...emptyShotbookFile(), faces: [face('own', 0.02)] }
    const { faces, disciplines, sessions } = withFreeIds(file, here, () => 'free')
    expect(faces?.[0]?.id).toBe('free')
    expect(disciplines?.[0]?.stages[0]?.faceId).toBe('free')
    expect(sessions[0]?.groups[0]?.faceId).toBe('free')
  })
})
