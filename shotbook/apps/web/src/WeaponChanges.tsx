/** What changed on a weapon, and which other ammunition, lot and position its sessions show, on its page: each with what its results say. */
import { Button, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { RecordRows, unbroken, useText } from '@rangefoundry/range-ui'
import type { OwnWeapon } from '@rangefoundry/session-model'
import { addEnglish, enChange, enFace } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { ChangeSheet } from './ChangeSheet.tsx'
import { answerText, useAlsoText, useChanges, useRowText } from './change-effects.ts'
import { useBeside } from './layout.ts'
import { useSettings } from './settings.tsx'
import { useFirst } from './UsedWith.tsx'
import { AnchorLink } from './ui.tsx'

addEnglish(enChange)
addEnglish(enFace)

export function WeaponChanges({ weapon }: { weapon: OwnWeapon }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const rowText = useRowText()
  const alsoText = useAlsoText()
  const { rows, effectsOf } = useChanges(weapon)
  const [shown, button] = useFirst(rows)
  const [isAdding, setAdding] = useState(false)
  const isBeside = useBeside()
  // those of new lots stand after the others
  const [oldest] = rows.map((row) => row.date).toSorted()
  return (
    <>
      {oldest ? (
        <RecordRows
          label={t('change.all')}
          rows={shown.map((row) => {
            const { title, facts } = rowText(weapon, row)
            const effect = effectsOf?.(row)[0]
            const also = alsoText(weapon, effect)
            return {
              id: row.id,
              name: (
                <AnchorLink
                  to="/library/weapons/$weaponId/changes/$changeId"
                  params={{ weaponId: weapon.id, changeId: row.id }}
                  search
                  // with the session that led here, for the way back
                  state
                  // beside it the list stays where it is
                  resetScroll={!isBeside}
                >
                  {title}
                </AnchorLink>
              ),
              facts: [
                unbroken(dayText(row.date, language, 'short')),
                ...facts,
                ...(also ? [t('change.also', { what: also })] : []),
              ].join(' · '),
              value: effectsOf && (
                <Text fw={700}>
                  {answerText(effect, t)}
                  <span aria-hidden="true">{'\u00a0›'}</span>
                </Text>
              ),
            }
          })}
        />
      ) : (
        <Text size="sm" c="dimmed">
          {t('change.empty')}
        </Text>
      )}
      {button}
      {!weapon.retired && (
        <Button className="words-wrap" variant="default" mt="sm" display="block" onClick={() => setAdding(true)}>
          {t('change.add')}
        </Button>
      )}
      {oldest && !weapon.retired && (
        <Text size="sm" c="dimmed" mt="xs">
          {unbroken(t('change.first', { date: dayText(oldest, language) }))}
        </Text>
      )}
      <ChangeSheet opened={isAdding} onClose={() => setAdding(false)} weapon={weapon} />
    </>
  )
}
