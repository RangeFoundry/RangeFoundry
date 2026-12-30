/** When a weapon got other ammunition, another lot or another position, out of its sessions. */
import { type Group, type OwnAmmunition, plainText, type Session, shotsFired } from '@rangefoundry/session-model'

/** The position and the rest of a session; one that is not known fits every other. */
export interface Place {
  position?: string | undefined
  rest?: string | undefined
}

/** The weapon was shot with `now` in place of `was`. */
export type SetupMove =
  | { kind: 'ammunition'; was: string; now: string }
  | { kind: 'lot'; ammunitionId: string; was: string; now: string }
  | { kind: 'position'; was: Place; now: Place }

/** From the session `first` on. */
export type SetupRun = { id: string; first: Session } & SetupMove

/** What is known of the ammunition and the place of `groups` as one; undefined where they differ. */
export interface SetupSaid {
  ammunitionId: string | undefined
  lot: string | undefined
  place: Place
}

/** Reads groups: `idNow` gives the id that ammunition has now, `ammunition` has the lot of loads whose groups name none. */
export interface SetupNames {
  idNow: (id: string) => string
  ammunition: readonly OwnAmmunition[]
}

/** The only one of `all`, by what `keyOf` says of it. */
const onlyOne = <T>(all: readonly T[], keyOf: (x: T) => unknown): T | undefined =>
  new Set(all.map(keyOf)).size === 1 ? all[0] : undefined

export function saidOf(groups: readonly Group[], { idNow, ammunition }: SetupNames): SetupSaid {
  const ids = groups.map((g) => g.ammunitionId && idNow(g.ammunitionId))
  const ammunitionId = onlyOne(ids, (id) => id)
  const noted = ammunition.find((a) => a.id === ammunitionId)?.lot
  const lots = groups.map((g) => g.lot ?? noted)
  return {
    ammunitionId,
    lot: ammunitionId === undefined ? undefined : onlyOne(lots, plainText),
    place: {
      position: onlyOne(
        groups.map((g) => g.position),
        plainText,
      ),
      rest: onlyOne(
        groups.map((g) => g.rest),
        plainText,
      ),
    },
  }
}

export const fitsPlace = (a: Place, b: Place): boolean =>
  (['position', 'rest'] as const).every(
    (key) => a[key] === undefined || b[key] === undefined || plainText(a[key]) === plainText(b[key]),
  )

/** The first sessions of values that stay for two sessions or more, each with the value before it: one session with another in between is no change. */
function changesIn<T>(
  said: readonly { session: Session; value: T }[],
  fits: (a: T, b: T) => boolean,
  joined: (a: T, b: T) => T = (a) => a,
): { first: Session; was: T; now: T }[] {
  type Run = { first: Session; n: number; value: T }
  const runs = (all: readonly Run[]) => {
    const found: Run[] = []
    for (const run of all) {
      const last = found.at(-1)
      if (last && fits(last.value, run.value))
        found[found.length - 1] = { ...last, n: last.n + run.n, value: joined(last.value, run.value) }
      else found.push(run)
    }
    return found
  }
  const each = runs(said.map(({ session, value }) => ({ first: session, n: 1, value })))
  const kept = runs(each.filter((run) => run.n > 1))
  return kept.slice(1).flatMap((run, i) => {
    const before = kept[i]
    return before ? [{ first: run.first, was: before.value, now: run.value }] : []
  })
}

/** The groups with shots that `session` has of the weapon `weaponId`; none of a ladder or a test of ammunition, whose load changes on purpose. */
export const shotWith = ({ test, groups }: Session, weaponId: string): Group[] =>
  test ? [] : groups.filter((g) => g.weaponId === weaponId && shotsFired(g) > 0)

/** Every change of ammunition, lot and position in the `sessions` with the weapon `weaponId`, the last first. */
export function setupRuns(sessions: readonly Session[], weaponId: string, names: SetupNames): SetupRun[] {
  const said = sessions
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .flatMap((session) => {
      const groups = shotWith(session, weaponId)
      return groups.length > 0 ? [{ session, ...saidOf(groups, names) }] : []
    })
  const ammunition = changesIn(
    said.flatMap(({ session, ammunitionId }) => (ammunitionId === undefined ? [] : [{ session, value: ammunitionId }])),
    (a, b) => a === b,
  )
  const lots = changesIn(
    said.flatMap(({ session, ammunitionId: id, lot }) =>
      id === undefined || lot === undefined ? [] : [{ session, value: { id, lot } }],
    ),
    (a, b) => a.id === b.id && plainText(a.lot) === plainText(b.lot),
  )
  const places = changesIn(
    said.flatMap(({ session, place }) => ((place.position ?? place.rest) ? [{ session, value: place }] : [])),
    fitsPlace,
    (a, b) => ({ position: a.position ?? b.position, rest: a.rest ?? b.rest }),
  )
  const idOf = (kind: SetupRun['kind'], { id }: Session) => `${kind}-${id}`
  const all: SetupRun[] = [
    ...ammunition.map((c) => ({ ...c, kind: 'ammunition' as const, id: idOf('ammunition', c.first) })),
    // with other ammunition every lot is another one
    ...lots.flatMap(({ first, was, now }) =>
      was.id === now.id
        ? [{ kind: 'lot' as const, id: idOf('lot', first), first, ammunitionId: now.id, was: was.lot, now: now.lot }]
        : [],
    ),
    ...places.map((c) => ({ ...c, kind: 'position' as const, id: idOf('position', c.first) })),
  ]
  return all.toSorted((a, b) => b.first.date.localeCompare(a.first.date))
}
