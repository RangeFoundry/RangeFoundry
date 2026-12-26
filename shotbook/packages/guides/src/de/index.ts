import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const de: Guides = {
  labels: {
    see: 'Du siehst:',
    trouble: 'Wenn es nicht klappt',
    next: 'Nächste Anleitung',
    start: 'Neu hier? Fang mit dieser an.',
    others: 'Oder such dir aus, was du brauchst',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
