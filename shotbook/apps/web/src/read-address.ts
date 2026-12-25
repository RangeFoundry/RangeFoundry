/** Apart from library-address.ts: a route's check of its address is in the first load, the rest comes with the list. */
import type { LibraryAddress } from './library-address.ts'

/** The parameters of a typed or shared address; the router reads a value such as 308 as a number, and drops what is neither. */
export const readAddress = (raw: Record<string, unknown>): LibraryAddress =>
  Object.fromEntries(
    Object.entries(raw).filter(
      (e): e is [string, string | number] => typeof e[1] === 'string' || typeof e[1] === 'number',
    ),
  )
