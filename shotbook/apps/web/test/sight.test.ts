import { presetUnits } from '@rangefoundry/locale-format'
import { addEnglish, enWeapon, loadTranslate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { moveText } from '../src/sight.ts'

addEnglish(enWeapon)
const t = await loadTranslate('en')
const display = { units: presetUnits('metric-grams'), language: 'en' }

it('counts the clicks to the side by their own angle where it is another one', () => {
  const move = { x: si<'angle'>(1e-3), y: si<'angle'>(1e-3) }
  expect(moveText(move, { click: 1e-4 }, display, t)).toBe('Move the hits: 10 clicks right, 10 up')
  expect(moveText(move, { click: 1e-4, clickAcross: 5e-5 }, display, t)).toBe('Move the hits: 20 clicks right, 10 up')
})
