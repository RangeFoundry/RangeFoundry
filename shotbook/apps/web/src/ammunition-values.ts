/** The values of ammunition as its form has them, and as they are kept. */
import {
  type Load,
  newestFirst,
  type OwnAmmunition,
  ownAmmunition,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import { filled } from './filled.ts'
import type { AmmunitionValues } from './product-lists.ts'

type All = Omit<OwnAmmunition, 'id' | 'load' | 'batches' | 'retired'> & Load

/** All values side by side, as the form has them. */
export type Values = { [K in keyof All]: All[K] | undefined } & Pick<OwnAmmunition, 'name' | 'kind'>

/** The values a list or another load may say. */
export type Copied = Omit<Values, 'notes' | 'lot'>

/** All that `listed` says, and what it leaves open. */
export const copiedOf = ({
  name,
  kind,
  cartridgeId,
  bullet,
  bulletWeight,
  headSize,
}: AmmunitionValues): Partial<Copied> => ({
  name,
  kind,
  cartridgeId,
  bullet,
  bulletWeight,
  headSize,
})

/** `values` as they are kept, without those that ammunition of its kind does not have. */
export function keptOf(values: Values): Omit<OwnAmmunition, 'id'> {
  const { name, kind, cartridgeId, bullet, bulletWeight, bulletDiameter, bulletForm, headSize, lot, notes } = values
  const { powder, charge, overallLength, baseToOgive, primer, case: brass, caseLength, crimp, neckTension } = values
  const sizes = { charge, overallLength, baseToOgive, caseLength }
  const load = filled<Load>({ powder, primer, case: brass, crimp, neckTension, ...sizes })
  const isLoad = kind === 'load'
  return filled<Omit<OwnAmmunition, 'id'>>({
    name,
    kind,
    cartridgeId,
    bullet: kind === 'pellet' ? undefined : bullet,
    bulletWeight,
    ...(isLoad && { bulletDiameter, bulletForm }),
    headSize: kind === 'pellet' ? headSize : undefined,
    lot,
    notes,
    load: isLoad && Object.keys(load).length > 0 ? load : undefined,
  })
}

/** The values that came later than the others: one filled in on an old load makes it no other one. */
const added = ['bulletDiameter', 'bulletForm', 'caseLength', 'crimp', 'neckTension'] as const

/** Whether `next` is another ammunition than `before`: a name, a note and its batches say nothing of what was shot. */
export function isOther(before: OwnAmmunition, next: Omit<OwnAmmunition, 'id'>): boolean {
  const was: Values = { ...before, ...before.load }
  const silent = Object.fromEntries(added.flatMap((key) => (was[key] === undefined ? [[key, undefined]] : [])))
  const of = (values: Values) => JSON.stringify(keptOf({ ...values, name: '', notes: '', ...silent }))
  return of(was) !== of({ ...next, ...next.load })
}

/** Whether `ammunition` was loaded in batches, or a group or a session names a lot of it. */
export const hasLots = ({ sessions }: ShotbookFile, { id, batches = [] }: OwnAmmunition): boolean =>
  batches.length > 0 || sessions.some((s) => [s, ...s.groups].some((x) => x.ammunitionId === id && x.lot !== undefined))

/** The own load shot last with `cartridgeId`, or with any where it is not known, else the one entered last. */
export function lastLoad(file: ShotbookFile, cartridgeId: string | undefined): OwnAmmunition | undefined {
  const loads = ownAmmunition(file).filter((a) => a.kind === 'load' && a.load)
  const fitting = loads.filter((a) => cartridgeId === undefined || a.cartridgeId === cartridgeId)
  const used = newestFirst(file).flatMap((s) => [...s.groups.toReversed(), s].map((x) => x.ammunitionId))
  const last = used.find((id) => fitting.some((a) => a.id === id))
  return fitting.find((a) => a.id === last) ?? fitting.at(-1)
}

/** How `load` is made, but for its name: what it leaves open is there and undefined. */
export function recipeOf({
  kind,
  cartridgeId,
  bullet,
  bulletWeight,
  bulletDiameter,
  bulletForm,
  load = {},
}: OwnAmmunition) {
  const { powder, charge, overallLength, baseToOgive, primer, case: brass, caseLength, crimp, neckTension } = load
  return {
    kind,
    cartridgeId,
    bullet,
    bulletWeight,
    bulletDiameter,
    bulletForm,
    headSize: undefined,
    powder,
    charge,
    overallLength,
    baseToOgive,
    primer,
    case: brass,
    caseLength,
    crimp,
    neckTension,
  } satisfies Omit<Copied, 'name'>
}
