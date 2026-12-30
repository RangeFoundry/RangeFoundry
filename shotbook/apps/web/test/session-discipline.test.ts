import { loadCartridgeRules, loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import {
  emptyShotbookFile,
  type Group,
  newGroup,
  newSession,
  type Session,
  type Setup,
} from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { disciplineOfTargets, moreExactly } from '../src/session-discipline.ts'
import { goingWith, suggestionsIn } from '../src/suggestions.ts'

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol']
const shots = Array.from({ length: 5 }, (_, i) => ({ x: si<'length'>(i / 100), y: si<'length'>(0) }))
const revolver = { cartridgeId: '38-special', distance: si<'length'>(25) }
let made = 0
const targets = (n: number, faceId: string, own: Setup = revolver): Group[] =>
  Array.from({ length: n }, () => ({ ...newGroup(`g${++made}`, 'Group'), shots, faceId, ...own }))
const session = (id: string, groups: Group[]): Session => ({ ...newSession(id), groups })
const fileOf = (now: Session, before: Session[] = []) => ({ ...emptyShotbookFile(), sessions: [...before, now] })
const of = (groups: Group[], ...before: Session[]) => {
  const now = session('now', groups)
  return disciplineOfTargets(fileOf(now, before), now, catalog, (f) => ['dsb', 'bds', 'bdmp'].includes(f))
}
const shotAs = (disciplineId: string) => session('before', targets(1, precision, { disciplineId }))
const facesOf = (id: string) => catalog.disciplines.find((d) => d.id === id)?.targets.map((t) => t.faceId)

it('finds the discipline that has all targets, not one of the most only', () => {
  const found = of([...targets(4, precision), ...targets(2, rapid)])
  expect(found).toMatchObject({ isClear: true, without: [] })
  expect(found?.ids[0]).toBe('dsb-25m-grosskaliber-38')
  // one for precision targets alone, or for another cartridge
  expect(found?.ids).not.toContain('bdmp-sp-1')
  expect(found?.ids).not.toContain('dsb-25m-pistole')
})

it('leaves it open where several go with precision targets alone', () => {
  const found = of(targets(4, precision))
  expect(found).toMatchObject({ isClear: false, without: [] })
  expect(found?.ids.length).toBeGreaterThan(100)
})

it('puts first what was shot before, then the federation shot most', () => {
  const six = [...targets(4, precision), ...targets(2, rapid)]
  expect(of(six, shotAs('dsb-25m-zentralfeuerpistole'))).toMatchObject({ isClear: true })
  expect(of(six, shotAs('dsb-25m-zentralfeuerpistole'))?.ids[0]).toBe('dsb-25m-zentralfeuerpistole')
})

it('names the one that fits the targets best, whatever federation was shot before', () => {
  const eight = [...targets(4, precision), ...targets(4, rapid)]
  // shot before, but for 30 shots and not for these 40
  const three = [precision, rapid].flatMap((f) => targets(3, f, { ...revolver, disciplineId: 'bdmp-sp-3' }))
  for (const before of [shotAs('bdmp-sp-1'), shotAs('issf-10m-air-pistol'), session('before', three)]) {
    const found = of(eight, before)
    expect(found?.isClear).toBe(true)
    expect(found?.ids[0]).toBe('dsb-25m-grosskaliber-38')
  }
  // the federation still comes first among the others
  const second = of(eight, shotAs('bdmp-sp-1'))?.ids[1]
  expect(catalog.disciplines.find((d) => d.id === second)?.federation).toBe('bdmp')
})

it('counts a target for one face of a programme that has two with the same rings', () => {
  const found = of([...targets(2, 'nra-b-6', {}), ...targets(4, 'nra-b-8', {})])
  // 10 and 20 shots, not 30 on each
  const national = ['cmp-national-match-pistol', 'nra-pistol-national-match', 'ssaa-pistol-national-match']
  expect(found?.ids.slice(0, 3).toSorted()).toEqual(national)
})

it('goes by the distance the discipline is shot at on that face, not on another one', () => {
  const parcours = catalog.disciplines.find((d) => d.id === 'bdmp-epp-pistol')
  const at = (faceId: string, m: number) =>
    parcours && goingWith(targets(1, faceId, { distance: si(m) }), catalog)(parcours).length
  expect([at('bdmp-epp', 30), at('bdmp-epp-small', 10)]).toEqual([1, 1])
  expect([at('bdmp-epp', 10), at('bdmp-epp-small', 30)]).toEqual([0, 0])
})

it('says nothing of targets that are all on own faces', () => {
  const [group] = targets(1, 'own')
  if (!group) throw new Error('no target')
  const now = session('now', [group])
  const own = { id: 'own', name: 'Own', rings: [], blackDiameter: si<'length'>(0.1) }
  expect(disciplineOfTargets({ ...fileOf(now), faces: [own] }, now, catalog, () => false)).toBeUndefined()
})

it('names the target that goes with no discipline of the others, but none for two that have nothing in common', () => {
  const odd = targets(1, 'issf-50m-rifle')
  const found = of([...targets(4, precision), ...odd])
  expect(found?.without).toEqual(odd)
  expect(facesOf(found?.ids[0] ?? '')).toContain(precision)
  expect(of([...targets(1, precision), ...odd])).toMatchObject({ ids: [], isClear: false })
})

it('asks nothing before a face is confirmed, nor once a discipline is set', () => {
  const [recognised] = targets(1, precision)
  if (!recognised) throw new Error('no target')
  const { faceId, ...unconfirmed } = recognised
  expect(of([{ ...unconfirmed, suggestedFaceId: precision }])).toBeUndefined()
  expect(of([...targets(4, precision), ...targets(1, rapid, { disciplineId: 'bds-1201' })])).toBeUndefined()
})

it('takes over no earlier discipline that the other targets do not go with', () => {
  const next = newGroup('next', 'Group')
  const lists = { disciplines: catalog.disciplines, catalog }
  const suggested = (others: Group[]) => {
    const now = session('now', [...others, next])
    return suggestionsIn(fileOf(now, [shotAs('dsb-25m-standardpistole')]), now, next, lists).suggested.disciplineId
  }
  expect(suggested(targets(1, precision, {}))).toBe('dsb-25m-standardpistole')
  expect(suggested(targets(1, rapid, {}))).toBeUndefined()
})

/** What is offered in place of `disciplineId` for `n` targets of five shots. */
const exactOf = (disciplineId: string, n: number, faceId: string, own: Setup) =>
  moreExactly(session('old', targets(n, faceId, { ...own, disciplineId })), catalog).map((d) => d.id)
const pistol = (cartridgeId: string) =>
  exactOf('dsb-25m-pistole-revolver', 2, precision, { cartridgeId, distance: si<'length'>(25) })
const fifty = (own: Setup) => exactOf('dsb-gewehr-50m-gk', 6, 'issf-50m-rifle', { distance: si<'length'>(50), ...own })

it('offers for an entry that stood for several the exact ones that fit, first one of each number', () => {
  const air = { cartridgeId: '4-5-mm-diabolo', distance: si<'length'>(10) }
  const rifle = (n: number, id = 'dsb-gewehr-10m') => exactOf(id, n, 'issf-10m-air-rifle', air)
  // 40 shots: the programme that has just as many, then the one of the other number that is not over
  expect(rifle(8)).toEqual(['dsb-luftgewehr-10m-40', 'dsb-luftgewehr-3-stellung-10m-3x20', 'dsb-luftgewehr-10m-60'])
  expect(rifle(12).slice(0, 2)).toEqual(['dsb-luftgewehr-10m-60', 'dsb-luftgewehr-3-stellung-10m-3x20'])
  // sighters among them: the one that is over by the fewest
  expect(rifle(13)).toEqual(['dsb-luftgewehr-10m-60', 'dsb-luftgewehr-3-stellung-10m-3x20'])
  expect(rifle(8, 'dsb-luftgewehr-10m-40')).toEqual([])
  // 1.37 is for 8,15 x 46 R alone, and says no number of shots
  expect(fifty({ cartridgeId: '8-15-x-46-r' })).toEqual(['dsb-feuerstutzen-50m'])
  expect(fifty({ cartridgeId: '308-win' })).not.toContain('dsb-feuerstutzen-50m')
  expect(fifty({}).at(-1)).toBe('dsb-feuerstutzen-50m')
  // the four 25 m entries differ by cartridge alone
  expect(['9-mm-luger', '357-magnum', '44-rem-mag', '45-auto'].map(pistol)).toEqual([
    ['dsb-25m-pistole-9mm'],
    ['dsb-25m-revolver-357'],
    ['dsb-25m-revolver-44'],
    ['dsb-25m-pistole-45'],
  ])
  // no cartridge of them: all are left to choose from
  expect(pistol('38-special')).toHaveLength(4)
})

it('names the exact one for who has shot the entry that stood for it', () => {
  const air = { cartridgeId: '4-5-mm-diabolo', distance: si<'length'>(10) }
  const now = targets(8, 'issf-10m-air-rifle', air)
  const before = session('before', targets(8, 'issf-10m-air-rifle', { ...air, disciplineId: 'dsb-gewehr-10m' }))
  const found = of(now, before)
  expect(found?.isClear).toBe(true)
  expect(found?.ids[0]).toBe('dsb-luftgewehr-10m-40')
})
