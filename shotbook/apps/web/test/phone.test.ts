import { expect, it } from 'vitest'
import { telOf } from '../src/phone.ts'

it.each([
  ['+49 30 23125 000', 'tel:+493023125000'],
  ['+49 (0)30 23125-000 ext. 5', 'tel:+493023125000'],
  ['0049 (0) 30 / 23125-000, Durchwahl 5', 'tel:00493023125000'],
  ['(0)30 23125000', 'tel:03023125000'],
  ['(030) 23125\u2013000 x5', 'tel:03023125000'],
  ['+49 30 23125000 / +49 30 23125001', 'tel:+493023125000'],
  ['Tel. 030 23125000', undefined],
])('dials %s as %s', (phone, tel) => {
  expect(telOf(phone)).toBe(tel)
})
