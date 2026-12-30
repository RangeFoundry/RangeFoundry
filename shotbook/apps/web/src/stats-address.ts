/** What the statistics and the pages behind them are narrowed to, as the address keeps it. */
import type { Chosen, FilterKind } from '@rangefoundry/session-stats'
import { isPeriod, type Period } from './period.ts'

/** Written out, as this is in the first load, and the statistics are not. */
const kinds: readonly FilterKind[] = ['discipline', 'weapon', 'ammunition', 'cartridge']

export interface StatsAddress extends Chosen {
  period?: Period | undefined
}

/** The parameters of a typed or shared address; one that it cannot be is undefined, as the router keeps what is left out as it was typed. Whether an id exists is known once the file is open. */
export const readStats = (raw: Record<string, unknown>): StatsAddress => ({
  period: isPeriod(raw['period']) ? raw['period'] : undefined,
  ...Object.fromEntries(
    kinds.map((kind) => {
      const id = raw[kind]
      // the router reads an id such as 308 as a number
      return (typeof id === 'string' && id !== '') || typeof id === 'number' ? [kind, `${id}`] : [kind, undefined]
    }),
  ),
})
