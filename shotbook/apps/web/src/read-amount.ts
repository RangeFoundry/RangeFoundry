/** Reading a size as it is typed; apart from `amounts.ts`, as the first screen reads none. */
import { readNumber, twoReadings } from '@rangefoundry/range-ui'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { AmountUnit, TypedAmount } from './amounts.ts'

/** The size of a typed amount in SI, none for an empty text, or what is wrong with it. */
export function readAmount(
  { text, unit }: TypedAmount,
  units: readonly AmountUnit[],
  language: string,
  t: Translate,
): { size?: number; error?: string } {
  if (text.trim() === '') return {}
  // as many scopes have it on them: 1/4 MOA
  const [, over, under] = /^\s*(\d+)\s*\/\s*([1-9]\d*)\s*$/.exec(text) ?? []
  const x = under ? Number(over) / Number(under) : readNumber(text, language)
  if (x === undefined) return { error: twoReadings(text, language, t) ?? t('field.number') }
  const { factor = 1 } = units.find((u) => u.name === unit) ?? {}
  return x > 0 ? { size: x * factor } : { error: t('field.positive') }
}
