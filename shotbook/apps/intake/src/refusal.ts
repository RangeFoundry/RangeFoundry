/** A request the Worker refuses; `code` is all the sender learns, the app words it for the user. */
export class Refusal extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string) {
    super(code)
    this.name = 'Refusal'
    this.status = status
    this.code = code
  }
}
