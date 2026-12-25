import type { Group, Session } from '@rangefoundry/session-model'
import { normalsFrom, seededUniforms } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  type Compared,
  compare,
  comparePicture,
  groupStats,
  groupSummary,
  type Summary,
  sessionStats,
  sessionSummary,
  strayShots,
} from '../src/index.ts'

/** `n` holes and velocities with normal scatter, `ratio` times as wide. */
function groupOf(id: string, n: number, seed: number, ratio = 1): Group {
  const normal = normalsFrom(seededUniforms(seed))
  const indexes = Array.from({ length: n }, () => 0)
  return {
    id,
    name: id,
    cartridgeId: 'c',
    distance: si(100),
    aim: { x: si(0), y: si(0) },
    shots: indexes.map(() => ({ x: si(0.01 * ratio * normal()), y: si(0.01 * ratio * normal()) })),
    velocities: indexes.map(() => ({ velocity: si(800 + 5 * ratio * normal()) })),
  }
}
const alone = (group: Group): Compared => ({ groups: [group], summary: groupSummary(groupStats(group)) })
function together(...groups: Group[]): Compared {
  const session: Session = { id: 's', date: '2026-12-20', groups }
  return { groups, summary: sessionSummary(sessionStats(session)) }
}

/** `group` with shot 4 `off` m to the right, or left out with `excluded`. */
const withHole = (group: Group, off: number, excluded = false): Group => ({
  ...group,
  shots: group.shots.map((s, i) => (i === 3 ? { x: si(off), y: si(0), excluded } : s)),
})
const withVelocity = (group: Group, velocity: number, excluded = false): Group => ({
  ...group,
  velocities: (group.velocities ?? []).map((r, i) => (i === 6 ? { velocity: si(velocity), excluded } : r)),
})

const holes = (group: Group): Group => ({ ...group, velocities: [] })

const found = (...compared: Compared[]) =>
  strayShots(compared).map((s) => [s.metric, s.subject, s.of, s.group.id, s.velocity ? 'velocity' : 'shot', s.number])
const shown = (a: Summary, b: Summary) => compare([a, b]).flatMap((r) => (r.cells[1]?.meaningful ? [r.metric] : []))
/** Whether the CEP of the second differs from that of the first. */
const differs = (...of: Compared[]) =>
  compare(of.map((c) => c.summary)).find((r) => r.metric === 'cep')?.cells[1]?.meaningful

const [a, b] = [groupOf('a', 12, 1), groupOf('b', 12, 2)]
/** Half as wide again as `a`, which alone does not show, and with one far shot does. */
const wider = groupOf('b', 12, 3, 1.5)
/** The same for its velocities. */
const uneven = groupOf('b', 12, 4, 2.2)

/** The two far readings of `b`, the compared `i`. */
const ofFar = (i: number) => [
  ['cep', undefined, i, 'b', 'shot', 4],
  ['velocitySd', undefined, i, 'b', 'velocity', 7],
]

describe('a difference that rests on one stray shot', () => {
  it('names the shot, and it is one without which the difference does not show', () => {
    expect(shown(alone(a).summary, alone(withHole(wider, 0.07)).summary)).toEqual(['cep'])
    expect(found(alone(a), alone(withHole(wider, 0.07)))).toEqual([['cep', 1, 1, 'b', 'shot', 4]])
    expect(shown(alone(a).summary, alone(withHole(wider, 0.07, true)).summary)).toEqual([])
  })

  it('shows no difference for one far shot in a group that is not wider', () => {
    expect(shown(alone(a).summary, alone(withHole(b, 0.12)).summary)).toEqual([])
  })

  it('names it all the same where it makes the CEP or the velocity SD much larger, and its hole gets a ring', () => {
    const [first, second] = [groupOf('a', 20, 1), groupOf('b', 20, 2)]
    const far = alone(withVelocity(withHole(second, 0.15), 875))
    expect(far.summary.cep?.value).toBeGreaterThan(2 * (alone(second).summary.cep?.value ?? 0))
    expect(shown(alone(first).summary, far.summary)).toEqual([])
    expect(found(alone(first), far)).toEqual(ofFar(1))
    expect(found(far, alone(first))).toEqual(ofFar(0))
    const compared = [alone(first), far]
    expect(comparePicture(compared, strayShots(compared), undefined).parts[1]?.strays.map((s) => s.number)).toEqual([4])
    expect(found(alone(first), alone(second))).toEqual([])
  })

  it('names one of A, for every subject that differs by it', () => {
    const baseline = withHole(groupOf('a', 12, 38, 1.5), 0.07)
    expect(found(alone(baseline), alone(b), alone(groupOf('c', 12, 3)))).toEqual([
      ['cep', 1, 0, 'a', 'shot', 4],
      ['cep', 2, 0, 'a', 'shot', 4],
    ])
  })

  it('names a velocity', () => {
    expect(found(alone(a), alone(withVelocity(uneven, 850)))).toEqual([['velocitySd', 1, 1, 'b', 'velocity', 7]])
    expect(shown(alone(a).summary, alone(withVelocity(uneven, 850, true)).summary)).toEqual(['cep'])
  })
})

describe('a stray shot among several setups or groups', () => {
  it('names no shot of a third setup, though without it the difference would not show', () => {
    const [first, second] = [alone(holes(groupOf('a', 12, 15))), alone(holes(groupOf('b', 12, 202, 1.7)))]
    const c = holes(groupOf('c', 12, 448, 1.5))
    const [third, quiet] = [alone(withHole(c, 0.07)), alone(withHole(c, 0.07, true))]
    expect([differs(first, second, third), differs(first, second, quiet)]).toEqual([true, false])
    expect(found(first, second, third)).toEqual([['cep', 2, 2, 'c', 'shot', 4]])
  })

  it('names the group of a session too, with the number the shot has in its list', () => {
    const second = withHole(groupOf('second', 6, 27, 1.3), 0.05)
    // a shot left out before it counts in the numbers
    const shots = second.shots.map((s, i) => (i === 0 ? { ...s, excluded: true } : s))
    const session = together(groupOf('first', 6, 127, 1.3), { ...second, shots })
    expect(found(alone(a), session)).toEqual([['cep', 1, 1, 'second', 'shot', 4]])
  })

  it('says nothing where the whole group is wider, or nothing is shown', () => {
    const wide = groupOf('wide', 20, 7, 3)
    expect(shown(alone(a).summary, alone(wide).summary)).toContain('cep')
    expect(found(alone(a), alone(wide))).toEqual([])
    expect(found(alone(a), alone(b))).toEqual([])
    // far out, but the difference is there without it as well
    expect(found(alone(a), alone(withHole(wide, 0.3)))).toEqual([])
  })

  it('leaves a shot out just as excluding it does', () => {
    // in a session of two groups at two distances; the summary of the rest is that of an excluded shot
    const other = groupOf('other', 8, 9, 1.7)
    const near = {
      ...other,
      distance: si<'length'>(50),
      shots: other.shots.map((shot) => ({ x: si<'length'>(shot.x / 2), y: si<'length'>(shot.y / 2) })),
    }
    const far = groupOf('b', 12, 19, 1.7)
    expect(found(alone(a), together(near, withHole(far, 0.07)))).toEqual([['cep', 1, 1, 'b', 'shot', 4]])
    expect(shown(alone(a).summary, together(near, withHole(far, 0.07, true)).summary)).toEqual([])
  })
})
