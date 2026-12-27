/** What is shown in place of a screen, or of the whole app, that broke. In the first file of the app: a late one may be what is missing. */
import { Button, Group, Stack, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { storedText } from '@rangefoundry/session-file'
import { inOldestVersion, isEmptyFile, type ShotbookFile } from '@rangefoundry/session-model'
import { CatchBoundary, type ErrorComponentProps } from '@tanstack/react-router'
import { type CSSProperties, type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { onSessionsStored } from './autosave.ts'
import { useBook } from './book.tsx'
import { download, nameFor } from './file-io.ts'
import { owner } from './owner.ts'
import { PageHead } from './ui.tsx'

/** Browsers may keep a failed import until the page is loaded again. They still ask first where a save is under way. */
const reload = () => location.reload()

/** Always a download, without the part that writes files: that may be the one missing. */
const saveText = (text: string) => download(text, nameFor())

/** The stored copy; `unknown` until it is read, and when the browser does not give it. */
type Stored = { text: string } | 'none' | 'unknown'

/** Whether `text` is a file without sessions and anything of the user's own; one that cannot be read may have some. */
function isEmpty(text: string): boolean {
  try {
    return isEmptyFile(JSON.parse(text))
  } catch {
    return false
  }
}

/** Reads the stored copy by itself, and again after each save: the part of the app that reads it may be missing or late. */
function useStoredCopy(): Stored {
  const [stored, setStored] = useState<Stored>('unknown')
  useEffect(() => {
    const read = () =>
      void storedText().then(
        (text) => setStored(text === undefined || isEmpty(text) ? 'none' : { text }),
        (e: unknown) => console.error(e),
      )
    read()
    return onSessionsStored(read)
  }, [])
  return stored
}

/** The sessions as the text of a file: those of `file`, else the stored copy. */
function textOf(file: ShotbookFile | undefined, stored: Stored): string | undefined {
  if (file && !isEmptyFile(file)) return JSON.stringify(inOldestVersion(file))
  return typeof stored === 'object' ? stored.text : undefined
}

function BrokenScreen({ error }: ErrorComponentProps): ReactElement {
  const t = useText()
  const { file, holdsWork, notStored, partMissing, savingSince } = useBook()
  const stored = useStoredCopy()
  const text = textOf(file, stored)
  const kept = holdsWork || typeof stored === 'object'
  return (
    <>
      <PageHead title={t('broken.title')} />
      <Stack gap="md" align="flex-start">
        {notStored && !partMissing && <Text fw={700}>{t('save.notStored.title')}</Text>}
        {notStored && <Text>{notStored}</Text>}
        {!notStored && kept && savingSince === undefined && <Text>{t('broken.kept')}</Text>}
        {!notStored && !text && stored === 'none' && <Text>{t('sessions.none')}</Text>}
        <Group gap="xs">
          <Button onClick={reload}>{t('entry.reloadApp')}</Button>
          {text && (
            <Button variant="default" onClick={() => saveText(text)}>
              {t('save.toFile')}
            </Button>
          )}
        </Group>
        <Text size="sm" c="dimmed">
          {String(error)}
        </Text>
      </Stack>
    </>
  )
}

const page: CSSProperties = { maxWidth: '40rem', padding: '1rem', fontFamily: 'system-ui, sans-serif' }
const button: CSSProperties = { minHeight: 44, padding: '0 1rem', marginInlineEnd: 8, font: 'inherit' }

const link: CSSProperties = { display: 'inline-block', padding: '12px 1rem 12px 0', color: 'inherit' }

interface LastResortProps {
  file?: ShotbookFile
  /** The last changes are not in the stored copy. */
  notStored?: boolean
}

/** In plain English and plain HTML: the texts, the settings or the look of the app may be what broke. */
export function LastResort({ file, notStored = false }: LastResortProps): ReactElement {
  const stored = useStoredCopy()
  const text = textOf(file, stored)
  return (
    <div role="alert" lang="en" style={page}>
      <h1>Shotbook does not work right now</h1>
      {text && notStored && <p>Your last changes are not saved on this device. Save them to a file first.</p>}
      {text && !notStored && <p>Your sessions are still on this device.</p>}
      {stored === 'none' && !text && <p>No sessions are stored on this device.</p>}
      {stored === 'unknown' && !text && <p>It is not known whether your sessions are still on this device.</p>}
      <button type="button" style={button} onClick={reload}>
        Reload the app
      </button>
      {text && (
        <button type="button" style={button} onClick={() => saveText(text)}>
          Save to a file
        </button>
      )}
      {/* a new tab: this one may hold the only copy of the last changes */}
      {owner && (
        <p>
          <a href="#/imprint" target="_blank" style={link}>
            Imprint / Impressum
          </a>
          <a href="#/privacy" target="_blank" style={link}>
            Privacy / Datenschutz
          </a>
        </p>
      )}
    </div>
  )
}

function LastResortWithBook(): ReactElement {
  const { file, notStored, savingSince } = useBook()
  const changed = file.sessions.length > 0 && (notStored !== undefined || savingSince !== undefined)
  return <LastResort file={file} notStored={changed} />
}

/** For the router: in place of the screen that broke, or of the frame around it; `children` stand below. */
export const ErrorPage = ({ children, ...props }: ErrorComponentProps & { children?: ReactNode }): ReactElement => (
  <CatchBoundary getResetKey={() => props.error} errorComponent={LastResortWithBook}>
    <BrokenScreen {...props} />
    {children}
  </CatchBoundary>
)
