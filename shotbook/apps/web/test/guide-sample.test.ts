import { compare, groupSummary } from '@rangefoundry/session-stats'
import { expect, it } from 'vitest'
import { setups } from '../src/guide-sample.ts'

it('the pictures of the guides show what the app would: a shaded CEP, with half of the shots inside it', () => {
  const [a, b] = setups
  const cep = compare([groupSummary(a.stats), groupSummary(b.stats)]).find((r) => r.metric === 'cep')
  expect(cep?.cells[1]?.meaningful).toBe(true)
  for (const { shots, stats } of setups) {
    const inside = shots.filter(({ x, y }) => Math.hypot(x, y) / 1000 < (stats.cep?.length ?? 0))
    expect(Math.abs(inside.length - 10)).toBeLessThanOrEqual(1)
  }
})
