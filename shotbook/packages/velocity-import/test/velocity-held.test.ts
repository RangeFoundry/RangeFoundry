import { groupSchema } from '@rangefoundry/session-model'
import { expect, it } from 'vitest'
import { alreadyHeld } from '../src/index.ts'

it('finds the velocities a group holds, each once', () => {
  const group = groupSchema.parse({
    id: 'g',
    name: 'G',
    aim: { x: 0, y: 0 },
    shots: [{ x: 0, y: 0 }],
    velocities: [{ velocity: 805 }, { velocity: 812.04 }],
  })
  expect(alreadyHeld(group, [805, 805, 812, 812.2])).toEqual([true, false, true, false])
})
