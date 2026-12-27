/** The click of a weapon's sight, typed in the unit its maker names and kept as one angle, and which way the hits have to go. */
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import {
  type Display,
  forSizes,
  readNumber,
  rounded,
  shown,
  shownOffset,
  twoReadings,
  useText,
} from '@rangefoundry/range-ui'
import { type Group, weaponOf } from '@rangefoundry/session-model'
import { type GroupStats, type SightMove, sightMove } from '@rangefoundry/session-stats'
import { addEnglish, enWeapon, type Translate } from '@rangefoundry/shotbook-texts'
import { conversions, type Si, si } from '@rangefoundry/units'
import { useBook } from './book.tsx'
import { useSettings } from './settings.tsx'

addEnglish(enWeapon)

/** The units a click is named in, each in rad. */
const clickUnits = { mrad: 1e-3, MOA: conversions.MOA.factor, 'mm / 100 m': 1e-5, 'cm / 100 m': 1e-4 } as const
type ClickUnit = keyof typeof clickUnits
export const clickUnitNames: readonly ClickUnit[] = ['mrad', 'MOA', 'mm / 100 m', 'cm / 100 m']

/** A click as typed. */
export interface TypedClick {
  text: string
  unit: ClickUnit
}

/** `click` in the unit of the settings, or in the first one that needs no more than 3 decimals: a quarter of a minute has none in mrad. */
export function typedClick(click: Si<'angle'> | undefined, { units, language }: Display): TypedClick {
  const own: ClickUnit = units.correction.symbol === 'MOA' ? 'MOA' : 'mrad'
  if (click === undefined) return { text: '', unit: own }
  const isShort = (unit: ClickUnit) => {
    const x = click / clickUnits[unit]
    return Math.abs(x - rounded(x, 3)) < 1e-6
  }
  const unit = [own, ...clickUnitNames].find(isShort) ?? own
  return { text: plainNumber(rounded(click / clickUnits[unit], 4), language), unit }
}

/** "0.1 mrad". */
export function clickText(click: Si<'angle'>, d: Display): string {
  const { text, unit } = typedClick(click, d)
  return `${text} ${unit}`
}

/** The angle of a typed click, none for an empty text, or what is wrong with it. */
export function readClick(
  { text, unit }: TypedClick,
  language: string,
  t: Translate,
): { click?: Si<'angle'>; error?: string } {
  if (text.trim() === '') return {}
  // as many scopes have it on them: 1/4 MOA
  const [, over, under] = /^\s*(\d+)\s*\/\s*([1-9]\d*)\s*$/.exec(text) ?? []
  const x = under ? Number(over) / Number(under) : readNumber(text, language)
  if (x === undefined) return { error: twoReadings(text, language, t) ?? t('field.number') }
  return x > 0 ? { click: si(x * clickUnits[unit]) } : { error: t('field.positive') }
}

/** Which way `move` takes the hits, in clicks or as angles: "Move the hits: 3 clicks right, 1 up". Undefined where that is less than half a click. */
function moveText({ x, y }: SightMove, click: number | undefined, d: Display, t: Translate): string | undefined {
  const ways = [
    { by: x ?? 0, less: 'sight.left', more: 'sight.right' },
    { by: y ?? 0, less: 'sight.down', more: 'sight.up' },
  ] as const
  const said = ways.flatMap(({ by, less, more }) => {
    const way = by < 0 ? less : more
    if (click === undefined) return [{ way, amount: shown('correction', d, Math.abs(by)) }]
    return [{ way, amount: formatNumber(Math.round(Math.abs(by) / click), 0, d.language) }]
  })
  const [first, ...others] = said.filter(({ amount }) => /[1-9]/.test(amount))
  if (!first) return undefined
  // the word for clicks once
  const amount = click === undefined ? first.amount : t('sight.clicks', { n: Number(first.amount) })
  return t('sight.move', { way: [{ ...first, amount }, ...others].map((s) => t(s.way, { by: s.amount })).join(', ') })
}

/** Whether the offset from aim is shown as 0: nothing in it could be chance. */
function isOnAim({ aimOffset: at, measured }: GroupStats, d: Display, t: Translate): boolean {
  return !at || !/[1-9]/.test(shownOffset('length', forSizes(d, measured), { x: at.dx.length, y: at.dy.length }, t))
}

/** Gives which way the hits of a group have to go to its point of aim. Nothing while something is open that this rests on: `isOpen`. `onPhoto`: a photo gave the places, and the app cannot tell which side of it was up. */
export function useMoveText(): (
  group: Group,
  stats: GroupStats,
  at: { isOpen: boolean; onPhoto: boolean },
) => string | undefined {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  return (group, stats, { isOpen, onPhoto }): string | undefined => {
    const move = isOpen ? undefined : sightMove(stats)
    if (!move) return undefined
    if (move.x === undefined && move.y === undefined) return isOnAim(stats, display, t) ? undefined : t('sight.chance')
    const text = moveText(move, weaponOf(file, group)?.click, display, t)
    return text && onPhoto ? t('sight.upright', { move: text }) : text
  }
}
