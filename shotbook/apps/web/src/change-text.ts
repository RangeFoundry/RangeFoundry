/** What changed on a weapon, in words. */
import { formatNumber } from '@rangefoundry/locale-format'
import { colon, unbroken, useText } from '@rangefoundry/range-ui'
import {
  type DatedKey,
  type DatedValues,
  datedKeys,
  type OwnWeapon,
  valuesAfter,
  type WeaponChange,
} from '@rangefoundry/session-model'
import type { SetupMove } from '@rangefoundry/session-stats'
import { addEnglish, enChange, enWeapon, type Translate } from '@rangefoundry/shotbook-texts'
import { type AmountUnit, amountText, inchesFirst, lengthUnits, triggerUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { useShotNames } from './StatsFilter.tsx'
import { useSettings } from './settings.tsx'
import { usePlaceWord } from './setup-text.ts'
import { clickUnits } from './sight.ts'
import { barrelShots } from './weapon-use.ts'

addEnglish(enChange)
addEnglish(enWeapon)

/** Gives a value of a weapon as it is read; undefined where there is none. */
function useValueText(): (key: DatedKey, values: DatedValues) => string | undefined {
  const t = useText()
  const { display } = useSettings()
  const size = (si: number | null | undefined, units: readonly AmountUnit[]) =>
    typeof si === 'number' ? unbroken(amountText(si, units, display.language)) : undefined
  return (key, values) => {
    if (key === 'optic' || key === 'muzzle') return values[key] ?? undefined
    if (key === 'click' || key === 'clickAcross') return size(values[key], clickUnits(display))
    if (key === 'triggerPull') return size(values[key], triggerUnits(display))
    if (key === 'barrelLength') return size(values[key], lengthUnits(display, 'barrelLength'))
    if (key === 'otherShots') return values[key] ? t('count.shots', { n: values[key].count }) : undefined
    const turn = size(values[key], inchesFirst)
    return turn && unbroken(t('weapon.twist.of', { twist: turn }))
  }
}

/** What the value of a field is called. */
const labels = {
  click: 'weapon.click',
  clickAcross: 'weapon.clickAcross',
  triggerPull: 'weapon.triggerPull',
  optic: 'weapon.optic',
  barrelLength: 'weapon.barrelLength',
  twist: 'weapon.twist.short',
  otherShots: 'weapon.otherShots',
  muzzle: 'weapon.muzzle',
} as const satisfies Record<DatedKey, string>

/** "1,500 g → 800 g", or what came alone where nothing is known of the time before, or it is the same. */
function pairText(key: DatedKey, was: string | undefined, now: string | undefined, t: Translate): string {
  if (was === undefined || was === now) return now ?? ''
  if (now !== undefined && (key === 'optic' || key === 'muzzle')) return t('change.instead', { now, was })
  return `${was} → ${now ?? '–'}`
}

/** Gives each value of `was` and what came after it; `hasNames` with the names of all fields. */
export function useMovedText(): (was: DatedValues, now: DatedValues, hasNames?: boolean) => string[] {
  const t = useText()
  const valueText = useValueText()
  return (was, now, hasNames = false) =>
    datedKeys
      .filter((key) => key in was && key !== 'otherShots')
      .flatMap((key) => {
        const text = pairText(key, valueText(key, was), valueText(key, now), t)
        const isNamed = hasNames || key === 'click' || key === 'clickAcross'
        if (text === '') return []
        return isNamed ? `${t(labels[key])}${colon(t)}${text}` : text
      })
}

/** Gives what an optic other than the one of `was` keeps of it: "1 click: 0.1 mrad (stays)". */
export function useStaysText(): (was: DatedValues, now: DatedValues) => string[] {
  const t = useText()
  const valueText = useValueText()
  return (was, now) =>
    (was.optic ?? undefined) === (now.optic ?? undefined)
      ? []
      : (['click', 'clickAcross'] as const).flatMap((key) => {
          const value = was[key] === now[key] ? valueText(key, now) : undefined
          return value === undefined ? [] : `${t(labels[key])}${colon(t)}${t('change.stays', { value })}`
        })
}

/** Gives the values of `held` with their names: "Trigger pull: 1,500 g". */
export function useHeldText(): (held: DatedValues) => string {
  const t = useText()
  const valueText = useValueText()
  return (held) =>
    datedKeys
      .flatMap((key) => {
        const text = valueText(key, held)
        return text === undefined ? [] : `${t(labels[key])}${colon(t)}${text}`
      })
      .join(', ')
}

/** Gives the title of a change of a weapon, and what is known of it. */
export function useChangeText(): (weapon: OwnWeapon, change: WeaponChange) => { title: string; facts: string[] } {
  const t = useText()
  const { file } = useBook()
  const { language } = useSettings().display
  const movedText = useMovedText()
  return (weapon, change) => {
    const { parts, was, note } = change
    const shots = parts.includes('barrel') ? barrelShots(file, weapon, change.id).n : undefined
    const n = formatNumber(shots ?? 0, 0, language)
    const other = was.otherShots?.count
    const oldBarrel =
      other === undefined
        ? t('change.oldBarrel.in', { n })
        : t('change.oldBarrel', { n, m: formatNumber(other, 0, language) })
    return {
      title: parts.map((part) => t(`change.${part}`)).join(' · '),
      facts: [
        ...movedText(was, valuesAfter(weapon, change.id)),
        ...(note ? [note] : []),
        ...(shots === undefined || shots + (other ?? 0) === 0 ? [] : [oldBarrel]),
      ],
    }
  }
}

/** Gives the title of a change that the sessions show, and what it is. */
export function useRunText(): (run: SetupMove) => { title: string; facts: string[] } {
  const t = useText()
  const placeWord = usePlaceWord()
  const { nameOf } = useShotNames()
  return (run) => {
    if (run.kind === 'lot')
      return { title: t('change.lot', { lot: run.now }), facts: [nameOf('ammunition', run.ammunitionId)] }
    if (run.kind === 'ammunition') {
      const [now, was] = [nameOf('ammunition', run.now), nameOf('ammunition', run.was)]
      return { title: t('change.ammunition'), facts: [t('change.instead', { now, was })] }
    }
    const [now, was] = [run.now, run.was].map((p) =>
      [placeWord(p.position), placeWord(p.rest)].filter(Boolean).join(', '),
    )
    return { title: t('change.position'), facts: [t('change.instead', { now: now ?? '', was: was ?? '' })] }
  }
}
