/**
 * Short notes inside a free text, such as "New scope; Wind from the left": each ends at a semicolon or a line end.
 * The text stays the user's own: adding or removing one leaves the rest as it was typed, but for blanks at its end.
 */
import type { Session } from './model.ts'

/** What of a long text is no short note to offer again. */
const longest = 40

const key = (note: string) => note.trim().toLowerCase()

const notesIn = (text: string | undefined = '') => text.split(/[;\n]/).map((n) => n.trim())

/** Whether `note` is one of the short notes of `text`, in any letter case. */
export const hasNote = (text: string | undefined, note: string): boolean =>
  notesIn(text).some((n) => key(n) === key(note))

/** `text` with `note` at its end. */
export function addNote(text: string | undefined, note: string): string {
  const before = (text ?? '').trimEnd()
  if (before === '') return note
  if (before.endsWith(';')) return `${before} ${note}`
  // a new line where a semicolon would look odd, or where the user began one
  return /[.!?:,]$/.test(before) || text?.slice(before.length).includes('\n')
    ? `${before}\n${note}`
    : `${before}; ${note}`
}

/** `text` without `note`. */
export function removeNote(text: string | undefined, note: string): string {
  // each note with the separator before it
  const all = (text ?? '').split(/(?=[;\n])/)
  const isIt = (n: string | undefined) => n !== undefined && key(n.replace(/^[;\n]/, '')) === key(note)
  const kept = all.filter((n) => !isIt(n)).join('')
  // the next one is first now, and needs no separator
  return isIt(all[0]) ? kept.replace(/^[;\s]+/, '') : kept
}

/** The short notes of `sessions`, those used often and lately first, each as it was last written. */
export function usedNotes(sessions: readonly Session[]): string[] {
  const used = new Map<string, { note: string; weight: number }>()
  const newestFirst = sessions.toSorted((a, b) => b.date.localeCompare(a.date))
  for (const [i, session] of newestFirst.entries())
    for (const note of new Set(notesIn(session.notes))) {
      if (note === '' || note.length > longest) continue
      const { note: written, weight } = used.get(key(note)) ?? { note, weight: 0 }
      // one use ten sessions ago counts half as much as one now
      used.set(key(note), { note: written, weight: weight + 10 / (10 + i) })
    }
  return [...used.values()].toSorted((a, b) => b.weight - a.weight).map((u) => u.note)
}
