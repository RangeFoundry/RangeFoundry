/** A quiet card over the sessions: they are on this device only, and the last file is old or there is none. */
import { Button, Group, Paper, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { useText } from '@rangefoundry/range-ui'
import { today } from '@rangefoundry/session-model'
import { addEnglish, enBackup } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { useInstallCard } from './Install.tsx'
import { fileReminder, remindLater } from './last-file.ts'

addEnglish(enBackup)

/** Fewer sessions are soon entered again. */
const worthAFile = 3

/** app.css hides it beside any other notice. Who has a file open sees in the header whether that is up to date. */
export function SaveReminder(): ReactElement | null {
  const t = useText()
  const { file, fileName, dirty, downloaded, storedAt, notStored, notice, save } = useBook()
  const [now] = useState(Date.now)
  // once away it stays so while the list is open: a card that comes back would move what a finger is about to tap
  const [isAway, setAway] = useState(false)
  const isInstall = useInstallCard()
  const gives = notice !== undefined || isInstall
  if (gives && !isAway) setAway(true)
  const isInFile = fileName !== undefined || !dirty || downloaded
  if (isAway || gives || isInFile || notStored || file.sessions.length < worthAFile) return null
  const { isDue, last, isDownload } = fileReminder(storedAt, now)
  if (!isDue) return null
  return (
    <Paper className="save-reminder" withBorder p="sm" mb="md" role="note" aria-label={t('save.toFile')}>
      <Text size="sm" mb="xs">
        {t('backup.only')}{' '}
        {last && t(isDownload ? 'backup.downloaded' : 'backup.last', { date: dayText(today(last), t.language) })}
      </Text>
      <Group gap="xs">
        <Button variant="default" onClick={() => void save()}>
          {t('file.save')}
        </Button>
        <Button
          variant="subtle"
          onClick={() => {
            focusTitle()
            remindLater()
            setAway(true)
          }}
        >
          {t('backup.later')}
        </Button>
      </Group>
    </Paper>
  )
}
