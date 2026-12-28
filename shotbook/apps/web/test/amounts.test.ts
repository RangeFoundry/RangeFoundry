import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { expect, it } from 'vitest'
import { amountText, amountUnits, typedAmount } from '../src/amounts.ts'
import { readAmount } from '../src/read-amount.ts'

const { mass } = amountUnits
const t = await loadTranslate('en')
const read = (text: string, unit: string, language = 'en') => readAmount({ text, unit }, mass, language, t)

it('stores a charge in kg and shows it in the unit it was typed in', () => {
  const grains = read('42.3', 'gr').size ?? 0
  expect(grains).toBeCloseTo(0.00274099, 8)
  expect(typedAmount(grains, mass, 'de')).toEqual({ text: '42,3', unit: 'gr' })
  const grams = read('2,74', 'g', 'de').size ?? 0
  expect(grams).toBeCloseTo(0.00274, 12)
  expect(amountText(grams, mass, 'de')).toBe('2,74 g')
})

it('takes no size from an empty text, and says what is wrong with another', () => {
  expect(read(' ', 'gr')).toEqual({})
  expect(read('0', 'gr')).toEqual({ error: t('field.positive') })
  expect(read('x', 'gr')).toEqual({ error: t('field.number') })
})
