/** Open and save the Shotbook file: the File System Access API where the browser has it, else a file picker and a download (Safari on iOS). */
import { loadFileReader, type ReadFile } from '@rangefoundry/session-file'
import { type ShotbookFile, today } from '@rangefoundry/session-model'

/** Where a file is, and the handle to save to it again where the browser gives one. */
export interface SavedAs {
  name: string
  handle?: FileSystemFileHandle | undefined
}

/** A file the user picked. */
export interface Opened extends ReadFile, SavedAs {
  /** When it was last written, ms. */
  writtenAt: number
}

interface PickerOptions {
  suggestedName?: string
  types?: { description: string; accept: Record<string, string[]> }[]
}

// the File System Access pickers: Chromium browsers only, not yet in the DOM types of TypeScript
declare global {
  interface Window {
    showOpenFilePicker?: (options?: PickerOptions) => Promise<FileSystemFileHandle[]>
    showSaveFilePicker?: (options?: PickerOptions) => Promise<FileSystemFileHandle>
    /** Gives the files the system opened the installed app with (file_handlers in manifest.webmanifest). */
    launchQueue?: { setConsumer: (consumer: (launch: { files?: readonly FileSystemFileHandle[] }) => void) => void }
  }
}

/** Whether both are the same file on the disk. */
export const sameFile = async (a: SavedAs | undefined, b: SavedAs): Promise<boolean> =>
  a?.handle !== undefined && b.handle !== undefined && (await a.handle.isSameEntry(b.handle))

const typesOf = (description: string) => [{ description, accept: { 'application/json': ['.json'] } }]

/** The name to save under: that of the opened file, else today's; a name with an older date gets today's too. */
export const nameFor = (opened?: SavedAs): string =>
  opened && !/^shotbook-\d{4}-\d\d-\d\d\.shotbook\.json$/.test(opened.name)
    ? opened.name
    : `shotbook-${today()}.shotbook.json`

/** The user closed a dialog of the system. */
export const cancelled = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError'

/** The file picked with an input element, of the types `accept` or any; undefined when the user cancels. */
export function pickWithInput(accept = ''): Promise<File | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.style.display = 'none'
    input.addEventListener('change', () => resolve(input.files?.[0]))
    input.addEventListener('cancel', () => resolve(undefined))
    document.body.append(input)
    input.click()
    input.remove()
  })
}

/** Reads the file of `handle`; throws a `ShotbookFileError` for a bad file. */
export async function readHandle(handle: FileSystemFileHandle): Promise<Opened> {
  const { openShotbookFile } = await loadFileReader()
  const blob = await handle.getFile()
  return { ...(await openShotbookFile(blob)), name: blob.name, writtenAt: blob.lastModified, handle }
}

/** Asks for a file and reads it; undefined when the user cancels; throws a `ShotbookFileError` for a bad file. `kind` names the files in the dialog of the system. */
export async function openFile(kind: string): Promise<Opened | undefined> {
  if (window.showOpenFilePicker) {
    try {
      const [handle] = await window.showOpenFilePicker({ types: typesOf(kind) })
      return handle && (await readHandle(handle))
    } catch (error) {
      if (cancelled(error)) return undefined
      throw error
    }
  }
  const picked = await pickWithInput('.json,application/json')
  if (!picked) return undefined
  const { openShotbookFile } = await loadFileReader()
  return { ...(await openShotbookFile(picked)), name: picked.name, writtenAt: picked.lastModified }
}

/** Starts a download of `data` as the file `name`. */
export function download(data: string | ArrayBuffer | Blob, name: string, type = 'application/json'): void {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([data], { type }))
  link.download = name
  link.click()
  // the download has started from the URL; a later revoke frees the blob
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** Writes `file` to `handle`, or to a file the user names, or starts a download, of which nobody tells whether it arrives; the name it was saved as, with a handle where it was written, undefined when cancelled. `kind` names the files in the dialog of the system. */
export async function saveFile(
  file: ShotbookFile,
  opened: SavedAs | undefined,
  kind: string,
): Promise<SavedAs | undefined> {
  const { serialiseShotbook } = await loadFileReader()
  const text = serialiseShotbook(file)
  if (window.showSaveFilePicker) {
    try {
      const handle =
        opened?.handle ?? (await window.showSaveFilePicker({ suggestedName: nameFor(opened), types: typesOf(kind) }))
      const writable = await handle.createWritable()
      await writable.write(text)
      await writable.close()
      return { name: handle.name, handle }
    } catch (error) {
      if (cancelled(error)) return undefined
      throw error
    }
  }
  const name = nameFor(opened)
  download(text, name)
  return { name }
}
