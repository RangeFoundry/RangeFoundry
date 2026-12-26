import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const es: Guides = {
  labels: {
    see: 'Verás:',
    trouble: 'Si no funciona',
    next: 'Siguiente guía',
    start: '¿Es tu primera vez? Empieza por esta.',
    others: 'O elige la que necesites',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
