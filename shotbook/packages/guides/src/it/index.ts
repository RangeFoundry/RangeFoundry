import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const it: Guides = {
  labels: {
    see: 'Vedi:',
    trouble: 'Se non funziona',
    next: 'Prossima guida',
    start: 'È la prima volta? Comincia da questa.',
    others: 'Oppure scegli quella che ti serve',
  },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
