/** Changes and saves the group that is in no file yet; apart from {@link Unsaved}, as only the screen of the group needs it. */
import {
  emptyShotbookFile,
  findSession,
  type Group,
  type ShotbookFile,
  withGroupSetup,
} from '@rangefoundry/session-model'
import type { Book } from './book.tsx'
import { setUnsaved, type Unsaved, unsavedNow } from './unsaved.ts'

/** `file` with the unsaved group as `group` in its session, as that is now: another file may have been opened meanwhile. A discipline set with the photo open holds for the other groups too. */
export function withUnsaved(file: ShotbookFile, { session, groupId }: Unsaved, group: Group): ShotbookFile {
  const before = findSession(file, session.id)
  const others = (before?.groups ?? [])
    .filter((g) => g.id !== groupId)
    .map((g) => {
      const { disciplineId } = session.groups.find(({ id }) => id === g.id) ?? g
      return disciplineId === g.disciplineId ? g : withGroupSetup(g, { disciplineId })
    })
  const next = { ...session, groups: [...others, group] }
  const sessions = before ? file.sessions.map((s) => (s === before ? next : s)) : [...file.sessions, next]
  return { ...file, sessions }
}

/** Changes the session of the unsaved group, as {@link Book.update} does one of the file. */
export const updateUnsaved: Book['update'] = (edit) => {
  const unsaved = unsavedNow()
  if (!unsaved) return
  const { session } = unsaved
  const next = findSession(edit({ ...emptyShotbookFile(), sessions: [session] }), session.id)
  if (next && next !== session) setUnsaved({ ...unsaved, session: next, isChanged: true })
}
