/** What the app needs to know of each field a file may hold, in one table: a new field without its rule does not compile. */
import type { Batch, Group, Load, OwnAmmunition, OwnWeapon, Session } from './model.ts'

/** Whether a field goes along when one session is passed on: always, never, only when the user passes the load on too, or, as a part of an own load, only then for that. */
type PassedOn = 'always' | 'never' | 'withLoad' | 'partOfLoad'

export interface FieldRule {
  /** The first file version that has it. */
  since: number
  passedOn: PassedOn
  /** Ammunition that differs in it is another one to compare, as a text or as a size in SI. */
  compared?: 'text' | 'size'
}

type Rules<T> = Record<keyof T, FieldRule>

const always = (since: number): FieldRule => ({ since, passedOn: 'always' })
const never = (since: number): FieldRule => ({ since, passedOn: 'never' })
const withLoad = (since: number): FieldRule => ({ since, passedOn: 'withLoad' })
const text = (since: number, passedOn: PassedOn = 'withLoad'): FieldRule => ({ since, passedOn, compared: 'text' })
const size = (since: number, passedOn: PassedOn = 'withLoad'): FieldRule => ({ since, passedOn, compared: 'size' })

/** The values of a session that its groups have too. */
const shared: Rules<Pick<Session, keyof Session & keyof Group>> = {
  id: always(5),
  name: always(5),
  disciplineId: always(5),
  cartridgeId: always(5),
  weaponId: always(6),
  ammunitionId: always(8),
  // of factory ammunition; one beside an own load is of version 10
  lot: withLoad(9),
  distance: always(5),
  position: always(10),
  rest: always(10),
}

export const fields: {
  session: Rules<Session>
  group: Rules<Group>
  weapon: Rules<OwnWeapon>
  ammunition: Rules<OwnAmmunition>
  load: Rules<Load>
  batch: Rules<Batch>
} = {
  session: {
    ...shared,
    date: always(5),
    place: always(5),
    test: always(9),
    conditions: always(5),
    notes: always(5),
    groups: always(5),
  },
  group: {
    ...shared,
    faceId: always(5),
    suggestedFaceId: always(5),
    loadChange: withLoad(8),
    leftOpen: always(5),
    aim: always(5),
    step: always(5),
    shots: always(5),
    holeFromPhoto: always(11),
    misses: always(6),
    velocities: always(5),
  },
  weapon: {
    id: always(6),
    name: always(6),
    cartridgeId: always(6),
    notes: never(6),
    click: always(6),
    clickAcross: always(10),
    optic: always(10),
    barrelLength: always(8),
    twist: always(10),
    otherShots: never(10),
    triggerPull: never(10),
    zeroDistance: never(10),
    muzzle: always(10),
    variant: always(8),
    changes: never(10),
    retired: never(6),
  },
  ammunition: {
    id: always(8),
    name: always(8),
    kind: always(8),
    cartridgeId: always(8),
    bullet: text(8, 'partOfLoad'),
    bulletWeight: size(8, 'always'),
    bulletDiameter: size(10, 'partOfLoad'),
    bulletForm: text(10, 'partOfLoad'),
    headSize: size(8, 'always'),
    lot: text(8),
    notes: withLoad(8),
    load: withLoad(8),
    batches: withLoad(10),
    retired: never(8),
  },
  load: {
    powder: text(8),
    charge: size(8),
    overallLength: size(8),
    baseToOgive: size(8),
    primer: text(8),
    case: text(8),
    caseLength: size(10),
    crimp: text(10),
    neckTension: text(10),
  },
  batch: {
    lot: withLoad(10),
    loadedOn: withLoad(10),
    loaded: withLoad(10),
    powderLot: text(10),
    bulletLot: text(10),
    primerLot: text(10),
    caseFirings: size(10),
    annealed: text(10),
  },
}

/** The first file version that has every field of `entry`. */
export const sinceOf = (rules: Readonly<Record<string, FieldRule>>, entry: object): number =>
  Object.keys(entry).reduce((since, key) => Math.max(since, rules[key]?.since ?? 0), 0)
