import { loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group } from '@rangefoundry/session-model'
import { groupScore, groupStats } from '@rangefoundry/session-stats'
import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { type GroupStatKey, GroupStats, VelocityStats } from '../src/index.ts'
import { metric, mm, ms, render, us } from './render.tsx'

// a 10 mm square of 4 shots at 100 m, a cold-bore first shot and an excluded flyer
const group: Group = {
  id: 'g',
  name: 'G',
  distance: mm(100_000),
  aim: { x: mm(0), y: mm(0) },
  shots: [
    { x: mm(0), y: mm(0), coldBore: true },
    { x: mm(10), y: mm(0) },
    { x: mm(0), y: mm(10) },
    { x: mm(10), y: mm(10) },
    { x: mm(50), y: mm(50), excluded: true },
  ],
  velocities: [
    { velocity: ms(790), coldBore: true },
    { velocity: ms(800) },
    { velocity: ms(805) },
    { velocity: ms(810) },
    { velocity: ms(900), excluded: true },
  ],
}
const stats = groupStats(group)

/** Whether a group of `shots` has the note that sizes read low. */
const said = (shots: number) => {
  const { unmount } = render(
    <GroupStats
      stats={groupStats({ ...group, shots: Array.from({ length: shots }, (_, i) => ({ x: mm(i), y: mm(0) })) })}
      display={metric}
    />,
  )
  const note = screen.queryByText(/^With 3 to 5 shots, mean radius and CEP read low/)
  unmount()
  return note !== null
}

describe('GroupStats', () => {
  it('shows sizes in mm and mrad, and warns under 5 shots', () => {
    render(<GroupStats stats={stats} display={metric} />)
    expect(screen.getByText('14.14 mm')).toBeTruthy()
    expect(screen.getByText('0.14 mrad')).toBeTruthy()
    expect(screen.getByText('1 excluded')).toBeTruthy()
    expect(screen.getByText('10.00 × 10.00 mm')).toBeTruthy()
    expect(screen.getByText('0.10 × 0.10 mrad')).toBeTruthy()
    expect(screen.getByText('5.00 mm high, 5.00 mm right')).toBeTruthy()
    expect(screen.getByText('Under 5 shots: sizes are rough.')).toBeTruthy()
  })

  it('says from 3 to 5 shots that mean radius and CEP read low', () => {
    expect([2, 3, 5, 6].map(said)).toEqual([false, true, true, false])
  })

  it('shows inches and MOA, and dashes for an empty group', () => {
    const { rerender } = render(<GroupStats stats={stats} display={us} />)
    expect(screen.getByText('.557 in')).toBeTruthy()
    expect(screen.getByText(/^CEP: about half of the shots/)).toBeTruthy()
    expect(screen.getByText('0.49 MOA')).toBeTruthy()
    rerender(<GroupStats stats={groupStats({ ...group, shots: [] })} display={us} />)
    expect(screen.getAllByText('–')).toHaveLength(5)
    expect(screen.queryByText(/Under 5|^CEP: /)).toBeNull()
  })
})

it('says that angles need a distance, and that a score needs a face', () => {
  const { distance: _, ...nowhere } = group
  const score = { issue: { code: 'no-face', params: {} } } as const
  render(<GroupStats stats={groupStats(nowhere)} display={metric} score={score} />)
  expect(screen.getByText('14.14 mm')).toBeTruthy()
  expect(screen.queryByText(/mrad/)).toBeNull()
  expect(screen.getByText(/^No angles: the distance is not set yet\./)).toBeTruthy()
  expect(screen.getByText(/^No score: the target face is not set yet/)).toBeTruthy()
  expect(screen.queryByText(/confirm the suggestion/)).toBeNull()
})

it('says to confirm a suggestion only where there is one', () => {
  const { distance: _, ...nowhere } = group
  const score = { issue: { code: 'no-face', params: {} } } as const
  const suggested = { distance: mm(50_000) }
  render(<GroupStats stats={groupStats(nowhere)} display={metric} score={score} suggested={suggested} />)
  expect(screen.getByText(/^No angles: .* You can also confirm the suggestion\.$/)).toBeTruthy()
  expect(screen.getByText(/^No score: .*Choose one at the top\.$/)).toBeTruthy()
})

it('marks tenths of estimated places as about so, but not the whole rings of a face without tenths', () => {
  const at = { x: mm(1.23456), y: mm(2.34567) }
  const g: Group = { id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: [at, at] }
  const rings = [100, 50].map((d, i) => ({ value: 9 + i, diameter: { value: d } }))
  const shown = (decimal: boolean) => {
    const score = groupScore(g, { id: 'f', rings, decimal, events: [] }, { bullet: mm(5.7) })
    const { container, unmount } = render(
      <GroupStats stats={groupStats(g)} display={metric} score={score} countsTenths show={['score']} />,
    )
    const text = container.textContent ?? ''
    unmount()
    return text
  }
  expect(shown(true)).toMatch(/Score≈/)
  expect(shown(false)).toMatch(/Score20/)
})

