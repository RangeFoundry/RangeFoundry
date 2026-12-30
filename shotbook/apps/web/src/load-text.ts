/** The sizes of ammunition and its load, in words. */
import { type Display, unbroken } from '@rangefoundry/range-ui'
import type { SizeKey } from '@rangefoundry/session-compare'
import type { LoadChange } from '@rangefoundry/session-model'
import { useCallback, useMemo } from 'react'
import { type AmountUnit, amountText, amountUnits, inchesFirst, lengthUnits } from './amounts.ts'
import { useSettings } from './settings.tsx'

/** Every size of ammunition, with the units it is typed in. */
export function ammunitionUnits(display: Display) {
  const { mass, headSize } = amountUnits
  const length = lengthUnits(display, 'length')
  return {
    charge: mass,
    bulletWeight: mass,
    headSize,
    bulletDiameter: inchesFirst,
    caseLength: length,
    overallLength: length,
    baseToOgive: length,
  } satisfies Record<Exclude<SizeKey, 'caseFirings'>, readonly AmountUnit[]>
}

/** {@link ammunitionUnits} for the settings. */
export function useAmmunitionUnits() {
  const { display } = useSettings()
  return useMemo(() => ammunitionUnits(display), [display])
}

/** Gives a size of ammunition with its unit, undefined where it is not known. */
export function useSizeText() {
  const { language } = useSettings().display
  const units = useAmmunitionUnits()
  return useCallback(
    (key: keyof typeof units, si: number | undefined) =>
      si === undefined ? undefined : unbroken(amountText(si, units[key], language)),
    [units, language],
  )
}

/** Gives the value a group changed of its load: "42.3 gr". */
export function useLoadChangeText(): (change: LoadChange) => string {
  const sizeText = useSizeText()
  return (change) =>
    (['charge', 'overallLength', 'baseToOgive'] as const)
      .flatMap((key) => {
        const size = change[key]
        return size === undefined ? [] : (sizeText(key, size) ?? [])
      })
      .join(' ')
}
