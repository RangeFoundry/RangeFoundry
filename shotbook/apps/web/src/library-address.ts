/** What a list of the Library shows, as its address keeps it: a filter's chosen values in one parameter, separated by commas. */
import type { ListState, RecordKind } from '@rangefoundry/range-ui'

/** The records of the catalogue, and the user's own weapons and ammunition, which it has none of. */
export type LibraryKind = RecordKind | 'weapons' | 'ammunition'

export const kinds: readonly LibraryKind[] = [
  'cartridges',
  'faces',
  'weapons',
  'ammunition',
  'disciplines',
  'federations',
]

/** The address parameters: `kind`, `q`, `sort`, `page` and one for each filter in use. */
export type LibraryAddress = Record<string, string | number>

const own = new Set(['kind', 'q', 'sort', 'page'])

export const kindOf = ({ kind }: LibraryAddress): LibraryKind => kinds.find((k) => k === kind) ?? 'cartridges'

export function stateOf(address: LibraryAddress): ListState {
  const page = Number(address['page'])
  return {
    query: String(address['q'] ?? ''),
    sort: String(address['sort'] ?? ''),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    chosen: Object.fromEntries(
      Object.entries(address)
        .filter(([key]) => !own.has(key))
        .map(([key, values]) => [key, String(values).split(',').filter(Boolean)]),
    ),
  }
}

/** The address of a list; what is as at first stays out of it. */
export const addressOf = (kind: LibraryKind, state: Partial<ListState> = {}): LibraryAddress => ({
  ...(kind !== 'cartridges' && { kind }),
  ...(state.query && { q: state.query }),
  ...(state.sort && { sort: state.sort }),
  ...(state.page && state.page > 1 && { page: state.page }),
  ...Object.fromEntries(
    Object.entries(state.chosen ?? {})
      .filter(([, values]) => values.length > 0)
      .map(([key, values]) => [key, values.join(',')]),
  ),
})

/** The list last shown, and whether the overview of results was shown since: the pages of the records lead back to it. */
let last: LibraryAddress | undefined
let isResults = false
export const keepList = (address: LibraryAddress | 'results'): void => {
  isResults = address === 'results'
  if (address !== 'results') last = address
}
/** Whether the way back leads to the overview of results, not to a list. */
export const isFromResults = (): boolean => isResults
/** The list last shown, or that of `kind` when the page was opened by its own address. */
export const listBefore = (kind: LibraryKind): LibraryAddress => last ?? addressOf(kind)