it('says which bull holds too many shots, and that sighting shots do not count', async () => {
  const z18 = (await loadTargetFaces()).find((f) => f.id === 'bds-z18-pg')
  if (!z18) throw new Error('no sheet')
  const shots = [
    { x: mm(57.15), y: mm(171.45) },
    { x: mm(57.15), y: mm(172.45) },
    { x: mm(-199.35), y: mm(171.45) },
  ]
  const g: Group = { id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots }
  const score = groupScore(g, z18, { bullet: mm(5.7) })
  render(
    <GroupStats stats={groupStats({ ...g, distance: mm(50_000) }, undefined, z18)} display={metric} score={score} />,
  )
  expect(screen.getByText('Bull 3 holds 2 shots, but the rules allow 1. The score counts them all.')).toBeTruthy()
  // under the shots and under the score
  expect(screen.getAllByText(/1 sighter, not counted$/)).toHaveLength(2)
  expect(screen.getByText('20')).toBeTruthy()
})

describe('pins', () => {
  it('toggles a pin, and a strip shows only its values', async () => {
    const onPin = vi.fn<(key: GroupStatKey) => void>()
    const { rerender } = render(<GroupStats stats={stats} display={metric} pinned={['cep']} onPin={onPin} />)
    expect(screen.getByRole('button', { name: 'Pin CEP to the strip' }).getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(screen.getByRole('button', { name: 'Pin Mean radius to the strip' }))
    expect(onPin).toHaveBeenCalledWith('meanRadius')
    rerender(<GroupStats stats={stats} display={metric} show={['cep', 'shots']} onPin={onPin} />)
    expect(screen.getAllByText(/^(Shots|CEP|Mean radius)$/).map((e) => e.textContent)).toEqual(['Shots', 'CEP'])
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/Under 5/)).toBeNull()
    expect(screen.queryByText(/mrad/)).toBeNull()
  })
})

describe('VelocityStats', () => {
  it('leaves cold-bore shots out of the string and lists them apart', () => {
    render(<VelocityStats stats={stats} display={metric} />)
    expect(screen.getByText('805 m/s')).toBeTruthy()
    expect(screen.getByText('3 velocities')).toBeTruthy()
    expect(screen.getByText('5.0 m/s')).toBeTruthy()
    expect(screen.getByText('10 m/s')).toBeTruthy()
    expect(screen.getByText('Cold bore, not in the string: 790 m/s')).toBeTruthy()
    // the SD interval with the unit once
    expect(screen.getByText(/^likely \d+\.\d to \d+\.\d m\/s$/)).toBeTruthy()
  })

  it('has no spread from one velocity', () => {
    const one = groupStats({ ...group, velocities: [{ velocity: ms(800) }] })
    render(<VelocityStats stats={one} display={metric} />)
    expect(screen.getByText('800 m/s')).toBeTruthy()
    expect(screen.queryByText('0 m/s')).toBeNull()
  })

  it('says that the SD of several groups is within groups', () => {
    const { rerender } = render(<VelocityStats stats={{ ...stats, stringCount: 2 }} display={metric} />)
    expect(screen.getByText(/^The SD is within groups/)).toBeTruthy()
    rerender(<VelocityStats stats={{ ...stats, stringCount: 1 }} display={metric} />)
    expect(screen.queryByText(/within groups/)).toBeNull()
  })

  it('has no mean and no ES over groups of different cartridges, and says why', () => {
    render(<VelocityStats stats={{ ...stats, stringCount: 2, mixedCartridges: true }} display={metric} />)
    expect(screen.queryByText(/^(805|10) m\/s$/)).toBeNull()
    expect(screen.getAllByText('–')).toHaveLength(2)
    // within groups it still means something
    expect(screen.getByText('5.0 m/s')).toBeTruthy()
    expect(screen.getByText(/Mean and ES are left out, as the groups have different cartridges/)).toBeTruthy()
    expect(screen.queryByText(/are over all velocities/)).toBeNull()
  })

  it('says when there are no velocities', () => {
    render(<VelocityStats stats={{ coldBore: [] }} display={metric} />)
    expect(screen.getByText('No velocities')).toBeTruthy()
  })
})

it('has in the strip what sets the missing face, in place of the score', () => {
  const score = { issue: { code: 'no-face', params: {} } } as const
  const props = { stats, display: metric, score, scoreMissing: <button type="button">Choose target</button> }
  const { rerender } = render(<GroupStats {...props} show={['shots', 'score']} />)
  expect(screen.getByRole('button', { name: 'Choose target' })).toBeTruthy()
  // all values say below them why there is none
  rerender(<GroupStats {...props} />)
  expect(screen.queryByRole('button')).toBeNull()
})
