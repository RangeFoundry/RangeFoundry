/** The weather of a session in words. */
import { colon, conditionText, type Display, rounded, shownTo, useText } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { useSettings } from './settings.tsx'

/** A temperature as it was typed: with a tenth only where it has one. */
function temperatureText(kelvin: number, d: Display): string {
  const isWhole = Number.isInteger(rounded(d.units.temperature.fromSi(kelvin), 1))
  return shownTo('temperature', d, kelvin, isWhole ? 0 : 1)
}

/** The conditions of `session` in one line. */
export function useWeather({ conditions }: Session): string {
  const t = useText()
  const { display } = useSettings()
  const { temperature, wind, light } = conditions ?? {}
  const windText = conditionText('wind', wind, t)
  return [
    temperature !== undefined && temperatureText(temperature, display),
    windText && `${t('session.wind')}${colon(t)}${windText}`,
    conditionText('light', light, t),
  ]
    .filter(Boolean)
    .join(' · ')
}
