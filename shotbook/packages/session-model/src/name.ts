import type { Session } from './model.ts'

/** The most characters of a session name that are typed or shown; a file may hold more. */
export const maxNameLength = 100

// spaces, and marks that draw nothing, such as zero-width spaces and direction marks
const invisible = /^[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]*$/u

/** `text` as the name of a session: without spaces around it, and undefined when nothing of it can be seen. */
export const readName = (text = ''): string | undefined => (invisible.test(text) ? undefined : text.trim())

type Named = Pick<Session, 'name'>

/** The name the user gave a session, when it has one. */
export const sessionName = ({ name }: Named): string | undefined => readName(name)

/** The name of a session to show, cut to {@link maxNameLength}. */
export function shownName(session: Named): string | undefined {
  const text = sessionName(session)
  if (text === undefined || text.length <= maxNameLength) return text
  // by code points: no half of an emoji
  const characters = Array.from(text)
  return characters.length > maxNameLength ? `${characters.slice(0, maxNameLength).join('')}…` : text
}
