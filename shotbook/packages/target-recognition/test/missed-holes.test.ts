import { expect, it } from 'vitest'
import { missedHoles } from '../src/missed-holes.ts'

const D = 24
const proposal = (x: number, confidence: number) => ({
  x,
  y: 120,
  confidence,
  diameter: D,
  clusterSize: 1,
  clusterId: 0,
})

it('ranks weak peaks near a mark before those farther off, and drops one on a mark or on a better one', () => {
  const weak = [proposal(200, 0.35), proposal(105, 0.2), proposal(100, 0.3), proposal(45, 0.36)]
  const found = missedHoles({ proposals: [proposal(40, 0.9)], weak, flagged: [] }, D)
  expect(found.map((p) => p.x)).toEqual([100, 200])
})
