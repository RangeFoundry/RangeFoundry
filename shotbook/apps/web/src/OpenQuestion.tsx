/** The questions before an opened file changes the sessions on this device. Loaded when a file needs an answer. */
import { Button, Text } from '@mantine/core'
import { sessionLabel, useText } from '@rangefoundry/range-ui'
import { sameSession } from '@rangefoundry/session-file'
import type { Session } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { type OpenAnswer, type SameSessions, useBook } from './book.tsx'
import { useSettings } from './settings.tsx'
import { Confirm, Question } from './ui.tsx'

/** The session of the opened file is on this device already: keep both, replace that one, or leave all as it is. */
function SameSession({ same, onAnswer }: { same: SameSessions; onAnswer: (answer?: OpenAnswer) => void }) {
  const t = useText()
  const { language } = useSettings().display
  const { opened, here } = same
  const label = sessionLabel(here, language)
  const isNamedSame = sessionLabel(opened, language) === label
  const countsOf = ({ groups }: Session) =>
    [
      t('count.groups', { n: groups.length }),
      t('count.shots', { n: groups.reduce((n, g) => n + g.shots.length, 0) }),
    ].join(', ')
  /** What tells one from the other: the name too, where that differs. */
  const inWords = (s: Session) => (isNamedSame ? countsOf(s) : `${sessionLabel(s, language)}: ${countsOf(s)}`)
  const isSame = sameSession(opened, here)
  return (
    <Question
      opened
      onClose={() => onAnswer()}
      title={t('file.same.title')}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <>
          {isNamedSame && (
            <Text fw={700} style={{ overflowWrap: 'anywhere' }}>
              {label}
            </Text>
          )}
          {isSame && <Text>{t('file.same.equal')}</Text>}
          {!isSame && inWords(opened) === inWords(here) && <Text>{t('file.same.differ')}</Text>}
          {inWords(opened) !== inWords(here) && (
            <>
              <Text>{t('file.same.inFile', { what: inWords(opened) })}</Text>
              <Text>{t('file.same.here', { what: inWords(here) })}</Text>
            </>
          )}
        </>
      }
    >
      <Button variant="default" onClick={() => onAnswer()}>
        {t('cancel')}
      </Button>
      <Button variant="outline" color="red" onClick={() => onAnswer('replace')}>
        {t('file.same.replace')}
      </Button>
      <Button onClick={() => onAnswer('both')}>{t('file.same.both')}</Button>
    </Question>
  )
}

/** Asks what an opened file needs an answer to before it changes the sessions on this device. */
export function OpenQuestion(): ReactElement {
  const t = useText()
  const { file, asking, answer, loadProblems, unreadable, dirty, downloaded, fileName, error, save, saving } = useBook()
  if (typeof asking === 'object') return <SameSession same={asking} onAnswer={answer} />
  const n = file.sessions.length
  const storedText = n > 0 ? 'stored.lostWithSessions' : 'stored.lost'
  // how many are stored is not known when they could not be read
  const text = loadProblems || n === 0 ? t('file.replace') : t('file.replace.all', { n })
  const saved = !dirty && fileName && t('save.savedTo', { file: fileName })
  const started = downloaded && `${t('save.downloaded')}. ${t('save.downloaded.check')}`
  return (
    <Confirm
      opened={asking === 'replace'}
      title={t(unreadable === undefined ? 'file.replace.title' : 'stored.replace.title')}
      text={
        <>
          {unreadable === undefined ? text : t(storedText)}
          {/* the page behind the question says it too, but is hidden from screen readers */}
          <Text span display="block" mt="xs" fw={700} role="status">
            {/* nothing while the answered question fades out: the book holds the other file then */}
            {asking && (saving ? t('save.saving') : saved || started || error)}
          </Text>
        </>
      }
      first={
        n > 0 && (
          // not disabled while it saves: it would lose the focus
          <Button onClick={() => void (saving || save())}>{t('file.saveFirst')}</Button>
        )
      }
      action={t('file.replace.action')}
      // the save may fail, and then these sessions are in no file
      disabled={saving}
      onConfirm={() => answer('replace')}
      onClose={() => answer()}
    />
  )
}
