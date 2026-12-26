import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const sv: Guides = {
  labels: {
    see: 'Du ser:',
    trouble: 'Om det inte fungerar',
    next: 'Nästa guide',
    start: 'Ny här? Börja med den här.',
    others: 'Eller välj det du behöver',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
