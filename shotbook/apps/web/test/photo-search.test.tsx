import type { PhotoScale } from '@rangefoundry/photo-marks'
import { isWideBore, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { type Group, newGroup } from '@rangefoundry/session-model'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { scaleText } from '../src/photo/Faces.tsx'
import type { Detection, DetectRequest } from '../src/photo/protocol.ts'
import { loadSaid } from '../src/photo/stated.ts'
import { usePhoto } from '../src/photo/use-photo.ts'

const detect = vi.hoisted(() => vi.fn<(request?: DetectRequest) => Promise<Detection>>())
vi.mock('../src/photo/detector.ts', async (original) => ({
  ...(await original<object>()),
  startDetector: () => ({
    open: () => Promise.resolve({ width: 10, height: 10, picture: new Blob() }),
    detect,
    close: () => undefined,
  }),
}))

const nothing: Detection = { marks: [], missed: [], beside: { marks: [], missed: [] }, regions: [] }
const [face] = await loadTargetFaces()
if (!face) throw new Error('No face')

it.each([
  ['sets it', false, 1],
  ['sets nothing once the photo is closed', true, 0],
])('a picked face the photo gives no size for %s', async (_, isClosed, times) => {
  const onUnmeasured = vi.fn<() => void>()
  const said = { faces: [face], stated: [], prefer: [], common: [], insist: false, wide: [], shots: undefined }
  detect.mockResolvedValue(nothing)
  const { result, unmount } = renderHook(() =>
    usePhoto(() => Promise.resolve(said), newGroup('g', '1'), { cartridge: undefined, onUnmeasured }),
  )
  await act(() => result.current.open(new File(['x'], 'x.jpg')))
  const before = detect.mock.calls.length
  const { promise, resolve } = Promise.withResolvers<Detection>()
  detect.mockReturnValue(promise)
  let searched = Promise.resolve()
  act(() => {
    searched = result.current.search({ by: 'face', face })
  })
  await waitFor(() => expect(detect.mock.calls.length).toBe(before + 1))
  if (isClosed) unmount()
  await act(async () => {
    resolve(nothing)
    await searched
  })
  expect(onUnmeasured).toHaveBeenCalledTimes(times)
})

it('calls the scale of a ruler a guess only until the user accepts it', async () => {
  const t = await loadTranslate('en')
  const scale: PhotoScale = {
    source: 'object-guessed',
    toTarget: [1, 0, 0, 0, 1, 0, 0, 0, 1],
    pxPerM: 1000,
    outlines: [],
    ruler: true,
  }
  expect(scaleText(scale, t)).toContain('a guess')
  expect(scaleText({ ...scale, source: 'object' }, t)).toBe('Scale: the ruler on the photo.')
})

it('searches for the same holes with and without a discipline', async () => {
  detect.mockResolvedValue(nothing)
  // one that states the shots of a series, which a search must not look for
  const one = (await loadDisciplines()).find(
    (d) => d.targets.length === 1 && d.targets[0]?.seriesShots && !isWideBore(d),
  )
  const [target] = one?.targets ?? []
  if (!one || !target) throw new Error('no discipline with a series')
  const requestOf = async (own: Partial<Group>) => {
    const group = { ...newGroup('g', '1'), faceId: target.faceId, ...own }
    const load = () => loadSaid({ group, favourites: [], chosen: false, region: undefined, language: 'en' })
    const onUnmeasured = vi.fn<() => void>()
    const { result } = renderHook(() => usePhoto(load, group, { cartridge: undefined, onUnmeasured }))
    await act(() => result.current.open(new File(['x'], 'x.jpg')))
    // that of a musket or a shotgun says that the holes may be wide, and nothing of how many there are
    return { request: { ...detect.mock.lastCall?.[0], wide: [] }, shots: (await load()).shots }
  }
  const [without, withOne] = [await requestOf({}), await requestOf({ disciplineId: one.id })]
  expect([without.shots, withOne.shots]).toEqual([undefined, target.seriesShots])
  expect(withOne.request).toEqual(without.request)
})
