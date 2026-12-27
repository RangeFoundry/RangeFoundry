import { disciplineChoice, loadDisciplines, loadTargetFaces, ownTargetFace } from '@rangefoundry/range-catalog'
import {
  emptyShotbookFile,
  type Group,
  type OwnDiscipline,
  type OwnFace,
  type ShotbookFile,
  withOwnDiscipline,
  withOwnFace,
  withoutOwnDiscipline,
  withoutOwnFace,
} from '@rangefoundry/session-model'
import { sessionResults } from '@rangefoundry/session-stats'
import { addEnglish, enDiscipline, english } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { disciplineFrom, draftOf, errorsOf } from '../src/discipline-draft.ts'
import { ownDisciplineRecord } from '../src/own-discipline.ts'

const [catalogueFaces, catalogueDisciplines] = await Promise.all([loadTargetFaces(), loadDisciplines()])
addEnglish(enDiscipline)
const m = (x: number) => si<'length'>(x)

/** The outer ring, `least`, is 80 mm wide, the ten 40 mm. */
const face = (id: string, least: number): OwnFace => ({
  id,
  name: id,
  rings: [
    { value: least, diameter: m(0.08) },
    { value: 10, diameter: m(0.04) },
  ],
  blackDiameter: m(0.08),
})
const club: OwnDiscipline = {
  id: 'club',
  name: 'Club match',
  stages: [
    { name: 'Near', faceId: 'a', distance: m(25), shots: 3 },
    { name: 'Far', faceId: 'a', distance: m(50), shots: 2 },
    { name: 'Other', faceId: 'b', distance: m(25), shots: 2 },
  ],
}
const units = { units: { range: { fromSi: (x: number) => x, toSi: (x: number) => x, symbol: 'm' } }, language: 'en' }
let n = 0
/** Tens and shots in the outer ring. */
const on = (faceId: string, distance: number, tens: number, outer: number): Group => ({
  id: `g${++n}`,
  name: '',
  faceId,
  disciplineId: 'club',
  cartridgeId: '22-long-rifle',
  distance: m(distance),
  aim: { x: m(0), y: m(0) },
  shots: [...Array.from({ length: tens }, () => 0), ...Array.from({ length: outer }, () => 0.03)].map((x) => ({
    x: m(x),
    y: m(0),
  })),
})
const cartridges = [{ id: '22-long-rifle', bulletDiameter: { value: 5.72 } }]
const resultsOf = (file: ShotbookFile) => {
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  const faces = [...catalogueFaces, ...(file.faces ?? []).map(ownTargetFace)]
  const own = (file.disciplines ?? []).map((d) => ownDisciplineRecord(d, file.faces))
  return sessionResults(file, session, { faces, disciplines: [...catalogueDisciplines, ...own], cartridges }).results
}
const shot = [on('a', 25, 2, 1), on('a', 50, 1, 1), on('b', 25, 1, 1)]
const file = (over: Partial<OwnDiscipline> = {}, groups = shot): ShotbookFile => ({
  ...emptyShotbookFile(),
  sessions: [{ id: 's', date: '2026-12-27', groups }],
  faces: [face('a', 5), face('b', 3)],
  disciplines: [{ ...club, ...over }],
})

describe('the result in a discipline of the user', () => {
  it('has each stage at its own distance and on its own target', () => {
    expect(resultsOf(file())).toMatchObject([
      {
        disciplineId: 'club',
        score: { rings: 25 + 15 + 13 },
        max: 70,
        programme: 7,
        state: 'complete',
        stages: [
          { names: ['Near'], score: { rings: 25 }, max: 30 },
          { names: ['Far'], score: { rings: 15 }, max: 20 },
          { names: ['Other'], score: { rings: 13 }, max: 20 },
        ],
      },
    ])
  })

  it('has only the best shots, from whichever target they are', () => {
    expect(resultsOf(file({ best: 5 }))).toMatchObject([{ score: { rings: 45 }, max: 50, state: 'complete' }])
  })

  it('stays when the discipline and the target are deleted while a session has them', () => {
    const before = file()
    const after = withoutOwnFace(withoutOwnDiscipline(before, 'club'), 'a')
    expect(resultsOf(after)).toEqual(resultsOf(before))
    expect(after.sessions).toBe(before.sessions)
  })

  it('counts shots on a target for the same stage once the user has edited that target', () => {
    const edited = withOwnFace(file(), { ...face('c', 6), name: 'a' }, 'a')
    expect(resultsOf(edited)).toMatchObject([{ score: { rings: 53 }, state: 'complete' }])
    const next = { ...edited, sessions: file({}, [on('c', 25, 2, 1), ...shot.slice(1)]).sessions }
    expect(resultsOf(next)).toMatchObject([{ score: { rings: 54 }, state: 'complete' }])
  })

  it('follows a change of the discipline', () => {
    const [near, ...others] = club.stages
    if (!near) throw new Error('fixture')
    const changed = withOwnDiscipline(file(), { ...club, stages: [{ ...near, shots: 4 }, ...others] })
    expect(resultsOf(changed)).toMatchObject([{ programme: 8, state: 'incomplete' }])
  })
})

