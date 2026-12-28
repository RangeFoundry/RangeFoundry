import { findById, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group } from '@rangefoundry/session-model'
import { groupScore, groupStats, groupSummary } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CompareGrid, GroupStats, ShotTable } from '../src/index.ts'
import { metric, mm, render } from './render.tsx'

const faces = await loadTargetFaces()
const face = findById(faces, 'issf-10m-air-rifle')
if (!face) throw new Error('face issf-10m-air-rifle missing from the catalogue')
const whole = { ...face, decimal: false }

// a 10 and a 9 with the 4.5 mm gauge, and an excluded miss
const group: Group = {
  id: 'g',
  name: 'G',
  aim: { x: mm(0), y: mm(0) },
  shots: [
    { x: mm(0), y: mm(0) },
    { x: mm(3), y: mm(0) },
    { x: mm(-40), y: mm(0), excluded: true },
  ],
}
const stats = groupStats({ ...group, distance: mm(10_000) })
const event = { event: '10m-air-rifle' }

/** What stands in the first column of the table, row by row. */
const numbers = () =>
  screen.getAllByRole('row').map((r) => [...(r.children[0]?.childNodes ?? [])].flatMap((n) => n.textContent || []))

const picks = { onEdit: () => {}, onDelete: () => {}, onFlyer: () => {}, onSelect: () => {} }

it('has no inner ten and no X where the best ring is a 5', () => {
  const nr3 = findById(faces, 'bdmp-nr3')
  if (!nr3) throw new Error('no face bdmp-nr3')
  const score = groupScore(group, nr3, { event: 'bdmp-zg-6-50-m', bullet: mm(5.7) })
  if ('issue' in score) throw new Error(score.issue.code)
  const n = score.score.innerTenCount
  expect(n).toBeGreaterThan(0)
  render(<GroupStats stats={stats} display={metric} score={score} />)
  expect(screen.getByText(`${n} in the inner ring (*)`)).toBeTruthy()
  render(<ShotTable shots={group.shots} display={metric} scores={score.score.shots} {...picks} />)
  expect(screen.getAllByRole('row')[1]?.children[1]?.textContent).toBe('5\u00a0*')
})

describe('ring score', () => {
  it('shows the group total and inner tens in the stats, each shot in the table', () => {
    const score = groupScore(group, whole, event)
    render(<GroupStats stats={stats} display={metric} score={score} />)
    expect(screen.getByText('Score')).toBeTruthy()
    expect(screen.getByText('19')).toBeTruthy()
    expect(screen.getByText('1 inner ten')).toBeTruthy()
    if ('issue' in score) throw new Error(score.issue.code)
    render(<ShotTable shots={group.shots} display={metric} scores={score.score.shots} {...picks} />)
    expect(screen.getByRole('columnheader', { name: 'Score' })).toBeTruthy()
    expect(screen.getAllByRole('row').map((r) => r.children[1]?.textContent)).toEqual(['Score', '10\u00a0X', '9', '0'])
  })

  it('names the bull of each shot, and a sighting shot as such', () => {
    const z18 = findById(faces, 'bds-z18-pg')
    const shots = [
      { x: mm(57.15), y: mm(171.45) },
      { x: mm(-199.35), y: mm(114.3), excluded: true },
    ]
    const { rerender } = render(<ShotTable shots={shots} display={metric} face={z18} {...picks} />)
    expect(numbers()).toEqual([['#'], ['1', 'bull 3'], ['2', 'sighting bull 2', 'sighter', 'excluded']])
    rerender(<ShotTable shots={shots} display={metric} face={face} {...picks} />)
    expect(numbers()).toEqual([['#'], ['1'], ['2', 'excluded']])
  })

  it('puts the tenths small beside the whole rings on a decimal face', () => {
    const score = groupScore(group, face, event)
    if ('issue' in score) throw new Error(score.issue.code)
    render(<GroupStats stats={stats} display={metric} score={score} show={['score']} />)
    expect(screen.getByText('20.7 in tenths').parentElement?.textContent).toBe('Score19 20.7 in tenths')
    render(<ShotTable shots={group.shots} display={metric} scores={score.score.shots} {...picks} />)
    const cells = screen.getAllByRole('row').map((r) => [...(r.children[1]?.childNodes ?? [])])
    expect(cells.map((c) => c.map((n) => n.textContent))).toEqual([
      ['Score', 'in tenths'],
      ['10\u00a0X', '10.9 in tenths'],
      ['9', '9.8 in tenths'],
      ['0', '0.0 in tenths'],
    ])
    // the first number of a cell is whole rings
    expect(screen.getByRole('columnheader', { name: 'Score' })).toBeTruthy()
  })

  it('scores in tenths alone where the discipline counts them', () => {
    const score = groupScore(group, face, event)
    render(<GroupStats stats={stats} display={metric} score={score} countsTenths />)
    expect(screen.getByText('20.7').textContent).toBe('20.7')
    if ('issue' in score) throw new Error(score.issue.code)
    render(<ShotTable shots={group.shots} display={metric} scores={score.score.shots} countsTenths {...picks} />)
    // a centre shot is 10.9; a whole ten on a decimal face keeps its tenth
    expect(screen.getAllByRole('row').map((r) => r.children[1]?.textContent)).toEqual([
      'Score',
      '10.9\u00a0X',
      '9.8',
      '0.0',
    ])
  })

  it('says which hole size the score is from', () => {
    const { rerender } = render(<GroupStats stats={stats} display={metric} score={groupScore(group, face, event)} />)
    expect(screen.getByText('Scored with a hole of 4.50 mm.')).toBeTruthy()
    const centre = { ...face, events: [{ id: 'c', scoring: 'centre' as const }] }
    rerender(<GroupStats stats={stats} display={metric} score={groupScore(group, centre, { event: 'c' })} />)
    expect(screen.getByText('Scored by the centre of each hole.')).toBeTruthy()
  })

  it('says plainly when the face has no scoring rings or the hole size is unknown', () => {
    const { rerender } = render(
      <GroupStats stats={stats} display={metric} score={groupScore(group, { ...face, rings: [] }, event)} />,
    )
    expect(screen.getByText('No score: this target face has no scoring rings.')).toBeTruthy()
    rerender(<GroupStats stats={stats} display={metric} score={groupScore(group, face)} />)
    expect(screen.getByText(/^No score: the hole size is unknown/)).toBeTruthy()
  })

  it('has no score cell without a face, and no score column without scores', () => {
    render(<GroupStats stats={stats} display={metric} />)
    expect(screen.queryByText('Score')).toBeNull()
    render(<ShotTable shots={group.shots} display={metric} {...picks} />)
    expect(screen.queryByRole('columnheader', { name: 'Score' })).toBeNull()
  })
})

