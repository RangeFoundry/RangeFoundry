import type { DisciplineResult, StageResult } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { RingBars, ringCounts, SessionResult, tallyText } from '../src/index.ts'
import { metric, render } from './render.tsx'

const rings = (sum: number) => ({ rings: sum, tenths: undefined, countsTenths: false })
const stage = (name: string, shots: number, over: Partial<StageResult> = {}): StageResult => ({
  names: name ? [name] : [],
  faceId: 'f',
  score: rings(shots * 9),
  shots,
  programme: 20,
  max: 200,
  state: 'complete',
  groups: [],
  waiting: 0,
  ...over,
})
const match = (stages: StageResult[], over: Partial<DisciplineResult> = {}): DisciplineResult => ({
  disciplineId: 'd',
  score: rings(stages.reduce((n, s) => n + s.shots * 9, 0)),
  shots: stages.reduce((n, s) => n + s.shots, 0),
  programme: 40,
  max: 400,
  state: 'complete',
  groups: [],
  stages,
  cartridgeOpen: false,
  waiting: 0,
  ...over,
})
/** What is shown of `results`, scored in 2 of `groups` groups. */
const shown = (results: DisciplineResult[], groups = 2) => {
  const names = { disciplineName: (id: string) => `Match ${id}`, faceName: (id: string) => `Face ${id}` }
  const { unmount } = render(
    <SessionResult
      of={{ results, scored: 2, groups, waiting: results[0]?.waiting ?? 0 }}
      display={metric}
      {...names}
    />,
  )
  const text = [...screen.getByRole('region', { name: 'Score' }).querySelectorAll('p')]
    .map((p) => p.textContent)
    .join(' | ')
  unmount()
  return text
}

it('shows a complete match, and the discipline that its first stage counts for too', () => {
  const alone = match([stage('Slow', 20)], { disciplineId: 'e', programme: 20, max: 200, stageOf: 'd' })
  expect(shown([match([stage('Slow', 20), stage('Fast', 20)]), alone])).toBe(
    'Match d | 360 of 400 | 40 of 40 shots | Also counts as: Match e | 180 of 200',
  )
})

it('marks a sum in tenths with estimated places, and not one in whole rings', () => {
  const tenths = { rings: 180, tenths: 188.4, countsTenths: true }
  const [about, exact] = [tenths, rings(180)].map((score) =>
    shown([match([stage('', 20)], { score, estimated: true, max: 218 })]).replaceAll('\u202f', ' '),
  )
  expect(about).toContain('| ≈ 188.4 of 218')
  expect(exact).toContain('| 180 of 218')
})

it('says in words which stage lacks shots, and which has too many and how to leave sighters out', () => {
  const none = stage('Fast', 0, { score: undefined, state: 'incomplete' })
  expect(shown([match([stage('Slow', 20), none], { state: 'incomplete' })], 3)).toBe(
    'Match d | 180 of 400 | 20 of 40 shots: 20 missing (Fast) | Score in 2 of 3 groups',
  )
  const many = stage('Slow', 25, { max: undefined, state: 'tooMany' })
  expect(shown([match([many, stage('Fast', 20)], { max: undefined, state: 'tooMany' })])).toBe(
    'Match d | 405 | 45 of 40 shots: 5 too many (Slow) | Are there sighters among them? Tick them under “Flyer” in the list of shots: they no longer count.',
  )
})

it('gives the sum so far while targets wait to count, and calls no saved shot missing', () => {
  const none = stage('Fast', 0, { score: undefined, state: 'incomplete', waiting: 2 })
  const slow = stage('Slow', 20, { waiting: 2 })
  const group = { id: 'g', name: '', aim: { x: si<'length'>(0), y: si<'length'>(0) }, shots: [] }
  const half = match([slow, none], { state: 'incomplete', waiting: 2, groups: [group, group] })
  expect(shown([half], 4)).toBe('Match d | 180 | Sum so far from 2 of 4 targets')
})

