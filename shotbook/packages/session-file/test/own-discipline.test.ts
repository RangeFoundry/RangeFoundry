/** A discipline of the user's own on the way to another device and back. */
import {
  emptyShotbookFile,
  type OwnDiscipline,
  type OwnFace,
  ownDisciplineSchema,
  ownFaceSchema,
  type Session,
  type ShotbookFile,
  sessionSchema,
  withOwnDiscipline,
  withoutOwnDiscipline,
} from '@rangefoundry/session-model'
import { describe, expect, it } from 'vitest'
import { oneSession, parseShotbook, serialiseShotbook, withFreeIds, withOwn } from '../src/index.ts'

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
const sent = (f: ShotbookFile) => parseShotbook(serialiseShotbook(f))

describe('a file with a discipline of the user', () => {
  it('is version 7 and opens again as it was, one that never had any stays version 5', () => {
    expect(JSON.parse(serialiseShotbook(file)).version).toBe(7)
    expect(sent(file)).toEqual(file)
    const { disciplines: _, ...without } = file
    expect(JSON.parse(serialiseShotbook(without)).version).toBe(5)
  })

  it('keeps a deleted one as long as a session was shot in it', () => {
    const deleted = withoutOwnDiscipline(file, 'club')
    expect(sent(deleted)).toEqual(deleted)
    expect(sent(deleted).sessions).toEqual(file.sessions)
    const text = JSON.parse(serialiseShotbook({ ...deleted, sessions: [] }))
    expect(text).toMatchObject({ version: 5 })
    expect(text).not.toHaveProperty('disciplines')
  })

  it.each([
    ['no stage', { stages: [] }],
    ['no shots', { stages: [{ faceId: 'own', distance: 25, shots: 0 }] }],
    ['100,000 shots', { stages: [{ faceId: 'own', distance: 25, shots: 100_000 }] }],
    ['no face', { stages: [{ distance: 25, shots: 1 }] }],
    ['a hundred stages', { stages: Array.from({ length: 100 }, () => ({ faceId: 'own', distance: 25, shots: 1 })) }],
    ['best shots that are all', { best: 20 }],
  ])('is refused with %s', (_, over) => {
    const damaged = { ...file, disciplines: [{ ...discipline('club'), ...over }] }
    expect(() => parseShotbook(JSON.stringify(damaged))).toThrow('disciplines[0]')
  })
})

describe('one session on another device', () => {
  it('brings its discipline, the one a stage counts for too, and the faces of both, and nothing else', () => {
    const [stage] = discipline('club').stages
    const kombi = discipline('kombi', { stages: [{ ...stage, alsoScoredAs: 'club' }] })
    const club = discipline('club', { stages: [{ ...stage, faceId: 'other' }] })
    const all = {
      ...file,
      sessions: [shotIn('kombi')],
      faces: [face('own'), face('other'), face('unused')],
      disciplines: [club, kombi, discipline('unused')],
    }
    const one = sent(oneSession(shotIn('kombi'), all))
    expect(one.disciplines).toEqual([club, kombi])
    expect(one.faces).toEqual([face('own'), face('other')])
  })

  it('comes back without a second copy, and leaves what was changed here since', () => {
    const back = withFreeIds(sent(file), file, () => 'free')
    expect(withOwn(file, back)).toBe(file)
    const renamed = withOwnDiscipline(file, { ...discipline('club'), name: 'New name' })
    expect(
      withOwn(
        renamed,
        withFreeIds(sent(file), renamed, () => 'free'),
      ),
    ).toBe(renamed)
  })

  it('keeps its result where its id stands for another programme, and is told once however often it comes', () => {
    const here = withOwnDiscipline(file, discipline('club', { best: 10 }))
    const come = () => withFreeIds(sent(file), here, () => 'free')
    expect(come().sessions[0]?.groups[0]?.disciplineId).toBe('free')
    const joined = withOwn(here, come())
    expect(joined.disciplines).toEqual([discipline('club', { best: 10 }), { ...discipline('club'), id: 'free' }])
    const again = withFreeIds(sent(file), joined, () => 'another')
    expect(again.sessions[0]?.groups[0]?.disciplineId).toBe('free')
    expect(withOwn(joined, again)).toBe(joined)
  })

  it('gets the free id of its own target on its stages too', () => {
    const here = { ...emptyShotbookFile(), faces: [face('own', 0.02)] }
    const { faces, disciplines, sessions } = withFreeIds(sent(file), here, () => 'free')
    expect(faces?.[0]?.id).toBe('free')
    expect(disciplines?.[0]?.stages[0]?.faceId).toBe('free')
    expect(sessions[0]?.groups[0]?.faceId).toBe('free')
  })
})
