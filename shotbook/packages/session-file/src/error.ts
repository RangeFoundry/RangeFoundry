import { english, type Message } from '@rangefoundry/shotbook-texts'

/** A file that cannot be opened or saved; `problems` lists each reason for the user, the message has them in English, one per line, and the details. */
export class ShotbookFileError extends Error {
  readonly problems: readonly Message[]
  /** The text of a stored copy that could not be read, so that the user can keep it. */
  readonly text: string | undefined
  /** Where the fault is, by the fields of the format, in English: for who looks into the file. */
  readonly details: readonly string[]

  constructor(problems: readonly Message[], text?: string, details: readonly string[] = []) {
    super([...problems.map(english.message), ...details].join('\n'))
    this.name = 'ShotbookFileError'
    this.problems = problems
    this.text = text
    this.details = details
  }
}

/** The part that reads and writes files, loaded apart from the rest, did not load, such as without a connection; the next use tries again. */
export class FileReaderError extends Error {
  constructor(cause: unknown) {
    super('the part that reads and writes files did not load', { cause })
    this.name = 'FileReaderError'
  }
}

/** The stored copy is not the one this store loaded or saved last: another tab changed it, and a save would undo that. */
export class ChangedElsewhereError extends Error {
  constructor() {
    super('the stored copy was changed in another tab')
    this.name = 'ChangedElsewhereError'
  }
}