it('says that the best shots count, and before the match is complete that the sum is that of all', () => {
  const best = { best: 10, programme: 13 }
  expect(shown([match([stage('', 13)], { ...best, score: rings(99), max: 100 })])).toBe(
    'Match d | 99 of 100 | 13 of 13 shots | The best 10 shots count.',
  )
  const part = stage('', 8, { programme: 13, state: 'incomplete' })
  expect(shown([match([part], { ...best, max: undefined, state: 'incomplete' })])).toBe(
    'Match d | 72 | 8 of 13 shots: 5 missing | This is the sum of all shots. With 13 shots, the best 10 count.',
  )
})

it('tells two matches of one discipline apart by their target, on one face by their stage', () => {
  const [metres, yards] = ['m', 'y'].map((faceId) => match([stage('', 20, { faceId })], { programme: 20, max: 200 }))
  if (!metres || !yards) throw new Error('two')
  expect(shown([metres, yards])).toBe(
    'Match d · Face m | 180 of 200 | 20 of 20 shots | Match d · Face y | 180 of 200 | 20 of 20 shots',
  )
  const [near, far] = ['20 yards', '25 metres'].map((name) => match([stage(name, 20)], { programme: 20, max: 200 }))
  if (!near || !far) throw new Error('two')
  expect(shown([near, far])).toBe(
    'Match d · 20 yards | 180 of 200 | 20 of 20 shots | Match d · 25 metres | 180 of 200 | 20 of 20 shots',
  )
})

it('shows groups without a discipline as one sum, with no state', () => {
  const open = { programme: undefined, state: undefined }
  const faces = [stage('', 5, { ...open, max: 50 }), stage('', 5, { ...open, max: 50, faceId: 'g' })]
  expect(shown([match(faces, { ...open, disciplineId: undefined, max: 100, cartridgeOpen: true })])).toBe(
    'Score | 90 of 100 | The cartridge is not confirmed.',
  )
})

const nine = () => screen.getByRole('button', { name: 'Ring 9: 8 shots' })
const shots = (n: number, value: number, innerTen = false) => Array.from({ length: n }, () => ({ value, innerTen }))

it('counts the inner tens apart, of few shots and of many, and not the inner ring of a face without a 10', () => {
  const line = (...of: ReturnType<typeof shots>[]) => tallyText(of.flat(), false, metric)?.replaceAll('\u00a0', ' ')
  expect(line(shots(2, 10, true), shots(1, 10), shots(1, 9))).toBe('10 X · 10 X · 10 · 9')
  expect(line(shots(2, 10, true), shots(3, 10), shots(6, 9))).toBe('2×10 X · 3×10 · 6×9')
  expect(line(shots(4, 5, true), shots(7, 5))).toBe('11×5')
})

it('counts each ring from the best to the worst that was hit, with the empty ones between, and lights one', () => {
  const of = ringCounts(
    [...shots(2, 10, true), ...shots(8, 9), ...shots(1, 0), ...shots(1, 6)],
    [10, 9, 8, 7, 6, 5],
    metric,
    1,
  )
  if (!of) throw new Error('no bars')
  expect(of.map(({ name, n }) => `${n}×${name}`)).toEqual(['2×10\u00a0X', '0×10', '8×9', '0×8', '0×7', '1×6', '1×0'])
  expect(ringCounts(shots(10, 9), [10, 9], metric)).toBeUndefined()
  const onLight = vi.fn<(name: string | undefined) => void>()
  const { rerender } = render(<RingBars of={of} label="Score" onLight={onLight} />)
  expect(screen.getByRole('button', { name: /^Ring 10/ }).textContent).toBe('X 2')
  // that of the miss has nothing to light
  expect(screen.getAllByRole('button')).toHaveLength(3)
  fireEvent.click(nine())
  expect(onLight).toHaveBeenLastCalledWith('9')
  rerender(<RingBars of={of} label="Score" lit="9" onLight={onLight} />)
  expect(nine().getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(nine())
  expect(onLight).toHaveBeenLastCalledWith(undefined)
  // one tab stop, and the arrows from there
  fireEvent.keyDown(screen.getByRole('button', { name: /^Ring 10/ }), { key: 'ArrowRight' })
  expect(document.activeElement).toBe(nine())
  expect(nine().tabIndex).toBe(0)
})
