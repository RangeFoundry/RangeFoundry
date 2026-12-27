/** A discipline or a target of the user's own as a link, and what a link from a stranger may not do. */
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import {
  emptyShotbookFile,
  fileVersion,
  maxNameLength,
  type OwnDiscipline,
  type OwnFace,
  ownDisciplineSchema,
  ownFaceSchema,
  type ShotbookFile,
  withOwnFace,
  withoutOwnDiscipline,
  withoutOwnFace,
} from '@rangefoundry/session-model'
import { describe, expect, it } from 'vitest'
import {
  linkOf,
  makeLink,
  maxDisciplines,
  maxFaces,
  maxLinkData,
  maxUnpacked,
  readLink,
  withShared,
} from '../src/entry-link.ts'

const face = (id: string, ten = 0.05, over: object = {}): OwnFace =>
  ownFaceSchema.parse({ id, name: `Target ${id}`, rings: [{ value: 10, diameter: ten }], blackDiameter: ten, ...over })
const discipline = (id: string, faceId: string, over: object = {}): OwnDiscipline =>
  ownDisciplineSchema.parse({ id, name: `Match ${id}`, stages: [{ faceId, distance: 25, shots: 20 }], ...over })

const club = discipline('club', 'own')
const kombi = discipline('kombi', 'own', {
  name: 'Vereinsabend “Süd” 🎯',
  stages: [
    { name: 'Near', faceId: 'own', distance: 25, shots: 20, alsoScoredAs: 'club' },
    { name: 'Far', faceId: 'issf-50m-rifle', distance: 50, shots: 20 },
  ],
  best: 30,
})
const file: ShotbookFile = {
  ...emptyShotbookFile(),
  sessions: [{ id: 's', date: '2026-12-27', place: 'Secret range', groups: [] }],
  faces: [face('unused'), face('own')],
  weapons: [{ id: 'w', name: 'Secret weapon' }],
  disciplines: [club, discipline('other', 'unused'), kombi],
}

const link = async (from: ShotbookFile, kind: 'faces' | 'disciplines', id: string): Promise<string> => {
  const made = await makeLink(from, kind, id)
  if (made === undefined) throw new Error('no link')
  return made
}
const read = async (text: string) => {
  const shared = await readLink(text)
  if (typeof shared === 'string') throw new Error(shared)
  return shared
}
/** A link as another program may make it. */
const forged = (content: object | string, version = fileVersion) =>
  linkOf(
    `${version}.${deflateRawSync(typeof content === 'string' ? content : JSON.stringify(content)).toString('base64url')}`,
  )
const empty = emptyShotbookFile()

const longest = 'n'.repeat(maxNameLength)
/** `count` disciplines with 20 stages, each also counting as the next, on `targets` targets. */
const chain = (count: number, targets: number) => {
  const faces = Array.from({ length: targets }, (_, i) => face(`f${i}`, 0.05, { name: longest }))
  const stages = (of: number) =>
    Array.from({ length: 20 }, (_, i) => ({
      name: longest,
      faceId: `f${(of * 20 + i) % targets}`,
      distance: 25,
      shots: 5,
      ...(i === 0 && of + 1 < count && { alsoScoredAs: `d${of + 1}` }),
    }))
  const disciplines = Array.from({ length: count }, (_, i) =>
    discipline(`d${i}`, 'f0', { name: longest, stages: stages(i) }),
  )
  return { faces, disciplines }
}

