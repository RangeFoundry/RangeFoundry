/** What the user has to know about where the work is kept, on every screen. */
import { Alert, Box, Button, Group, List, Popover, Stack, Text, VisuallyHidden } from '@mantine/core'
import { dateTimeText, dayText } from '@rangefoundry/locale-format'
import { useText } from '@rangefoundry/range-ui'
import type { KeptCopy } from '@rangefoundry/session-file'
import { isEmptyFile, today } from '@rangefoundry/session-model'
import type { TextKey } from '@rangefoundry/shotbook-texts'
import { lazy, type ReactElement, Suspense, useEffect, useState } from 'react'
import { useBook } from './book.tsx'
import { download } from './file-io.ts'
import { focusTitle } from './focus-title.ts'
import { forgetFile } from './last-file.ts'
import { sayNotDeleted, useNotDeleted } from './photo-failure.ts'
import { type SaveStatusKind, saveStatusOf, savingAfter } from './save-status.ts'
import { Confirm, Icon, Question, useAskedReload, wrapping } from './ui.tsx'

const icons = {
  stored: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.5l3 3l5-6',
  savedTo: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M8 12.5l3 3l5-6',
  downloaded: 'M12 4v11M7 10.5l5 5l5-5M5 20h14',
  changedSince: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v6M12 16.5v.01',
  saving: 'M6 12v.01M12 12v.01M18 12v.01',
  notSaved: 'M12 4L2.5 20h19ZM12 10v5M12 17.5v.01',
}

/** Nothing holds the last changes: a way to save a file. */
function NotSaved(): ReactElement {
  const t = useText()
  const { file, save } = useBook()
  return (
    <Group className="save-warning" gap="xs" wrap="nowrap">
      <Group gap={4} wrap="nowrap" c="red">
        <Icon d={icons.notSaved} size={18} />
        <Text size="sm" fw={700}>
          {t('save.notSaved')}
        </Text>
      </Group>
      {!isEmptyFile(file) && (
        <Button
          size="sm"
          px="xs"
          variant="default"
          // two lines where a language needs them on a phone
          styles={{ label: { whiteSpace: 'normal', lineHeight: 1.2 } }}
          onClick={() => void save()}
        >
          {t('save.toFile')}
        </Button>
      )}
    </Group>
  )
}

/** The status of the work, and its words: in short where there is no room. */
function useSaveStatus(): { status: SaveStatusKind; text: string; short?: string } {
  const t = useText()
  const { ready, dirty, downloaded, fileName, notStored, loadProblems, savingSince, holdsWork } = useBook()
  const [now, setNow] = useState(0)
  useEffect(() => {
    const timer = savingSince !== undefined && setTimeout(() => setNow(savingSince + savingAfter), savingAfter)
    return () => clearTimeout(timer || undefined)
  }, [savingSince])
  const status = saveStatusOf(
    {
      loaded: ready,
      on: loadProblems === undefined,
      savingSince,
      failed: notStored !== undefined,
      holdsWork,
      fileName,
      dirty,
      downloaded,
    },
    now,
  )
  if (status === 'none') return { status, text: '' }
  if (status === 'stored') return { status, text: t('save.onDevice'), short: t('save.saved') }
  if (status === 'savedTo' || status === 'changedSince')
    return { status, text: t(`save.${status}`, { file: fileName ?? '' }) }
  return { status, text: t(`save.${status}`) }
}

/** Tells a screen reader that nothing holds the last changes, and once that is over; not each save. */
function SaveAnnouncer(): ReactElement {
  const { status, text } = useSaveStatus()
  const failed = status === 'notSaved'
  const [told, setTold] = useState({ failed: false, text: '' })
  if (told.failed !== failed) setTold({ failed, text })
  return (
    <VisuallyHidden role="status" data-save-announcer>
      {told.text}
    </VisuallyHidden>
  )
}

/** Until when nothing is kept on this device: without the text of the copy the storage itself failed, and the sessions may be there after a reload. */
const untilKept = (unreadable: string | undefined) =>
  unreadable === undefined ? 'stored.reload' : 'stored.openOrFresh'

