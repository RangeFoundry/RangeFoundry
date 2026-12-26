import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const cs: Guides = {
  labels: {
    see: 'Uvidíte:',
    trouble: 'Když to nejde',
    next: 'Další návod',
    start: 'Jste tu poprvé? Začněte tímto.',
    others: 'Nebo si vyberte, co potřebujete',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
