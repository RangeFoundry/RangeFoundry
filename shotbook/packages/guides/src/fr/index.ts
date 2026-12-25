import type { Guides } from '../index.ts'
import { compare } from './compare.ts'
import { data } from './data.ts'
import { first } from './first.ts'
import { numbers } from './numbers.ts'
import { photo } from './photo.ts'
import { score } from './score.ts'
import { velocities } from './velocities.ts'

export const fr: Guides = {
  labels: { see: 'Vous voyez :', trouble: 'Si cela ne marche pas', next: 'Guide suivant :' },
  guides: { first, photo, velocities, numbers, compare, score, data },
}
