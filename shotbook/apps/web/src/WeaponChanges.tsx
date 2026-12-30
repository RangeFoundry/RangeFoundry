/** What changed on a weapon, and which other ammunition, lot and position its sessions show, on its page. */
import { Anchor, Button, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { RecordRows, unbroken, useText } from '@rangefoundry/range-ui'
import { changesOf, type OwnWeapon, type WeaponChange } from '@rangefoundry/session-model'
import { setupRuns } from '@rangefoundry/session-stats'
import { addEnglish, enChange, enFace } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useMemo, useState } from 'react'
import { useBook } from './book.tsx'
import { ChangeSheet } from './ChangeSheet.tsx'
import { useChangeText, useRunText } from './change-text.ts'
import { useIdNow } from './listed-ammunition.ts'
import { useSettings } from './settings.tsx'
import { useFirst } from './UsedWith.tsx'

addEnglish(enChange)
addEnglish(enFace)

/** All changes of `weapon`, the last first; of one day those the user entered first. */
function useChanges(weapon: OwnWeapon) {
  const { file } = useBook()
  const idNow = useIdNow()
  return useMemo(() => {
    const entered = changesOf(weapon)
      .toReversed()
      .map((change) => ({ id: change.id, date: change.date, change, run: undefined }))
    const runs = setupRuns(file.sessions, weapon.id, { idNow, ammunition: file.ammunition ?? [] }).map((run) => ({
      id: run.id,
      date: run.first.date,
      change: undefined,
      run,
    }))
    return [...entered, ...runs].toSorted((a, b) => b.date.localeCompare(a.date))
  }, [file, idNow, weapon])
}

export function WeaponChanges({ weapon }: { weapon: OwnWeapon }): ReactElement {
  const t = useText()
  const { language } = useSettings().display
  const changeText = useChangeText()
  const runText = useRunText()
  const all = useChanges(weapon)
  const [shown, button] = useFirst(all)
  const [open, setOpen] = useState(false)
  const [edited, setEdited] = useState<WeaponChange>()
  const show = (change?: WeaponChange) => {
    setEdited(change)
    setOpen(true)
  }
  const oldest = all.at(-1)
  return (
    <>
      {oldest ? (
        <RecordRows
          label={t('change.all')}
          rows={shown.map(({ id, date, change, run }) => {
            const { title, facts } = run ? runText(run) : changeText(weapon, change)
            return {
              id,
              name:
                change && !weapon.retired ? (
                  <Anchor component="button" type="button" ta="start" onClick={() => show(change)}>
                    {title}
                  </Anchor>
                ) : (
                  title
                ),
              facts: [unbroken(dayText(date, language, 'short')), ...facts].join(' · '),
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
        <Button className="words-wrap" variant="default" mt="sm" display="block" onClick={() => show()}>
          {t('change.add')}
        </Button>
      )}
      {oldest && !weapon.retired && (
        <Text size="sm" c="dimmed" mt="xs">
          {unbroken(t('change.first', { date: dayText(oldest.date, language) }))}
        </Text>
      )}
      <ChangeSheet
        // a new form for each change
        key={`${edited?.id} ${open}`}
        opened={open}
        onClose={() => setOpen(false)}
        weapon={weapon}
        change={edited}
      />
    </>
  )
}
