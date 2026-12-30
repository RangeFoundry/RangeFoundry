/** All that is known of a weapon of the user's own, but for its name, each value under what it is. */
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { Facts, type RecordLink, unbroken, useText } from '@rangefoundry/range-ui'
import { type OwnWeapon, today, weaponBy } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { type AmountUnit, amountText, inchesFirst, lengthUnits, rangeUnits, triggerUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'
import { barrelShots } from './weapon-use.ts'

export function WeaponFacts(props: {
  weapon: OwnWeapon
  link: RecordLink
  cartridge: Cartridge | undefined
  shotsInAll: number
}): ReactElement {
  const { link, cartridge, shotsInAll } = props
  const weapon = weaponBy(props.weapon, today())
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const { cartridgeId, notes, optic, click, clickAcross, triggerPull, muzzle, variant, zeroDistance, otherShots } =
    weapon
  const { barrelLength, twist } = weapon
  const { language } = display
  const said = (size: number | undefined, units: readonly AmountUnit[]) =>
    size === undefined ? undefined : unbroken(amountText(size, units, language))
  const turn = said(twist, inchesFirst)
  const day = (date: string) => unbroken(dayText(date, language, 'short'))
  const barrel = barrelShots(file, weapon)
  const n = formatNumber(barrel.n, 0, language)
  return (
    <Facts
      label={weapon.name}
      facts={[
        [t('setup.cartridge'), cartridge ? link('cartridges', cartridge) : cartridgeId],
        [t('weapon.variant'), variant],
        [t('weapon.optic'), optic],
        [t('weapon.click'), said(click, clickUnits(display))],
        [t('weapon.clickAcross'), said(clickAcross, clickUnits(display))],
        [t('weapon.triggerPull'), said(triggerPull, triggerUnits(display))],
        [t('weapon.muzzle'), muzzle],
        [t('weapon.zeroDistance'), said(zeroDistance, rangeUnits(display))],
        [
          t('weapon.barrel'),
          [
            said(barrelLength, lengthUnits(display, 'barrelLength')),
            turn && unbroken(t('weapon.twist.of', { twist: turn })),
          ]
            .filter(Boolean)
            .join(' · ') || undefined,
        ],
        [t('weapon.notes'), notes && <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{notes}</span>],
        [
          t('weapon.barrelShots'),
          (barrel.since ?? otherShots) && (
            <>
              {barrel.since
                ? t('weapon.barrelShots.in', { n, date: day(barrel.since) })
                : t('weapon.barrelShots.all', { n })}
              {otherShots && <br />}
              {otherShots &&
                t('weapon.barrelShots.other', {
                  n: formatNumber(otherShots.count, 0, language),
                  date: day(otherShots.date),
                })}
            </>
          ),
        ],
        [t('stat.shotsInAll'), formatNumber(shotsInAll, 0, display.language)],
      ]}
    />
  )
}
