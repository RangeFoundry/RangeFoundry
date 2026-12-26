import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const en: Guides = {
  labels: {
    see: 'You see:',
    trouble: 'If it does not work',
    next: 'Next guide',
    start: 'New here? Start with this one.',
    others: 'Or pick what you need',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
