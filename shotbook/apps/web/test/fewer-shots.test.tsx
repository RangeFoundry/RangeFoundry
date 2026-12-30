import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { emptyShotbookFile, type Group, newGroup, type Session } from '@rangefoundry/session-model'
import { addEnglish, enHoles } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type AtSave, useFewer, useSavedAsRight } from '../src/FewerShots.tsx'

addEnglish(enHoles)
const records = {
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  cartridges: await loadCartridges(),
}
vi.mock('../src/book.tsx', () => ({ useBook: () => ({ file: emptyShotbookFile() }) }))
vi.mock('../src/scoring.ts', () => ({ useScoring: () => records }))

const target = (id: string, n: number): Group => ({
  ...newGroup(id, id),
  faceId: 'issf-50m-rifle',
  cartridgeId: '308-win',
  disciplineId: 'dsb-gk-standardgewehr-50m',
  distance: si<'length'>(50),
  shots: Array.from({ length: n }, (_, i) => ({ x: si<'length'>(i / 1000), y: si<'length'>(0) })),
})

it('does not ask again of a target that was saved with the question in view, but of one saved without it', () => {
  const session: Session = {
    id: 's',
    date: '2026-12-26',
    groups: [...['a', 'b', 'c'].map((id) => target(id, 5)), target('seen', 5), target('unseen', 5)],
  }
  /** What is asked of the target `id` with 4 shots, once its photo is saved. */
  const askedAfter = (id: string, isInView: boolean) => {
    const group = target(id, 4)
    const atSaveRef: AtSave = { current: undefined }
    const { result, rerender } = renderHook(() => {
      const fewer = useFewer(session, { group })
      useSavedAsRight(fewer, { of: 'photo', isInView: () => isInView, atSaveRef })
      return fewer?.says
    })
    expect(result.current).toBe('4 here, 5 on the others. Is one missing?')
    atSaveRef.current?.()
    rerender()
    return result.current
  }
  expect(askedAfter('seen', true)).toBeUndefined()
  expect(askedAfter('unseen', false)).toBe('4 here, 5 on the others. Is one missing?')
})
