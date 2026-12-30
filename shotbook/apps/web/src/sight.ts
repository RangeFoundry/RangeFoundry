/** The click of a weapon's sight, in the units makers name it in, and which way the hits have to go. */
import { formatNumber } from '@rangefoundry/locale-format'
import { type Display, forSizes, shown, shownOffset, useText } from '@rangefoundry/range-ui'
import { type Group, weaponOf, weaponOn } from '@rangefoundry/session-model'
import { type GroupStats, type SightMove, sightMove } from '@rangefoundry/session-stats'
import { addEnglish, enWeapon, type Translate } from '@rangefoundry/shotbook-texts'
import { conversions } from '@rangefoundry/units'
import { useBook } from './book.tsx'
import { useSettings } from './settings.tsx'

addEnglish(enWeapon)

/** The units a click is named in, first that of the settings. */
export const clickUnits = ({ units }: Display) => {
  const all = [
    { name: 'mrad', factor: 1e-3 },
    { name: 'MOA', factor: conversions.MOA.factor },
    { name: 'mm / 100 m', factor: 1e-5 },
    { name: 'cm / 100 m', factor: 1e-4 },
    { name: 'in / 100 yd', factor: 1 / 3600 },
  ]
  return all.toSorted((a, b) => Number(b.name === units.correction.symbol) - Number(a.name === units.correction.symbol))
}

/** The angle a click moves the hits by, up or down and to the side; undefined where the weapon does not say it. */
interface Clicks {
  click?: number | undefined
  /** Only where it is another one. */
  clickAcross?: number | undefined
}

/** Which way `move` takes the hits, in clicks or as angles: "Move the hits: 3 clicks right, 1 up". Undefined where that is less than half a click. */
export function moveText(
  { x, y }: SightMove,
  { click, clickAcross = click }: Clicks,
  d: Display,
  t: Translate,
): string | undefined {
  const ways = [
    { by: x ?? 0, one: clickAcross, less: 'sight.left', more: 'sight.right' },
    { by: y ?? 0, one: click, less: 'sight.down', more: 'sight.up' },
  ] as const
  const said = ways.flatMap(({ by, one, less, more }) => {
    const way = by < 0 ? less : more
    if (one === undefined || click === undefined) return [{ way, amount: shown('correction', d, Math.abs(by)) }]
    return [{ way, amount: formatNumber(Math.round(Math.abs(by) / one), 0, d.language) }]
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

/** Gives which way the hits of a group shot on `day` have to go to its point of aim, by the clicks the weapon had then. Nothing while something is open that this rests on: `isOpen`. `onPhoto`: a photo gave the places, and the app cannot tell which side of it was up. */
export function useMoveText(): (
  group: Group,
  stats: GroupStats,
  at: { day: string; isOpen: boolean; onPhoto: boolean },
) => string | undefined {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  return (group, stats, { day, isOpen, onPhoto }): string | undefined => {
    const move = isOpen ? undefined : sightMove(stats)
    if (!move) return undefined
    if (move.x === undefined && move.y === undefined) return isOnAim(stats, display, t) ? undefined : t('sight.chance')
    const weapon = weaponOf(file, group)
    const text = moveText(move, weapon ? weaponOn(weapon, day) : {}, display, t)
    return text && onPhoto ? t('sight.upright', { move: text }) : text
  }
}
