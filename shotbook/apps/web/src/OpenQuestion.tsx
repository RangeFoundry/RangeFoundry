/** The questions before an opened file changes the sessions on this device. Loaded when a file needs an answer. */
import { Button, Text } from '@mantine/core'
import { sessionLabel, useText } from '@rangefoundry/range-ui'
import { sameSession } from '@rangefoundry/session-file'
import { isEmptyFile, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { type Book, type OpenAnswer, type SameSessions, useBook } from './book.tsx'
import { useLoadChangeText } from './load-text.ts'
import { KeptLost } from './SaveNotices.tsx'
import { useSettings } from './settings.tsx'
import { Confirm, Question } from './ui.tsx'

addEnglish(enAmmunition)

/** The lots of the groups of `here` and what those changed of their load, where the groups of `opened` do not have it. */
function loadsLost(here: Session, opened: Session): Pick<ShotGroup, 'lot' | 'loadChange'>[] {
  const theirs = new Map(opened.groups.map((g) => [g.id, g]))
  return here.groups.map(({ id, lot, loadChange }) => ({
    ...(lot !== undefined && theirs.get(id)?.lot !== lot && { lot }),
    ...(loadChange && JSON.stringify(theirs.get(id)?.loadChange) !== JSON.stringify(loadChange) && { loadChange }),
  }))
}

/** The session of the opened file is on this device already: keep both, replace that one, or leave all as it is. */
function SameSession(props: { same: SameSessions; opened: boolean; onAnswer: (answer?: OpenAnswer) => void }) {
  const t = useText()
  const { language } = useSettings().display
  const { onAnswer } = props
  const { opened, here } = props.same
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
  const changeText = useLoadChangeText()
  const lost = [
    ...new Set(
      loadsLost(here, opened).flatMap(({ lot, loadChange }) => [
        lot === undefined ? [] : `${t('ammunition.lot')} ${lot}`,
        loadChange ? changeText(loadChange) : [],
      ]),
    ),
  ]
    .flat()
    .join(', ')
  return (
    <Question
      opened={props.opened}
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
          {lost && <Text>{t('file.same.load', { what: lost })}</Text>}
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

/** The book while it asks, and as it was then while the answered question fades out: it holds the other file by then. */
function useAsked(book: Book): Book {
  const [asked, setAsked] = useState(book)
  if (book.asking && book !== asked) setAsked(book)
  return asked
}

/** What happens to the sessions and to all else the user entered; `isOwnOnly` where there is no session to be replaced. */
function Replaced({ book, isOwnOnly }: { book: Book; isOwnOnly: boolean }): ReactElement {
  const t = useText()
  const { file, loadProblems, unreadable } = book
  const n = file.sessions.length
  const storedText = n > 0 ? 'stored.lostWithSessions' : 'stored.lost'
  // how many are stored is not known when they could not be read
  const text = loadProblems || n === 0 ? t('file.replace') : t('file.replace.all', { n })
  return (
    <>
      {!isOwnOnly && (unreadable === undefined ? text : t(storedText))}
      {unreadable !== undefined && <KeptLost />}
      {hasOwn(book) && (
        <Text span display="block" mt={isOwnOnly ? 0 : 'xs'}>
          {t('file.replace.own')}
        </Text>
      )}
    </>
  )
}

/** Whether faces, weapons, ammunition or disciplines of the user may be in no file. */
const hasOwn = ({ file, dirty }: Book) => dirty && !isEmptyFile({ ...file, sessions: [] })

/** Asks what an opened file needs an answer to before it changes the sessions on this device. */
export function OpenQuestion(): ReactElement {
  const t = useText()
  const book = useBook()
  const asked = useAsked(book)
  const { file, asking, loadProblems, unreadable, dirty, downloaded, fileName, error } = asked
  const { answer, save, saving } = book
  const opened = book.asking !== undefined
  if (typeof asking === 'object') return <SameSession same={asking} opened={opened} onAnswer={answer} />
  const n = file.sessions.length
  const isOwnOnly = n === 0 && !loadProblems && hasOwn(asked)
  const titleOfAll = unreadable === undefined ? 'file.replace.title' : 'stored.replace.title'
  const title = isOwnOnly ? 'file.replace.own.title' : titleOfAll
  const saved = !dirty && fileName && t('save.savedTo', { file: fileName })
  const started = downloaded && `${t('save.downloaded')}. ${t('save.downloaded.check')}`
  return (
    <Confirm
      opened={opened}
      title={t(title)}
      text={
        <>
          <Replaced book={asked} isOwnOnly={isOwnOnly} />
          {/* the page behind the question says it too, but is hidden from screen readers */}
          <Text span display="block" mt="xs" fw={700} role="status">
            {saving ? t('save.saving') : saved || started || error}
          </Text>
        </>
      }
      first={
        (n > 0 || isOwnOnly) && (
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
