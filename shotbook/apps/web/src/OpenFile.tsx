/** Opening a file: the questions before it changes the sessions on this device, and files the system opens the app with. */
import { Button, Text } from '@mantine/core'
import { closeAllWindows, sessionLabel, useText } from '@rangefoundry/range-ui'
import { sameSession } from '@rangefoundry/session-file'
import { newId } from '@rangefoundry/session-model'
import { useLocation, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useEffectEvent, useState } from 'react'
import { type OpenAnswer, type SameSessions, useBook } from './book.tsx'
import { useSettings } from './settings.tsx'
import { Confirm, Question } from './ui.tsx'

declare module '@tanstack/react-router' {
  interface HistoryState {
    launch?: string
  }
}

/** The session of the opened file is on this device already: keep both, replace that one, or leave all as it is. */
function SameSession({ same, onAnswer }: { same: SameSessions; onAnswer: (answer?: OpenAnswer) => void }) {
  const t = useText()
  const { language } = useSettings().display
  const { opened, here } = same
  return (
    <Question
      opened
      onClose={() => onAnswer()}
      title={t('file.same.title')}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <>
          <Text>{t('file.same', { session: sessionLabel(opened, language), here: sessionLabel(here, language) })}</Text>
          <Text fw={700}>{t(sameSession(opened, here) ? 'file.same.equal' : 'file.same.differ')}</Text>
        </>
      }
    >
      <Button variant="default" onClick={() => onAnswer()}>
        {t('cancel')}
      </Button>
      <Button color="red" onClick={() => onAnswer('replace')}>
        {t('file.same.replace')}
      </Button>
      <Button onClick={() => onAnswer('both')}>{t('file.same.both')}</Button>
    </Question>
  )
}

/** Asks what an opened file needs an answer to before it changes the sessions on this device. */
export function OpenQuestion(): ReactElement {
  const t = useText()
  const { file, asking, answer, unreadable, dirty, downloaded, fileName, error, save, saving } = useBook()
  if (typeof asking === 'object') return <SameSession same={asking} onAnswer={answer} />
  const storedText = file.sessions.length > 0 ? 'stored.lostWithSessions' : 'stored.lost'
  const saved = !dirty && fileName && t('save.savedTo', { file: fileName })
  const started = downloaded && `${t('save.downloaded')}. ${t('save.downloaded.check')}`
  return (
    <Confirm
      opened={asking === 'replace'}
      title={t(unreadable === undefined ? 'file.replace.title' : 'stored.replace.title')}
      text={
        <>
          {t(unreadable === undefined ? 'file.replace' : storedText)}
          {/* the page behind the question says it too, but is hidden from screen readers */}
          <Text span display="block" mt="xs" fw={700} role="status">
            {/* nothing while the answered question fades out: the book holds the other file then */}
            {asking && (saving ? t('save.saving') : saved || started || error)}
          </Text>
        </>
      }
      between={
        file.sessions.length > 0 && (
          // not disabled while it saves: it would lose the focus
          <Button variant="default" onClick={() => void (saving || save())}>
            {t('file.saveFirst')}
          </Button>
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

/** A file the system opened the app with. */
interface Launch {
  id: string
  handle: FileSystemFileHandle
  /** `leaving`: on the way to the sessions screen, which an open photo with corrections may refuse. */
  step: 'waiting' | 'leaving' | 'opening'
}

/** The step after the one `launch` is at, once it can be taken. */
function nextStep(launch: Launch | undefined, arrived: boolean): Launch['step'] | undefined {
  if (launch?.step === 'waiting') return 'leaving'
  return launch?.step === 'leaving' && arrived ? 'opening' : undefined
}

/** Opens the Shotbook files the user opened in the system, such as with a double click, one after the other; Chromium on a desktop only. */
export function LaunchedFile(): null {
  const { open, asking, old } = useBook()
  const navigate = useNavigate()
  const [launches, setLaunches] = useState<readonly Launch[]>([])
  const [first] = launches
  const arrivedAt = useLocation({ select: (l) => l.state.launch })
  const arrived = first !== undefined && first.id === arrivedAt
  // the questions of the file before it come first
  const step = asking || old ? undefined : nextStep(first, arrived)
  if (step) setLaunches(([l, ...rest]) => (l ? [{ ...l, step }, ...rest] : rest))
  const leaving = first?.step === 'leaving' ? first.id : undefined
  useEffect(() => {
    if (leaving === undefined) return
    // what is typed in an open sheet is kept
    closeAllWindows()
    void navigate({ to: '/sessions', state: { launch: leaving } })
  }, [leaving, navigate])
  const opening = first?.step === 'opening' ? first.handle : undefined
  const openNow = useEffectEvent(
    (handle: FileSystemFileHandle) => void open(handle).then(() => setLaunches((l) => l.slice(1))),
  )
  useEffect(() => {
    if (opening) openNow(opening)
  }, [opening])
  const onLaunch = useEffectEvent((handle: FileSystemFileHandle) => {
    // one that did not get to the sessions screen was refused there, and does not open later
    const refused = first?.step === 'leaving' && !arrived
    setLaunches((l) => [...(refused ? l.slice(1) : l), { id: newId(), handle, step: 'waiting' }])
  })
  useEffect(() => {
    window.launchQueue?.setConsumer(({ files }) => {
      const handle = files?.[0]
      if (handle) onLaunch(handle)
    })
  }, [])
  return null
}
