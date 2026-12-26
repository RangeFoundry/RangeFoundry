import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const pl: Guides = {
  labels: {
    see: 'Zobaczysz:',
    trouble: 'Jeśli to nie działa',
    next: 'Następna instrukcja',
    start: 'Pierwszy raz tutaj? Zacznij od tej.',
    others: 'Albo wybierz to, czego potrzebujesz',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
