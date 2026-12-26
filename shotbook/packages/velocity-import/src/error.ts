import { addEnglish, english, enImport, type Message } from '@rangefoundry/shotbook-texts'

addEnglish(enImport)

/** A text or file that no velocities can be read from; `problems` lists each reason for the user, the message has them in English, one per line. */
export class VelocityTextError extends Error {
  readonly problems: readonly Message[]

  constructor(problems: readonly Message[]) {
    super(problems.map(english.message).join('\n'))
    this.name = 'VelocityTextError'
    this.problems = problems
  }
}