const stage = (key: number, at: number) => ({ key, name: '', faceId: 'issf-50m-rifle', distance: m(at), shots: '20' })

describe('a discipline of several distances', () => {
  const from = { disciplines: [], faces: catalogueFaces, display: units as never, t: english }
  const made = (...at: number[]) => {
    const draft = { name: 'Club', stages: at.map((x, i) => stage(i, x)), tenths: false, best: '', alsoKey: 0 }
    return ownDisciplineRecord(disciplineFrom(draft, 'club', from))
  }

  it('is listed with each, and has stages called by them where no two are the same', () => {
    expect(disciplineChoice(made(25, 50), 'Own').detail).toBe('Own · 25 m, 50 m')
    expect(made(25, 50).targets.map((s) => s.stage)).toEqual(['25 m', '50 m'])
    expect(made(25, 25).targets.map((s) => s.stage)).toEqual(['Stage 1', 'Stage 2'])
    // so a changed distance does not leave the name of the old one
    expect(draftOf(made(25, 50), from).stages.map((s) => s.name)).toEqual(['', ''])
  })
})

describe('a copy of a discipline of the catalogue', () => {
  const from = {
    disciplines: catalogueDisciplines,
    faces: catalogueFaces,
    display: units as never,
    t: english,
  }

  it.each(['dsb-25m-grosskaliber-38', 'issf-10m-air-rifle', 'bds-1101'])('scores as %s does', (id) => {
    const original = catalogueDisciplines.find((d) => d.id === id)
    if (!original) throw new Error('fixture')
    const draft = draftOf(original, from)
    expect(Object.values(errorsOf(draft, from)).filter(Boolean)).toEqual([])
    const copy = ownDisciplineRecord(disciplineFrom(draft, 'copy', from))
    const groups = original.targets.map(
      (t): Group => ({
        ...on(t.faceId, copy.targets[0]?.distance ? copy.targets[0].distance.value / 1000 : 0, t.shots ?? 0, 0),
        disciplineId: id,
        cartridgeId: '38',
      }),
    )
    const records = {
      faces: catalogueFaces,
      disciplines: [...catalogueDisciplines, copy],
      cartridges: [{ id: '38', bulletDiameter: { value: 9.1 } }],
    }
    const resultIn = (disciplineId: string) => {
      const session = { id: 's', date: '2026-12-27', groups: groups.map((g) => ({ ...g, disciplineId })) }
      const [first] = sessionResults({ ...emptyShotbookFile(), sessions: [session] }, session, records).results
      return { score: first?.score, max: first?.max, state: first?.state, programme: first?.programme }
    }
    expect(resultIn('copy')).toEqual(resultIn(id))
    expect(resultIn(id).state).toBe('complete')
  })

  it('says why a stage cannot count for another discipline too', () => {
    const kombi = draftOf(
      catalogueDisciplines.find((d) => d.id === 'bds-1101'),
      from,
    )
    const why = (part: object, alsoId = 'bds-1001') => {
      const stages = kombi.stages.map((s) => (s.key === kombi.alsoKey ? { ...s, ...part } : s))
      return errorsOf({ ...kombi, alsoId, stages }, from)['also']
    }
    expect(why({})).toBeUndefined()
    expect(why({ shots: '7' })).toMatch(/another number of shots/)
    expect(why({ distance: m(50) })).toMatch(/is shot at 25 m/)
    expect(why({ faceId: 'issf-10m-air-rifle' })).toMatch(/on another target/)
    expect(why({}, 'dsb-25m-grosskaliber-38')).toMatch(/several stages/)
  })
})