const counted = (x: number | undefined) => (x === undefined ? undefined : { value: si<'count'>(x) })

/** The rows of the points for A, B and so on: whole rings, tenths, and whether tenths count. */
const pointRows = (...points: [rings: number, tenths: number | undefined, countsTenths: boolean][]) => {
  const subjects = points.map(([rings, tenths, countsTenths], i) => ({
    label: 'ABCD'.charAt(i),
    summary: { ...groupSummary(stats), score: counted(rings), scoreTenths: counted(tenths), countsTenths },
  }))
  render(<CompareGrid subjects={subjects} display={metric} />)
  return screen.getAllByRole('row', { name: /^Points per shot/ }).map((r) => [...r.children].map((c) => c.textContent))
}
/** Whether the row of the tenths is grey, and its first value bold. */
const looks = () => {
  const row = screen.getByRole('row', { name: /^Points per shot \(in tenths\)/ })
  const value = within(row).getByText('10.39')
  return { grey: row.style.color.includes('dimmed'), bold: value.style.fontWeight === '700' }
}

describe('compared points per shot', () => {
  it('stand in whole rings, then small in tenths, and the notes name them once', () => {
    // B alone counts tenths
    expect(pointRows([9.8, 10.39, false], [9.5, 9.85, true])).toEqual([
      ['Points per shot', '9.80', '9.50', '−0.30'],
      ['Points per shot (in tenths)', '10.39', '9.85', '−0.54'],
    ])
    expect(looks()).toEqual({ grey: true, bold: false })
    expect(screen.getByText(/^Not tested/).textContent?.match(/Points per shot/g)).toHaveLength(1)
  })

  it('are in tenths alone, as large as any value, where every discipline counts them', () => {
    expect(pointRows([9.8, 10.39, true], [9.5, 9.85, true])).toEqual([
      ['Points per shot (in tenths)', '10.39', '9.85', '−0.54'],
    ])
    expect(looks()).toEqual({ grey: false, bold: true })
  })

  it('have a dash for tenths where one has none', () => {
    expect(pointRows([9.8, 10.39, true], [9, undefined, false], [9.5, 9.85, true])).toEqual([
      ['Points per shot', '9.80', '9.00−0.80', '9.50−0.30'],
      ['Points per shot (in tenths)', '10.39', '–', '9.85−0.54'],
    ])
  })
})