describe('a link', () => {
  it('gives the same discipline with the one it counts for and their own target, and holds nothing else', async () => {
    const url = await link(file, 'disciplines', 'kombi')
    const { file: next, entry, isHere } = withShared(empty, await read(url))
    expect({ entry, isHere }).toEqual({ entry: kombi, isHere: false })
    expect(next).toEqual({ ...empty, faces: [face('own')], disciplines: [kombi, club] })
    // no chat takes the last letter for the end of its sentence
    const [, data = ''] = /code=\d+\.([\w-]+)\.x$/.exec(url) ?? []
    const text = inflateRawSync(Buffer.from(data, 'base64url')).toString()
    expect(Object.keys(JSON.parse(text))).toEqual(['faces', 'disciplines'])
    expect(text).not.toMatch(/Secret|unused/)
  })

  it('gives the same target', async () => {
    const url = await link(file, 'faces', 'own')
    expect(withShared(empty, await read(url)).file).toEqual({ ...empty, faces: [face('own')] })
  })

  it('is read from a message that wraps it and has words around it', async () => {
    const url = await link(file, 'disciplines', 'kombi')
    const wrapped = url.replaceAll(/(.{60})/g, '$1\r\n')
    expect((await read(`Look: ${wrapped} see you there`)).entry).toEqual(kombi)
    expect((await read(`(${url}).`)).entry).toEqual(kombi)
  })

  it.each([
    ['cut off', async () => (await link(file, 'disciplines', 'kombi')).slice(0, -5), 'broken'],
    [
      'with letters changed',
      async () => (await link(file, 'disciplines', 'kombi')).replace(/.{9}$/, 'AAAAAAAAA'),
      'broken',
    ],
    ['without data', async () => linkOf('7.'), 'broken'],
    ['that is none', async () => 'https://example.org/', 'broken'],
    ['with a wrong value', async () => forged({ faces: [{ ...face('own'), blackDiameter: 1e9 }] }), 'broken'],
    ['with nothing in it', async () => forged('null'), 'broken'],
    ['of a newer app', async () => forged({ faces: [face('own')] }, fileVersion + 1), 'newer'],
  ])('%s is refused', async (_, make, why) => {
    expect(await readLink(await make())).toBe(why)
  })

  it('is refused when it is too long, or too much once unpacked, though all in it is right', async () => {
    const noise = Array.from(crypto.getRandomValues(new Uint8Array(maxLinkData)), (b) => b.toString(16)).join('')
    const long = face(noise, 0.05, { name: 'Long' })
    expect(JSON.stringify(long).length).toBeLessThan(maxUnpacked)
    expect(await readLink(forged({ faces: [long] }))).toBe('broken')
    expect(await makeLink({ ...empty, faces: [long] }, 'faces', noise)).toBeUndefined()
    const blown = forged(`${JSON.stringify({ faces: [face('own')] })}${' '.repeat(maxUnpacked)}`)
    expect(blown.length).toBeLessThan(maxLinkData)
    expect(await readLink(blown)).toBe('broken')
  })

  it('cannot delete what is here', async () => {
    const next = discipline('new', 'own', {
      stages: [{ faceId: 'own', distance: 25, shots: 20, alsoScoredAs: 'club' }],
    })
    const shared = await read(
      forged({ faces: [{ ...face('own'), retired: {} }], disciplines: [next, { ...club, retired: true }] }),
    )
    const disciplines = [...(file.disciplines ?? []), next]
    expect(withShared(file, shared).file).toEqual({ ...file, disciplines })
  })
})

describe('a link holds no more than one entry needs', () => {
  it('and is refused with more disciplines or targets', async () => {
    const most = chain(maxDisciplines, maxFaces)
    expect((await read(forged(most))).file).toEqual({ ...empty, ...most })
    expect(await readLink(forged(chain(maxDisciplines + 1, 1)))).toBe('broken')
    expect(await readLink(forged(chain(maxDisciplines, maxFaces + 1)))).toBe('broken')
  })

  const name = `${longest}n`
  it.each<[string, 'faces' | 'disciplines', Partial<ShotbookFile>]>([
    ['target', 'faces', { faces: [face('own', 0.05, { name })] }],
    ['discipline', 'disciplines', { disciplines: [discipline('own', 'own', { name })] }],
    [
      'stage',
      'disciplines',
      { disciplines: [discipline('own', 'own', { stages: [{ name, faceId: 'own', distance: 25, shots: 5 }] })] },
    ],
  ])('and is neither read nor made with a name of a %s that its field does not take', async (_, kind, over) => {
    const long = { ...empty, faces: [face('own')], ...over }
    expect(await readLink(forged(long))).toBe('broken')
    expect(await makeLink(long, kind, 'own')).toBeUndefined()
  })
})

describe('adding from a link', () => {
  it('finds it here the second time, and on the device it came from', async () => {
    const shared = await read(await link(file, 'disciplines', 'kombi'))
    const { file: once } = withShared(empty, shared)
    expect(withShared(once, shared)).toEqual({ file: once, entry: kombi, isHere: true })
    expect(withShared(file, shared)).toEqual({ file, entry: kombi, isHere: true })
  })

  it('keeps both when the same id stands for something else here, once', async () => {
    const other = discipline('kombi', 'issf-50m-rifle')
    const here = { ...empty, disciplines: [other] }
    const shared = await read(await link(file, 'disciplines', 'kombi'))
    const added = withShared(here, shared)
    expect(added.isHere).toBe(false)
    expect(added.file.disciplines).toEqual([other, { ...kombi, id: added.entry.id }, club])
    expect(withShared(added.file, shared)).toEqual({ ...added, isHere: true })
  })

  it('offers again what was deleted here', async () => {
    const shared = await read(await link(file, 'disciplines', 'kombi'))
    const deleted = withoutOwnFace(withoutOwnDiscipline(file, 'kombi'), 'own')
    expect(withShared(deleted, shared)).toEqual({ file, entry: kombi, isHere: false })
  })

  it('has the rings of the sender where the target was edited here, and those now where it was edited there', async () => {
    const shared = await read(await link(file, 'disciplines', 'club'))
    const edited = withOwnFace({ ...file, disciplines: [] }, face('next', 0.08), 'own')
    const { file: added, entry } = withShared(edited, shared)
    const stage = 'stages' in entry ? entry.stages[0] : undefined
    expect(added.faces?.find((f) => f.id === stage?.faceId)).toEqual({ ...face('own'), id: stage?.faceId })
    expect(stage?.faceId).not.toBe('own')

    const changed = withOwnFace(file, face('next', 0.08), 'own')
    const now = await read(await link(changed, 'disciplines', 'club'))
    expect(now.file.faces).toEqual([face('next', 0.08)])
    expect(withShared(changed, now).isHere).toBe(true)
  })
})
