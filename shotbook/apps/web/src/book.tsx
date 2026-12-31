/** The working file: kept in the browser between visits (autosave), opened from and saved to a file. */

import { useText } from '@rangefoundry/range-ui'
import {
  type AutosaveStore,
  FileReaderError,
  fileReader,
  indexedDbAutosave,
  loadFileReader,
  type OldFile,
  ShotbookFileError,
  sessionFileName,
  sessionToAdd,
  withAdded,
} from '@rangefoundry/session-file'
import {
  emptyShotbookFile,
  findSession,
  isEmptyFile,
  newId,
  type OwnDiscipline,
  type Session,
  type ShotbookFile,
  withSession,
  withSetupOf,
} from '@rangefoundry/session-model'
import { message, type Translate } from '@rangefoundry/shotbook-texts'
import {
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import { detailsOf, isBlocked, leaveUnasked, useAutosave } from './autosave.ts'
import { type Opened, openFile, readHandle, type SavedAs, sameFile, saveFile } from './file-io.ts'
import { focusTitle } from './focus-title.ts'
import { forgetFile, noteFile, useNoteSame } from './last-file.ts'

/** What was done, to announce with an Undo of its own. */
export interface Done {
  text: string
  /** The text of the button. */
  action: string
  /** Puts the focus where the change was: the button goes with the notice. */
  focus: () => void
  /** Takes back the part of the change that is in no session, as the photos of groups; a second call brings it again. */
  flip?: (() => void) | undefined
  /** The notice stays until the next change or until it is closed: what was done is hard to take back by hand. */
  stays?: boolean
}

/** How long a notice with an Undo stays, ms. */
const noticeTime = 8000

/** The answer to {@link Book.asking}: `replace` gives up what is here, `both` keeps the session here and adds the other. */
export type OpenAnswer = 'replace' | 'both'

/** The session of an opened file, and the one with its id on this device. */
export interface SameSessions {
  opened: Session
  here: Session
}

export interface Book {
  file: ShotbookFile
  /** The file at the time of the call, also for what goes on after its screen is gone. */
  fileNow: () => ShotbookFile
  /** Another number for each list of sessions that took the place of the one before, such as an opened file. */
  list: number
  /** The autosaved copy has been read (or there was none). */
  ready: boolean
  /** Why the autosaved copy could not be read; autosave is off until the user opens a file or starts fresh. */
  loadProblems?: readonly string[] | undefined
  /** The same for who looks into it: the fields of the format, or what the browser said. */
  loadDetails?: string | undefined
  /** The text of that copy, when there is one that is no readable file. */
  unreadable?: string | undefined
  /** That copy is of a newer version than this app reads. */
  isStoredNewer?: boolean | undefined
  /** The stored copy from before the last update, while there is one. */
  kept: AutosaveStore['kept']
  /** The opened file or stored copy, when this app does not keep all of it: nothing is written until the user goes on. */
  old?: (OldFile & { name: string }) | undefined
  /** The user goes on without what `old` loses. */
  acceptLosses: () => void
  /** Why the changes are not kept on this device, in plain words; undefined again once one is. */
  notStored?: string | undefined
  /** Because a part of the app did not load: it is tried again at the next change, or when a file is opened. */
  partMissing: boolean
  /** Another tab changed the stored copy: this tab keeps nothing until it is loaded again. */
  changedElsewhere: boolean
  /** When the save under way began, ms; `notStored` says so once it takes too long. */
  savingSince: number | undefined
  /** The copy in this browser has sessions; while a save is under way it may be older than `file`. */
  holdsWork: boolean
  /** When this browser last stored the sessions, as far as known. */
  storedAt: Date | undefined
  /** Why the last open or save of a file failed. */
  error?: string | undefined
  /** The same for who looks into it, as in `loadDetails`. */
  errorDetails?: string | undefined
  /** Because the file is of a newer version than this app reads. */
  isFileNewer: boolean
  dismissError: () => void
  /** Says that a file was not opened because the part of the app that asks first did not load. */
  sayNotAsked: () => void
  /** Holds sessions or changes not known to be in a file. */
  dirty: boolean
  /** The sessions as they are now went into a download, which the browser does not say more of: the file may not exist. */
  downloaded: boolean
  /** The file of all sessions, last opened or saved to; none after opening one session, which stays a file of its own. */
  fileName?: string | undefined
  /** Changes the file; `done` offers to undo that until the next change, for a few seconds or until it is closed. */
  update: (edit: (file: ShotbookFile) => ShotbookFile, done?: Done) => void
  /** Offers to take back what changed in the setup of a session since it `was` so, and nothing else in the file as it is now; `doneOf` gets the file without and with these changes, and may offer nothing. */
  offerUndo: (was: Session, doneOf: (before: ShotbookFile, now: ShotbookFile) => Done | undefined) => void
  /** Takes back the last change; its notice is there while that can be undone. */
  undo: () => void
  notice: Done | undefined
  /** Closes the notice, on every page: the last change can be taken back no longer. */
  closeNotice: () => void
  /**
   * Opens `handle`, or a file the user picks. A file of one session is added to the sessions here; any other file
   * replaces them. Sets `asking` instead when that needs an answer.
   */
  open: (handle?: FileSystemFileHandle) => Promise<void>
  /** What the read file waits for: a yes to replace work that may be in no file, or what to do with its session that is here already. */
  asking: 'replace' | SameSessions | undefined
  /** Answers `asking`; without an answer the read file is dropped. */
  answer: (answer?: OpenAnswer) => void
  save: () => Promise<void>
  /** A file is being written, or its name asked for. */
  saving: boolean
  /** Saves `session` alone to a file of its own, `withLoads` with all that is known of its ammunition; the file of all sessions stays the one it was. */
  saveSession: (session: Session, withLoads?: boolean) => Promise<void>
  startFresh: () => void
  /** Loads the app again; what is not stored is lost: ask first. */
  reload: () => void
}

const BookContext = createContext<Book | undefined>(undefined)

export function useBook(): Book {
  const book = use(BookContext)
  if (!book) throw new Error('useBook needs a BookProvider')
  return book
}

function problemsOf(error: unknown, t: Translate): string[] {
  if (error instanceof FileReaderError) return [t('reader.missing')]
  return error instanceof ShotbookFileError ? error.problems.map(t.message) : [t('file.failed')]
}

/** The file is of a newer version than this app reads. */
const isNewer = (error: unknown) =>
  error instanceof ShotbookFileError && error.problems.some((p) => p.key === 'file.newer')

/** The working file, and the one before the last change while that can be undone. */
interface Working {
  file: ShotbookFile
  last?: { before: ShotbookFile; done: Done } | undefined
  /** The number of the change that made it. */
  shown: number
}

/** The working file, with its last change to take back for a few seconds, which do not run while `held`. */
function useWorking(held: boolean) {
  const t = useText()
  const [{ file, last, shown }, setWorking] = useState<Working>(() => ({ file: emptyShotbookFile(), shown: 0 }))
  const closeNotice = useCallback(() => setWorking(({ last: _, ...w }) => w), [])
  useEffect(() => {
    const timer = last && !last.done.stays && !held && setTimeout(closeNotice, noticeTime)
    return () => clearTimeout(timer || undefined)
  }, [last, held, closeNotice])
  const made = useRef(0)
  const change = useCallback((next: (w: Working) => Omit<Working, 'shown'>) => {
    made.current += 1
    const { current } = made
    setWorking((w) => ({ ...next(w), shown: current }))
  }, [])
  const setFile = useCallback((next: ShotbookFile) => change(() => ({ file: next })), [change])
  // sessions and all of the user's own made while the stored ones could not be read stay, after them
  const addStored = useCallback(
    (stored: ShotbookFile) =>
      change((w) => {
        const own = withOwnOf(stored, w.file)
        return { file: own.sessions.reduce((f, s) => withAdded(f, s, newId(), t('session.copy')), own.file) }
      }),
    [change, t],
  )
  const update = useCallback<Book['update']>(
    (edit, done) =>
      change((w) => {
        const next = edit(w.file)
        // nothing changed: the way back of the change before stays
        return next === w.file ? w : { file: next, last: done && { before: w.file, done } }
      }),
    [change],
  )
  const offerUndo = useCallback<Book['offerUndo']>(
    (was, doneOf) =>
      change((w) => {
        const before = withSession(w.file, was.id, (s) => withSetupOf(s, was))
        const done = doneOf(before, w.file)
        return done ? { file: w.file, last: { before, done } } : w
      }),
    [change],
  )
  const undo = useCallback(() => {
    last?.done.flip?.()
    change((w) => ({ file: w.last?.before ?? w.file }))
  }, [last, change])
  const latest = useRef(file)
  useEffect(() => {
    latest.current = file
  }, [file])
  const fileNow = useCallback(() => latest.current, [])
  return {
    file,
    fileNow,
    notice: last?.done,
    closeNotice,
    setFile,
    addStored,
    update,
    offerUndo,
    undo,
    changes: { made, shown },
  }
}

/** What joins a file that was read with the one here; it is in the part that has read it. */
function joining(): Pick<
  Awaited<ReturnType<typeof loadFileReader>>,
  'differingAmmunition' | 'sessionsIn' | 'withOwn' | 'withFreeFaceIds' | 'withFreeIds'
> {
  const part = fileReader()
  if (!part) throw new Error('No file has been read.')
  return part
}

/** Whether `file` holds faces, weapons, ammunition or disciplines of the user's own. */
const hasOwn = ({ faces, weapons, ammunition, disciplines }: ShotbookFile) =>
  (faces ?? weapons ?? ammunition ?? disciplines) !== undefined

/** `stored` with the own faces, weapons, ammunition and disciplines of `made`, and the sessions of `made` to go after its own; the very `stored` where there are none of them, as that needs no save. */
function withOwnOf(stored: ShotbookFile, made: ShotbookFile): { file: ShotbookFile; sessions: readonly Session[] } {
  const { sessions } = made
  if (!hasOwn(made)) return { file: stored, sessions }
  // the format and the version of both are those of this app
  if (!hasOwn(stored)) return { file: { ...made, sessions: stored.sessions }, sessions }
  const own = joining().withFreeIds(made, stored, newId)
  return { file: joining().withOwn(stored, own), sessions: own.sessions }
}

/** `file` with `opened`, the only session of `next`, and its faces, weapons, ammunition and disciplines: in place of the one with its id, or beside it as a `copy`. */
function withOpened(file: ShotbookFile, next: ShotbookFile, opened: Session, how: 'replace' | { copy: string }) {
  // one shot only in the session that goes needs no second id for what the opened session makes of it
  const isKept = ({ id, retired }: OwnDiscipline) =>
    how !== 'replace' ||
    retired ||
    !next.disciplines?.some((d) => d.id === id) ||
    joining()
      .sessionsIn(file, id)
      .some((s) => s.id !== opened.id)
  const here = file.disciplines ? { ...file, disciplines: file.disciplines.filter(isKept) } : file
  const theirs = joining().withFreeIds(next, here, newId)
  const [added = opened] = theirs.sessions
  const joined = joining().withOwn(here, theirs)
  return how === 'replace' ? withSession(joined, opened.id, () => added) : withAdded(joined, added, newId(), how.copy)
}

/** Says which ammunition has other values in `next` than in `file`, where they stay; undefined where none has. */
function ammunitionKept(file: ShotbookFile, next: ShotbookFile, t: Translate): string | undefined {
  const names = joining()
    .differingAmmunition(file, next)
    .map((a) => a.name)
  return names.length > 0 ? t('file.otherAmmunition', { names: names.join(', ') }) : undefined
}

type Failure = { what: 'file.notOpened' | 'file.notSaved'; error: unknown } | undefined

/** Opening a file, with its question: `loses` when replacing the sessions of `file` needs one; `replaceAll` puts the opened file in their place. */
function useOpening(p: {
  file: ShotbookFile
  loses: boolean
  /** Nothing is taken in while the user is told what an old file loses. */
  held: boolean
  /** Reads the stored copy, when that failed before. */
  readStored: () => Promise<void>
  update: Book['update']
  replaceAll: (next: Opened) => void
  setOld: (old: Book['old']) => void
  setFailure: (failure: Failure) => void
}): Pick<Book, 'open' | 'asking' | 'answer'> & { onWritten: (to: SavedAs) => Promise<void> } {
  const t = useText()
  const { file, loses, held, readStored, update, replaceAll, setOld, setFailure } = p
  const [read, setRead] = useState<Opened>()
  const [waiting, setWaiting] = useState<Opened>()
  // the stored copy is tried again before `read` is looked at
  const [trying, setTrying] = useState(false)
  // for a save that began before the file was picked
  const picked = read ?? waiting
  const latest = useRef(picked)
  useEffect(() => {
    latest.current = picked
  }, [picked])

  /** The session that `next` adds, and the one with its id that is here. */
  const sessionsOf = (next: Opened) => {
    const opened = sessionToAdd(next.file, file)
    return { opened, here: opened && findSession(file, opened.id) }
  }

  const take = (next: Opened, answer: OpenAnswer) => {
    const { opened, here } = sessionsOf(next)
    if (!opened) {
      noteFile(next.writtenAt)
      return replaceAll(next)
    }
    const replaces = here && answer === 'replace'
    // in place of the other text: a phone has room for three lines
    const text = ammunitionKept(file, next.file, t) ?? t(replaces ? 'file.replaced' : 'file.added')
    update((f) => withOpened(f, next.file, opened, replaces ? 'replace' : { copy: t('session.copy') }), {
      text,
      action: t('undo'),
      focus: focusTitle,
    })
    if (next.old) setOld({ ...next.old, name: next.name })
  }

  // looked at here, not in `open`: the sessions may change while a file is picked and read
  if (read && !held && !trying) {
    setRead(undefined)
    const { opened, here } = sessionsOf(read)
    const asks = opened ? here !== undefined : loses
    // a newer file takes the place of one that still waits
    setWaiting(asks ? read : undefined)
    if (!asks) take(read, 'both')
  }

  const open = async (handle?: FileSystemFileHandle) => {
    try {
      const next = await (handle ? readHandle(handle) : openFile(t('file.kind')))
      if (!next) return
      setFailure(undefined)
      setTrying(true)
      setRead(next)
      await readStored()
      setTrying(false)
    } catch (e) {
      setFailure({ what: 'file.notOpened', error: e })
    }
  }

  const answer = (chosen?: OpenAnswer) => {
    setWaiting(undefined)
    if (waiting && chosen) take(waiting, chosen)
  }

  /** Reads the waiting file again when a save wrote to it: what was read is no longer in it. */
  const onWritten = async (to: SavedAs) => {
    const stale = latest.current
    if (!stale?.handle || !(await sameFile(stale, to))) return
    try {
      const fresh = await readHandle(stale.handle)
      setRead((r) => (r === stale ? fresh : r))
      setWaiting((w) => (w === stale ? fresh : w))
    } catch (e) {
      setRead((r) => (r === stale ? undefined : r))
      setWaiting((w) => (w === stale ? undefined : w))
      setFailure({ what: 'file.notOpened', error: e })
    }
  }

  const { opened, here } = waiting ? sessionsOf(waiting) : {}
  return { open, asking: opened && here ? { opened, here } : waiting && 'replace', answer, onWritten }
}

/** What a stored copy that failed to load with `error` means for the user. */
function unreadCopy(
  error: unknown,
  t: Translate,
): Partial<Pick<Book, 'loadProblems' | 'loadDetails' | 'unreadable' | 'isStoredNewer' | 'notStored' | 'partMissing'>> {
  if (error === undefined) return {}
  if (error instanceof FileReaderError)
    return { loadProblems: problemsOf(error, t), partMissing: true, notStored: t('reader.stored') }
  const unreadable = error instanceof ShotbookFileError ? error.text : undefined
  const loadDetails = detailsOf(error)
  const loadProblems = problemsOf(error, t)
  return { loadProblems, loadDetails, unreadable, isStoredNewer: isNewer(error), notStored: t('save.unreadable') }
}

/** Whether `to`, which has something else now, is `mine`, the file of the list: then no file is known to hold that. */
async function overwrites(mine: SavedAs | undefined, to: SavedAs): Promise<boolean> {
  const isMine = await sameFile(mine, to)
  if (isMine) forgetFile()
  return isMine
}

/** Gives the file of `session` alone, which the part that writes files makes. */
const alone = (session: Session, file: ShotbookFile, withLoads?: boolean) => async () =>
  (await loadFileReader()).oneSession(session, file, withLoads)

/** Writes files one can save to; `saving` until each is written, refused or cancelled. Of a download nobody knows more than that it began: `downloaded` says that `file` went into the last one. Notes when a file held the sessions, `isInFile` while one does. */
function useWriting(
  setFailure: (failure: Failure) => void,
  file: ShotbookFile,
  isInFile: boolean,
  heldAt: Date | undefined,
) {
  const t = useText()
  const [running, setRunning] = useState(0)
  const [downloads, setDownloads] = useState<ShotbookFile>()
  const downloaded = file === downloads
  useNoteSame(!isEmptyFile(file) && (isInFile || downloaded), heldAt)
  /** `isAll`: whether `of` still is the list on the screen once it is written. */
  const write = async (
    of: ShotbookFile | (() => Promise<ShotbookFile>),
    to: SavedAs | undefined,
    onWritten: (to: SavedAs) => Promise<void>,
    isAll = () => false,
  ) => {
    // what is said after this save is about it, also when the user cancels it
    setFailure(undefined)
    setRunning((n) => n + 1)
    try {
      const what = typeof of === 'function' ? await of() : of
      const saved = await saveFile(what, to, t('file.kind'))
      if (saved && !saved.handle) setDownloads(what)
      else if (saved) await onWritten(saved)
      if (saved && isAll()) noteFile(Date.now(), !saved.handle)
    } catch (e) {
      setFailure({ what: 'file.notSaved', error: e })
    }
    setRunning((n) => n - 1)
  }
  return { write, saving: running > 0, downloaded }
}

/** Asks before the page is left while work is `unsaved` and the browser did not store it, or the part that does is not there; the way to reload without that question. */
function useLeaving(unsaved: boolean, isStored: boolean): Book['reload'] {
  const leaving = useRef(false)
  const onLeave = useEffectEvent((e: BeforeUnloadEvent) => {
    // once the part is loaded, a save takes a few ms
    if (unsaved && !(isStored && fileReader()) && !leaving.current) e.preventDefault()
  })
  useEffect(() => {
    const listener = (e: BeforeUnloadEvent) => onLeave(e)
    window.addEventListener('beforeunload', listener)
    return () => window.removeEventListener('beforeunload', listener)
  }, [])
  return () => {
    leaving.current = true
    leaveUnasked()
    location.reload()
  }
}

/** Reads the copy in `autosave` once; a further call only tries again after a failure that may pass, such as a part of the app that did not load. */
function useStored(p: {
  autosave: AutosaveStore
  /** `file` was read from the store; an `old` copy still has to be written anew. */
  loaded: (file: ShotbookFile, old: boolean) => void
  /** Shows the stored file. */
  addStored: (file: ShotbookFile) => void
  setInFile: (file: ShotbookFile | undefined) => void
  setOld: (old: Book['old']) => void
  setLoadError: (error: unknown) => void
  willFail: (error: unknown) => void
}): () => Promise<void> {
  const { autosave, loaded, addStored, setInFile, setOld, setLoadError, willFail } = p
  const reading = useRef<Promise<void>>(undefined)
  return useCallback(() => {
    const load = async () => {
      try {
        const stored = await autosave.load()
        const last = stored?.file ?? emptyShotbookFile()
        // an old copy is not what the store should hold: it is written anew once the user goes on
        if (stored?.old) setOld({ ...stored.old, name: 'sessions.shotbook.json' })
        // it is there where a copy was read: what joins the user's own of both is in it
        if (hasOwn(last)) await loadFileReader()
        loaded(last, stored?.old !== undefined)
        addStored(last)
        // whether a file has the sessions is not known after a reload
        setInFile(isEmptyFile(last) ? last : undefined)
        setLoadError(undefined)
        // every save needs it: say so before the user types; Safari may not load it again until a reload
        loadFileReader().catch(willFail)
      } catch (e) {
        if (!(e instanceof ShotbookFileError)) reading.current = undefined
        if (!isBlocked(e)) setLoadError(e)
      }
    }
    return (reading.current ??= load())
  }, [autosave, loaded, addStored, setInFile, setOld, setLoadError, willFail])
}

/** What went wrong in plain words, the technical part apart, and the way to put it away. */
function failureTexts(
  failure: Failure,
  setFailure: (failure: Failure) => void,
  t: Translate,
): Pick<Book, 'error' | 'errorDetails' | 'isFileNewer' | 'dismissError' | 'sayNotAsked'> {
  const ways = {
    dismissError: () => setFailure(undefined),
    sayNotAsked: () => setFailure({ what: 'file.notOpened', error: new ShotbookFileError([message('reader.title')]) }),
  }
  if (!failure) return { isFileNewer: false, ...ways }
  const { what, error } = failure
  const problems = problemsOf(error, t).join(' ')
  const isFileNewer = isNewer(error)
  const text = isFileNewer ? problems : t(what, { problems })
  return { error: text, errorDetails: detailsOf(error), isFileNewer, ...ways }
}

/** Holds the working file and saves it to `store` at each change. */
export function BookProvider({ children, store }: { children: ReactNode; store?: AutosaveStore }): ReactElement {
  const t = useText()
  const autosave = useMemo(() => store ?? indexedDbAutosave(), [store])
  const [old, setOld] = useState<Book['old']>()
  const { file, notice, setFile, addStored, update, changes, ...undoing } = useWorking(old !== undefined)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<unknown>()
  const [failure, setFailure] = useState<Failure>()
  // the file as it is known to be in a file, or empty
  const [inFile, setInFile] = useState<ShotbookFile | undefined>(file)
  const [opened, setOpened] = useState<SavedAs>()
  const [listNumber, setListNumber] = useState(0)
  // the list on the screen and its file: a new object for each list, so that a save that ends late knows its own
  const list = useRef<{ opened?: SavedAs | undefined }>({})
  // never autosave over a stored copy that could not be read, or before the user knows what is lost
  const keep = ready && loadError === undefined && old === undefined
  const { loaded, willFail, heldAt, ...storing } = useAutosave(autosave, file, keep, changes)
  const readStored = useStored({ autosave, loaded, addStored, setInFile, setOld, setLoadError, willFail })
  useEffect(() => {
    void readStored().then(() => setReady(true))
  }, [readStored])
  const change: Book['update'] = (edit, done) => {
    update(edit, done)
    if (loadError !== undefined) void readStored()
  }

  /** The own faces, weapons, ammunition and disciplines of `here` stay beside those of `next`; so does that one was edited or deleted, or an older file would offer it again. A discipline both have is that of `next`, as a weapon is: no session is left that needs the one here. */
  const startFrom = (next: ShotbookFile, from?: SavedAs, here?: ShotbookFile) => {
    setFile(here ? joining().withOwn(joining().withFreeFaceIds(next, here, newId), here) : next)
    setInFile(next)
    setOpened(from)
    list.current = { opened: from }
    setListNumber((n) => n + 1)
    setLoadError(undefined)
    setFailure(undefined)
  }
  const replaceAll = ({ file: next, old: losing, name, handle }: Opened) => {
    // a file of one session never becomes the file of all: the next save asks for one
    // the user's own faces, weapons, ammunition and disciplines are no sessions: the question before did not say they would go
    startFrom(next, next.sessions.length === 1 ? undefined : { name, handle }, file)
    setOld(losing && { ...losing, name })
  }
  // the next save asks for a file: the last one holds the work from before
  const startFresh = () => startFrom(emptyShotbookFile())

  const dirty = file !== inFile
  const unread = unreadCopy(loadError, t)
  const reload = useLeaving(dirty && !isEmptyFile(file), (unread.notStored ?? storing.notStored) === undefined)
  const { onWritten, ...opening } = useOpening({
    file,
    loses: (dirty && !isEmptyFile(file)) || loadError !== undefined,
    held: old !== undefined,
    readStored,
    update,
    replaceAll,
    setOld,
    setFailure,
  })
  const { write, saving, downloaded } = useWriting(setFailure, file, ready && !dirty, heldAt)
  /** Something else than the list on the screen is in `to` now. */
  const onOther = async (to: SavedAs) => {
    if (await overwrites(list.current.opened, to)) setInFile(undefined)
    await onWritten(to)
  }
  const save = () => {
    const mine = list.current
    const onWrittenAll = async (to: SavedAs) => {
      // another list took its place meanwhile, and must not go to this file
      if (mine !== list.current) return onOther(to)
      mine.opened = to
      setOpened(to)
      setInFile(file)
      await onWritten(to)
    }
    return write(file, opened, onWrittenAll, () => mine === list.current)
  }
  const saveSession = (session: Session, withLoads?: boolean) =>
    write(alone(session, file, withLoads), { name: sessionFileName(session) }, onOther)

  const state = { file, list: listNumber, ready, old, dirty, fileName: opened?.name, notice, saving, downloaded }
  const actions = { update: change, ...undoing, saveSession, startFresh, reload, acceptLosses: () => setOld(undefined) }
  const book: Book = {
    ...state,
    ...actions,
    ...opening,
    // nothing is written before the user knows what is lost
    save: async () => (old ? undefined : save()),
    ...failureTexts(failure, setFailure, t),
    ...storing,
    ...unread,
  }
  return <BookContext value={book}>{children}</BookContext>
}