/** Under the save status: where the sessions are, since when, and a file as a backup. */
function SaveDetails({ text }: { text: string }): ReactElement {
  const t = useText()
  const { file, fileName, dirty, downloaded, loadProblems, unreadable, notStored, storedAt, save } = useBook()
  const hasSessions = file.sessions.length > 0
  return (
    <Stack gap="xs">
      <Text size="sm" fw={700} style={{ overflowWrap: 'anywhere' }}>
        {text}
      </Text>
      <Text size="sm">{notStored ?? t('save.where')}</Text>
      {loadProblems && <Text size="sm">{t(untilKept(unreadable))}</Text>}
      {storedAt && !notStored && (
        <Text size="sm">{t('save.lastStored', { time: dateTimeText(storedAt, t.language) })}</Text>
      )}
      {hasSessions && !fileName && !downloaded && <Text size="sm">{t('save.noBackup')}</Text>}
      {downloaded && dirty && <Text size="sm">{t('save.downloaded.check')}</Text>}
      {!isEmptyFile(file) && (
        <Button variant="default" onClick={() => void save()}>
          {t('save.toFile')}
        </Button>
      )}
    </Stack>
  )
}

/** Where the work is kept: on this device, and whether it is in a file; a tap says more. */
export function SaveStatus(): ReactElement {
  const { status, text, short } = useSaveStatus()
  if (status === 'notSaved') return <NotSaved />
  return (
    <Box miw={0}>
      {status !== 'none' && (
        <Popover width={300} position="bottom-end" shadow="md" trapFocus returnFocus>
          <Popover.Target>
            <Button
              size="sm"
              maw="100%"
              px="calc(6px)"
              variant="subtle"
              color="gray"
              fw={400}
              styles={{ section: { marginInlineEnd: 6 } }}
              leftSection={<Icon d={icons[status]} size={18} />}
            >
              <Text span inherit truncate lh={1.5}>
                <span className={short && 'wide-only'}>{text}</span>
                {short && <span className="narrow-only">{short}</span>}
              </Text>
            </Button>
          </Popover.Target>
          <Popover.Dropdown maw="calc(100vw - 1rem)">
            <SaveDetails text={text} />
          </Popover.Dropdown>
        </Popover>
      )}
    </Box>
  )
}

/** Loaded when the question opens; it says nothing when it does not load. */
const PhotosStay = lazy(() =>
  import('./PhotosStay.tsx').then(
    (m) => ({ default: m.PhotosStay }),
    (e: unknown) => {
      console.error(e)
      return { default: () => <></> }
    },
  ),
)

/** The technical words behind a plain message, in small. */
const Details = ({ text }: { text: string | undefined }): ReactElement | null =>
  text === undefined ? null : (
    <Text size="xs" c="dimmed" my={4} style={{ overflowWrap: 'anywhere' }}>
      {text}
    </Text>
  )

/** The copy from before the last update, once it is read; undefined where there is none. */
function useKept(): KeptCopy | undefined {
  const { kept } = useBook()
  const [copy, setCopy] = useState<KeptCopy>()
  useEffect(() => {
    kept().then(setCopy, (e: unknown) => console.error(e))
  }, [kept])
  return copy
}

/** Downloads the copy from before the last update; nothing where there is none. */
export function KeptDownload(): ReactElement | null {
  const t = useText()
  const copy = useKept()
  if (!copy) return null
  const day = today(copy.at)
  return (
    <Button {...wrapping} variant="default" onClick={() => download(copy.text, `before-update-${day}.shotbook.json`)}>
      {t('store.before', { date: dayText(day, t.language) })}
    </Button>
  )
}

/** In a question that deletes an unreadable copy: the one from before the last update goes with it. */
export function KeptLost(): ReactElement | null {
  const t = useText()
  return useKept() ? <> {t('store.before.lost')}</> : null
}

