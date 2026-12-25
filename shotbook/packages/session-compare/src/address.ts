/** The picks in an address: an entry of its own without imports, as an app reads its addresses before it loads a screen. */

/** The address of the compare screen: groups unless it says sessions, and the ids of the picks, baseline first. */
export interface CompareSearch {
  kind?: 'sessions' | undefined
  pick?: string[] | undefined
}

/** The search values of an address, which anyone may have typed: what is no list of ids is dropped. Always both keys, as the router keeps the typed value of one left out. */
export function compareSearch({ kind, pick }: Record<string, unknown>): CompareSearch {
  const ids = Array.isArray(pick) ? [...new Set(pick.filter((x) => typeof x === 'string'))] : []
  return { kind: kind === 'sessions' ? kind : undefined, pick: ids.length > 0 ? ids : undefined }
}
