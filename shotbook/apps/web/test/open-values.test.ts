import { loadCartridgeRules, loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useBullets } from '../src/OpenValues.tsx'
import { openValues, withOpenSet, withRowsSet } from '../src/open-values.ts'

const bulletsOf = vi.hoisted(() => vi.fn<(id: string, groups: readonly Group[]) => Promise<Map<string, number>>>())
vi.mock('../src/photos.ts', async (original) => ({ ...(await original<object>()), bulletsOf }))

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol']
const dsb = 'dsb-25m-grosskaliber-38'
const m = (x: number) => si<'length'>(x)
const all = { disciplineId: dsb, cartridgeId: '38-special', distance: m(25) }
const shot = (id: string, own: Partial<Group>): Group => ({
  id,
  name: id,
  aim: { x: m(0), y: m(0) },
  shots: Array.from({ length: 5 }, () => ({ x: m(0.0011), y: m(0) })),
  ...own,
})
const openIn = (groups: Group[], own: Partial<Session> = {}, bullets: Record<string, number> = {}) => {
  const session: Session = { id: 's', date: '2026-12-27', ...own, groups }
  const older: Session = { id: 'o', date: '2026-12-01', groups: [shot('old', { ...all, faceId: precision })] }
  const file = { format: 'shotbook' as const, version: 11 as const, sessions: [older, session] }
  const { rows, missing, leftOut } = openValues(file, session, catalog, { bullets: new Map(Object.entries(bullets)) })
  return {
    after: withRowsSet(session, rows).groups,
    rows: rows.map((r) => [r.groups.map((g) => g.id), r.suggested, r.from]),
    missing: missing.map((x) => [x.key, x.groups.map((g) => g.id)]),
    leftOut: leftOut.map((x) => [x.group.id, x.why]),
  }
}

it('sets equal open values together, and never one the user has set or cleared', () => {
  const done = shot('a', { ...all, faceId: precision })
  const [b, c] = [shot('b', { suggestedFaceId: rapid }), shot('c', { suggestedFaceId: rapid })]
  const own = shot('d', { ...all, faceId: rapid, distance: m(50) })
  const cleared = shot('e', { ...all, faceId: rapid, leftOpen: ['distance'] })
  const { distance: _, ...noDistance } = cleared
  const open = openIn([done, b, c, own, noDistance], all)
  expect(open.rows).toEqual([
    [
      ['b', 'c'],
      { ...all, faceId: rapid },
      { faceId: 'photo', cartridgeId: 'before', distance: 'before', disciplineId: 'before' },
    ],
  ])
  expect(open.after).toEqual([
    done,
    shot('b', { ...all, faceId: rapid }),
    shot('c', { ...all, faceId: rapid }),
    own,
    noDistance,
  ])
  expect([open.missing, open.leftOut]).toEqual([[], []])
})

it('leaves out a target whose holes speak against the cartridge, one not of the discipline, and one with a cleared face', () => {
  const done = shot('a', { ...all, faceId: precision })
  const open = openIn(
    [
      done,
      // the photo has left the cartridge open
      shot('small', { disciplineId: dsb, suggestedFaceId: rapid, leftOpen: ['cartridgeId'] }),
      shot('other', { ...all, suggestedFaceId: 'issf-10m-air-rifle' }),
      shot('cleared', { ...all, suggestedFaceId: rapid, leftOpen: ['faceId'] }),
      // the button would set the distance, and the discipline that needs a face
      shot('own', { disciplineId: dsb, faceId: 'issf-10m-air-rifle' }),
      shot('without', { suggestedFaceId: rapid, leftOpen: ['faceId'] }),
      shot('settled', { ...all, faceId: 'issf-10m-air-rifle' }),
    ],
    all,
    { small: 0.0057 },
  )
  expect(open.rows).toEqual([])
  expect(open.leftOut).toEqual([
    ['small', { cartridgeId: '38-special', bullet: 0.0057, stated: expect.closeTo(0.0091, 3) }],
    ['other', 'offFace'],
    ['cleared', 'cleared'],
    ['own', 'offFace'],
    ['without', 'cleared'],
  ])
})

it('names what the score needs as missing, and takes nothing from an earlier session', () => {
  // another hole than the smallest usual one would touch the line; with a cartridge only the rule is assumed
  const line = (catalog.faces.find((f) => f.id === 'assra-1')?.rings[1]?.diameter.value ?? 0) / 2
  const onLine = { shots: [{ x: m((line + 3) / 1000), y: m(0) }] }
  const [bare, bullet] = [{ ...onLine, suggestedFaceId: 'assra-1' }, { cartridgeId: '38-special' }]
  expect(openIn([shot('a', bare), shot('b', { ...bare, ...bullet }), shot('plain', {})]).missing).toEqual([
    ['cartridgeId', ['a']],
  ])
  // the usual rule of its face and the smallest usual hole give a score
  const groups = [shot('a', { suggestedFaceId: precision }), shot('b', { suggestedFaceId: precision })]
  const open = openIn(groups)
  expect(open.missing).toEqual([])
  expect(open.rows.map(([ids, values]) => [ids, values])).toEqual([[['a', 'b'], { faceId: precision }]])
})

it('takes the only distance of a discipline, and offers what was picked for all to the next target', () => {
  const { distance: _, ...rest } = all
  expect(openIn([shot('a', { ...rest, faceId: precision })]).rows).toEqual([
    [['a'], { distance: 25 }, { distance: 'discipline' }],
  ])
  const session: Session = {
    id: 's',
    date: '2026-12-27',
    groups: [shot('a', {}), shot('b', { cartridgeId: '9-mm-luger' })],
  }
  const set = withOpenSet(session, new Set(['a', 'b']), { cartridgeId: '38-special' })
  expect(set.groups.map((g) => g.cartridgeId)).toEqual(['38-special', '9-mm-luger'])
  // with its discipline a target is asked for the face that its photo left open, but not for one the user has cleared
  const left = [shot('a', { leftOpen: ['faceId'] }), shot('b', { leftOpen: ['faceId'], suggestedFaceId: rapid })]
  const now = withOpenSet({ ...session, groups: left }, new Set(['a', 'b']), { disciplineId: dsb })
  expect(now.groups.map((g) => g.leftOpen)).toEqual([undefined, ['faceId']])
})

/** A session whose targets were shot on photos. */
const photographed = (...ids: string[]): Session => ({
  id: 's',
  date: '2026-12-27',
  groups: ids.map((id) => shot(id, { shots: [{ x: m(0.0011234), y: m(0) }] })),
})

it('says nothing of the holes until those of every target are read, also of one that has come back', async () => {
  bulletsOf.mockResolvedValueOnce(new Map([['a', 0.0057]]))
  const { result, rerender } = renderHook(useBullets, { initialProps: photographed('a') })
  expect(result.current).toBeUndefined()
  await waitFor(() => expect(result.current?.get('a')).toBe(0.0057))
  const read = Promise.withResolvers<Map<string, number>>()
  bulletsOf.mockReturnValueOnce(read.promise)
  rerender(photographed('a', 'b'))
  expect(result.current).toBeUndefined()
  read.resolve(new Map([['b', 0.0078]]))
  await waitFor(() => expect(result.current?.get('b')).toBe(0.0078))
})