/** The stored copy could not be read: say why, and offer what gets the user on; nothing is overwritten until they confirm. */
function LoadProblems({ problems, onReload }: { problems: readonly string[]; onReload: () => void }): ReactElement {
  const t = useText()
  const { file, unreadable, isStoredNewer, loadDetails, open, startFresh, saving } = useBook()
  const [confirm, setConfirm] = useState(false)
  return (
    <Alert color="red" variant="outline" title={t('stored.title')} mb="md" role="alert">
      <List size="sm">
        {problems.slice(0, 5).map((p) => (
          <List.Item key={p}>{p}</List.Item>
        ))}
      </List>
      <Details text={loadDetails} />
      <Text size="sm" my="sm">
        {t(untilKept(unreadable))}
      </Text>
      <Group gap="xs" className="notice-ways">
        {unreadable === undefined ? (
          <Button variant="default" onClick={onReload}>
            {t('reload')}
          </Button>
        ) : (
          <>
            {isStoredNewer && <Button onClick={onReload}>{t('reload')}</Button>}
            <Button {...wrapping} variant="default" onClick={() => download(unreadable, 'unreadable-sessions.json')}>
              {t('stored.download')}
            </Button>
            <KeptDownload />
            <Button {...wrapping} variant="default" onClick={() => void open()}>
              {t('stored.openOther')}
            </Button>
            <Button {...wrapping} variant="outline" color="red" onClick={() => setConfirm(true)}>
              {t('stored.startFresh')}
            </Button>
          </>
        )}
      </Group>
      <Confirm
        opened={confirm}
        title={t('stored.delete.title')}
        text={
          <>
            {t(file.sessions.length > 0 ? 'stored.lostWithSessions' : 'stored.lost')}
            <KeptLost />
            <Suspense>
              <PhotosStay onLeave={() => setConfirm(false)} />
            </Suspense>
          </>
        }
        action={t('stored.startFresh')}
        disabled={saving}
        onConfirm={() => {
          forgetFile()
          startFresh()
        }}
        onClose={() => setConfirm(false)}
      />
    </Alert>
  )
}

/** Says what this app does not keep of an old file; it stays until the user goes on, and nothing is written before. */
function OldFileNotice(): ReactElement {
  const t = useText()
  const { old, acceptLosses } = useBook()
  return (
    <Question
      opened={old !== undefined}
      onClose={() => {}}
      withCloseButton={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
      transitionProps={{ duration: 0 }}
      title={t('old.title')}
      text={old?.losses.map((loss) => <Text key={loss}>{t(`old.${loss}`)}</Text>)}
    >
      <Button variant="default" onClick={() => old && download(old.data, `old-${old.name}`)}>
        {t('old.download')}
      </Button>
      <Button onClick={acceptLosses}>{t('continue')}</Button>
    </Question>
  )
}

/** Why the work is not kept on this device, or why a file was not opened or saved. */
export function SaveNotices(): ReactElement {
  const t = useText()
  const { loadProblems, notStored, partMissing, changedElsewhere, error, errorDetails, isFileNewer, dismissError } =
    useBook()
  const { ask, ifNeeded, question } = useAskedReload()
  const photoNotDeleted = useNotDeleted()
  let title: TextKey = 'save.notStored.title'
  if (partMissing) title = 'reader.title'
  else if (changedElsewhere) title = 'save.changedElsewhere.title'
  return (
    <>
      <SaveAnnouncer />
      <OldFileNotice />
      {loadProblems && !partMissing && <LoadProblems problems={loadProblems} onReload={ifNeeded} />}
      {notStored && (partMissing || !loadProblems) && (
        <Alert color="red" variant="outline" title={t(title)} mb="md" role="alert">
          <Text size="sm">{notStored}</Text>
          {(changedElsewhere || partMissing) && (
            <Button mt="sm" variant="default" onClick={changedElsewhere ? ask : ifNeeded}>
              {t('reload')}
            </Button>
          )}
        </Alert>
      )}
      {error && (
        <Alert
          color="red"
          variant="outline"
          mb="md"
          role="alert"
          withCloseButton
          closeButtonLabel={t('close')}
          onClose={() => {
            // the button goes with the notice
            focusTitle()
            dismissError()
          }}
        >
          {error}
          <Details text={errorDetails} />
          {isFileNewer && (
            <Button mt="sm" display="block" onClick={ifNeeded}>
              {t('reload')}
            </Button>
          )}
        </Alert>
      )}
      {photoNotDeleted && (
        <Alert
          color="red"
          variant="outline"
          mb="md"
          role="alert"
          withCloseButton
          closeButtonLabel={t('close')}
          onClose={() => sayNotDeleted(false)}
        >
          {t('photo.notDeleted')}
        </Alert>
      )}
      {question}
    </>
  )
}
