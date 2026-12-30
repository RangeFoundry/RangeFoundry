import type { Si } from '@rangefoundry/units'
import { z } from 'zod'
import { fileVersion } from './empty.ts'
import { maxFaceSize, maxStageDistance, maxStageShots, maxStages } from './limits.ts'
import { ammunitionKinds, isListedId } from './own-ammunition.ts'
import { type SetupKey, setupKeys, withSetup } from './setup.ts'
import { type datedKeys, weaponParts } from './weapon-history.ts'

/** A point on the target in m: x to the right, y up, from the face centre. */
export interface Point {
  x: Si<'length'>
  y: Si<'length'>
}

/** One shot: where it hit. Its velocity is one of the group's, with no word on which. */
export interface Shot extends Point {
  /** A flyer: shown, but left out of the group statistics. */
  excluded?: boolean
  coldBore?: boolean
  holeDiameter?: Si<'length'>
}

/** One velocity of a group's string. */
export interface Reading {
  velocity: Si<'velocity'>
  /** Shown, but left out of the velocity statistics. */
  excluded?: boolean
  coldBore?: boolean
}

/** What a group varied, such as a charge or a seating depth; the label names it and its unit. The app neither shows nor sets it now, and keeps the one a file has. */
export interface Step {
  label: string
  value: number
}

/** The one value of a load that a group varied. */
export type LoadChange = Pick<Load, 'charge' | 'overallLength' | 'baseToOgive'>

/** Shots fired at one aim point. It holds its own setup: a value it lacks is not known, whatever the session says. */
export interface Group {
  id: string
  name: string
  /** A target face of the catalogue, or one of the file's own `faces`. */
  faceId?: string
  /** The face a photo search recognised, for the user to confirm, or the one the user has cleared, where `leftOpen` has the face: it goes once the group has a `faceId`, and no score uses it. */
  suggestedFaceId?: string
  /** A discipline of the catalogue, or one of the file's own `disciplines`. */
  disciplineId?: string
  /** A cartridge of the catalogue. */
  cartridgeId?: string
  /** One of the file's own `weapons`. */
  weaponId?: string
  /** One of the file's own `ammunition`. */
  ammunitionId?: string
  /** The lot of its ammunition, where that is of the list or an own load: with the name of a {@link Batch} it is that one. Bought ammunition of the user's own has its lot itself, and a group with it has none. */
  lot?: string
  /** What this group was loaded with in place of what its ammunition says. */
  loadChange?: LoadChange
  distance?: Si<'length'>
  /** How the user shot it: one of `positions`, or their own words. */
  position?: string
  /** What the weapon lay on: one of `rests`, or the user's own words. */
  rest?: string
  /** The values left open on purpose: cleared, or missing in a group of an older app. They are not offered. */
  leftOpen?: SetupKey[]
  aim: Point
  step?: Step
  shots: Shot[]
  /** The bullet that the holes on the photo of these shots look made by, which the app has read from it and nobody has said. Only a group without a cartridge has it, and only where it scores otherwise than with the hole assumed without it. */
  holeFromPhoto?: Si<'length'>
  /** Shots that hit no paper: each scores 0, and none has a place. Without it nobody said that one missed. */
  misses?: number
  /** In the order they were measured or typed; not tied to `shots`, so the counts may differ. */
  velocities?: Reading[]
}

/** The temperature is in K. Wind and light are any text; the app writes its choices in English, such as "strong from NE; gusts at the berm". */
export interface Conditions {
  temperature?: Si<'temperature'>
  wind?: string
  light?: string
}

/** One visit to the range. Its discipline, cartridge, weapon, ammunition and distance are what the app suggests for its groups, never what a group was shot with. */
export interface Session {
  id: string
  /** What the user calls it; without one, its date stands for it. */
  name?: string
  /** Day of the session, YYYY-MM-DD. */
  date: string
  place?: string
  /** A discipline of the catalogue, or one of the file's own `disciplines`. */
  disciplineId?: string
  /** What the session tries, shot without rings: one load after the other, or one ammunition after the other. A discipline goes before it. */
  test?: 'ladder' | 'ammunition'
  /** A cartridge of the catalogue. */
  cartridgeId?: string
  /** One of the file's own `weapons`. */
  weaponId?: string
  /** One of the file's own `ammunition`. */
  ammunitionId?: string
  /** The lot of its ammunition, as in a group. */
  lot?: string
  distance?: Si<'length'>
  /** As in a group. */
  position?: string
  rest?: string
  conditions?: Conditions
  /** The one note of the session, for all its groups. */
  notes?: string
  groups: Group[]
}

/** A ring of an {@link OwnFace}. */
export interface OwnRing {
  value: number
  diameter: Si<'length'>
  /** White inside the black. */
  white?: true
}

/** A round target face the user entered. Its sizes never change under its id. */
export interface OwnFace {
  id: string
  name: string
  /** From the outermost in. */
  rings: OwnRing[]
  /** Its diameter. */
  innerTen?: Si<'length'>
  blackDiameter: Si<'length'>
  paper?: { width: Si<'length'>; height: Si<'length'> }
  /** Edited, with the id of the face that took its place, or deleted: kept for the groups shot on it, and no longer offered. */
  retired?: { next?: string }
}

/** Shots that no session holds, as the user counted them on a day, YYYY-MM-DD. */
export interface OtherShots {
  count: number
  date: string
}

/** The values of a weapon that hold from a day on. All else, such as its name, is one value for all days. */
export type DatedKey = (typeof datedKeys)[number]

/** Values of a weapon as they were: `null` where it had none. */
export type DatedValues = { [K in DatedKey]?: OwnWeapon[K] | null }

/** What the user changed on a weapon from a day on. */
export interface WeaponChange {
  id: string
  /** YYYY-MM-DD: the first day with what is new. */
  date: string
  note?: string
  /** What it was, for its title, also where no value changed. */
  parts: (typeof weaponParts)[number][]
  /** The value before it of each one it changed; what came after stands in the next change of the same, or in the weapon. */
  was: DatedValues
  /** On which side of it the sessions of its day are, where the user said so: before it the values of `was` hold that day. */
  counts?: 'before' | 'after'
}

/** A weapon the user entered. Its values are those of today; `weaponOn` gives those of a day. */
export interface OwnWeapon {
  id: string
  name: string
  /** A cartridge of the catalogue: the one it fires. */
  cartridgeId?: string
  notes?: string
  /** The angle one click of its sight moves the hits by. */
  click?: Si<'angle'>
  /** The angle of a click to the side, where that is another one. */
  clickAcross?: Si<'angle'>
  optic?: string
  barrelLength?: Si<'length'>
  /** The length in which the rifling turns once. */
  twist?: Si<'length'>
  /** With this barrel. */
  otherShots?: OtherShots
  /** kg */
  triggerPull?: Si<'mass'>
  zeroDistance?: Si<'length'>
  /** What sits at the muzzle, such as a suppressor. */
  muzzle?: string
  /** Which one of its model it is, in the words of the user. */
  variant?: string
  changes?: WeaponChange[]
  /** Deleted: kept for the groups shot with it, and no longer offered. */
  retired?: true
}

/** What the user loaded a cartridge with. An empty value is not there; the app neither checks nor proposes one. */
export interface Load {
  powder?: string
  /** kg */
  charge?: Si<'mass'>
  /** Of the cartridge; the other way to say how deep the bullet sits is `baseToOgive`, and a load has one of them. */
  overallLength?: Si<'length'>
  /** From the base of the case to the ogive of the bullet. */
  baseToOgive?: Si<'length'>
  primer?: string
  case?: string
  caseLength?: Si<'length'>
  crimp?: string
  neckTension?: string
}

/** One time an own load was loaded. A group names it by its `lot`. */
export interface Batch {
  /** Its name: no other batch of the same ammunition has it, nor its `lot`. */
  lot: string
  /** YYYY-MM-DD */
  loadedOn?: string
  /** How many cartridges. */
  loaded?: number
  powderLot?: string
  bulletLot?: string
  primerLot?: string
  /** How often the cases were loaded, this time too. */
  caseFirings?: number
  annealed?: true
}

/** Ammunition the user entered, or factory ammunition of the list of the app that a group was shot with. */
export interface OwnAmmunition {
  /** Of the list where `isListedId` says so. */
  id: string
  name: string
  /** Bought, a pellet of an air gun, or loaded by the user. */
  kind: (typeof ammunitionKinds)[number]
  /** A cartridge of the catalogue. */
  cartridgeId?: string
  bullet?: string
  /** kg */
  bulletWeight?: Si<'mass'>
  bulletDiameter?: Si<'length'>
  /** Its shape, as makers write it in short, such as HPBT. */
  bulletForm?: string
  /** The diameter of the head of a pellet. */
  headSize?: Si<'length'>
  /** Of all of it; of an own load, of the groups that name no other. */
  lot?: string
  notes?: string
  /** Only of a `load`. */
  load?: Load
  /** Only of a `load`. */
  batches?: Batch[]
  /** Deleted, or of the list: kept for the groups shot with it, and not offered as one of the user's own. */
  retired?: true
}

/** One stage of an {@link OwnDiscipline}. */
export interface OwnStage {
  name?: string
  /** A target face of the catalogue, or one of the file's own `faces`. */
  faceId: string
  distance: Si<'length'>
  shots: number
  /** The event of the face whose rules say how a hole counts, from the discipline it was copied from; without one the hole of the cartridge counts. */
  eventId?: string
  /** The discipline that its shots count for as well. */
  alsoScoredAs?: string
}

/** A discipline the user entered. A change keeps its id: the results of its sessions follow. */
export interface OwnDiscipline {
  id: string
  name: string
  stages: OwnStage[]
  /** Tenths count, not whole rings. */
  tenths?: true
  /** How many shots count, the best ones, where not all do. */
  best?: number
  /** Deleted: kept for the sessions shot in it, and no longer offered. */
  retired?: true
}

/** A Shotbook file. Statistics are computed from it, never stored in it. */
export interface ShotbookFile {
  format: 'shotbook'
  version: typeof fileVersion
  sessions: Session[]
  /** The user's own target faces. */
  faces?: OwnFace[]
  /** The user's own weapons. */
  weapons?: OwnWeapon[]
  /** The user's own ammunition. */
  ammunition?: OwnAmmunition[]
  /** The user's own disciplines. */
  disciplines?: OwnDiscipline[]
}

const siUnits = { length: 'm', velocity: 'm/s', temperature: 'K', angle: 'rad', mass: 'kg' } as const

/** A finite number of quantity `kind` in its SI unit; `positive` refuses zero and below. */
function quantity<K extends keyof typeof siUnits>(kind: K, positive = false) {
  return z.custom<Si<K>>(
    (value) => typeof value === 'number' && Number.isFinite(value) && (!positive || value > 0),
    `expected a ${positive ? 'positive ' : ''}${kind} in ${siUnits[kind]}`,
  )
}

const id = z.string().min(1, 'expected a non-empty id')

/** Adds an issue at `items[i].id` for each id that an earlier item already has. */
function uniqueIds(items: readonly { id: string }[], ctx: z.RefinementCtx, path: readonly (string | number)[]): void {
  const seen = new Set<string>()
  for (const [i, item] of items.entries()) {
    if (seen.has(item.id))
      ctx.addIssue({ code: 'custom', message: `duplicate id "${item.id}"`, path: [...path, i, 'id'] })
    seen.add(item.id)
  }
}

export const pointSchema: z.ZodType<Point> = z.strictObject({ x: quantity('length'), y: quantity('length') })

/** Notes that groups and shots had: read, and dropped. */
interface WithNotes {
  notes?: unknown
}

/** A shot in a file: one of an earlier app may hold its own velocity. */
type StoredShot = Shot & Partial<Pick<Reading, 'velocity'>> & WithNotes

const storedShotSchema: z.ZodType<StoredShot> = z.strictObject({
  x: quantity('length'),
  y: quantity('length'),
  velocity: quantity('velocity', true).exactOptional(),
  excluded: z.boolean().exactOptional(),
  coldBore: z.boolean().exactOptional(),
  holeDiameter: quantity('length', true).exactOptional(),
  notes: z.unknown().optional(),
})

export const readingSchema: z.ZodType<Reading> = z.strictObject({
  velocity: quantity('velocity', true),
  excluded: z.boolean().exactOptional(),
  coldBore: z.boolean().exactOptional(),
})

export const stepSchema: z.ZodType<Step> = z.strictObject({ label: z.string(), value: z.number() })

/** Each length and the charge of a load. */
const loadSizes = {
  charge: quantity('mass', true).exactOptional(),
  overallLength: quantity('length', true).exactOptional(),
  baseToOgive: quantity('length', true).exactOptional(),
}

const isOneLength = ({ overallLength, baseToOgive }: Load) => overallLength === undefined || baseToOgive === undefined

const loadChangeSchema: z.ZodType<LoadChange> = z
  .strictObject(loadSizes)
  .refine((change) => Object.keys(change).length === 1, 'expected one value')

/** A group in a file, before what it no longer holds is dropped. */
type StoredGroup = Omit<Group, 'shots' | 'holeFromPhoto'> & { shots: StoredShot[]; holeFromPhoto?: unknown } & WithNotes

/** Wider than any shot leaves, m: a slug has less than 20 mm. */
const noHole = 0.03
/** Whether a hole read from a photo can be one; the file opens without it otherwise, as nobody has said it. */
const isHole = (size: unknown): size is Si<'length'> => typeof size === 'number' && size > 0 && size < noHole

/** `group` without notes on it and its shots, and with the velocities its shots hold moved to the front of its list, each with the flags of its shot, so the velocity statistics stay the same. */
function asKept({ notes: _, holeFromPhoto, ...group }: StoredGroup): Group {
  const moved = group.shots.flatMap(({ velocity, excluded, coldBore }): Reading[] =>
    velocity === undefined ? [] : [{ velocity, ...(excluded && { excluded }), ...(coldBore && { coldBore }) }],
  )
  return {
    ...group,
    shots: group.shots.map(({ velocity: _velocity, notes: _notes, ...shot }) => shot),
    ...(isHole(holeFromPhoto) && { holeFromPhoto }),
    ...(moved.length > 0 && { velocities: [...moved, ...(group.velocities ?? [])] }),
  }
}

export const groupSchema: z.ZodType<Group> = z
  .strictObject({
    id,
    name: z.string(),
    faceId: id.exactOptional(),
    suggestedFaceId: id.exactOptional(),
    disciplineId: id.exactOptional(),
    cartridgeId: id.exactOptional(),
    weaponId: id.exactOptional(),
    ammunitionId: id.exactOptional(),
    lot: z.string().exactOptional(),
    loadChange: loadChangeSchema.exactOptional(),
    distance: quantity('length', true).exactOptional(),
    position: z.string().exactOptional(),
    rest: z.string().exactOptional(),
    leftOpen: z.array(z.enum(setupKeys)).exactOptional(),
    aim: pointSchema,
    step: stepSchema.exactOptional(),
    shots: z.array(storedShotSchema),
    holeFromPhoto: z.unknown().optional(),
    misses: z.int('expected a whole number').positive('expected at least 1').exactOptional(),
    velocities: z.array(readingSchema).exactOptional(),
    notes: z.unknown().optional(),
  })
  .transform(asKept)

export const conditionsSchema: z.ZodType<Conditions> = z.strictObject({
  temperature: quantity('temperature', true).exactOptional(),
  wind: z.string().exactOptional(),
  light: z.string().exactOptional(),
})

export const sessionSchema: z.ZodType<Session> = z
  .strictObject({
    id,
    name: z.string().exactOptional(),
    date: z.iso.date('expected a date as YYYY-MM-DD'),
    place: z.string().exactOptional(),
    disciplineId: id.exactOptional(),
    test: z.enum(['ladder', 'ammunition']).exactOptional(),
    cartridgeId: id.exactOptional(),
    weaponId: id.exactOptional(),
    ammunitionId: id.exactOptional(),
    lot: z.string().exactOptional(),
    distance: quantity('length', true).exactOptional(),
    position: z.string().exactOptional(),
    rest: z.string().exactOptional(),
    conditions: conditionsSchema.exactOptional(),
    notes: z.string().exactOptional(),
    groups: z.array(groupSchema),
  })
  .superRefine((session, ctx) => uniqueIds(session.groups, ctx, ['groups']))

const faceSize = z.custom<Si<'length'>>(
  (value) => typeof value === 'number' && value > 0 && value <= maxFaceSize,
  `expected a length over 0 and up to ${maxFaceSize} m`,
)

const ownRingSchema: z.ZodType<OwnRing> = z.strictObject({
  value: z.number().positive(),
  diameter: faceSize,
  white: z.literal(true).exactOptional(),
})

export const ownFaceSchema: z.ZodType<OwnFace> = z
  .strictObject({
    id,
    name: z.string().min(1, 'expected a name'),
    rings: z.array(ownRingSchema).min(1, 'expected at least one ring'),
    innerTen: faceSize.exactOptional(),
    blackDiameter: faceSize,
    paper: z.strictObject({ width: faceSize, height: faceSize }).exactOptional(),
    retired: z.strictObject({ next: id.exactOptional() }).exactOptional(),
  })
  .superRefine(({ rings, innerTen, blackDiameter, paper }, ctx) => {
    for (const [i, ring] of rings.entries()) {
      const outer = rings[i - 1]
      if (outer && (ring.diameter >= outer.diameter || ring.value <= outer.value))
        ctx.addIssue({ code: 'custom', message: 'expected a smaller ring of a higher value', path: ['rings', i] })
    }
    const innermost = rings.at(-1)
    if (innerTen !== undefined && innermost && innerTen >= innermost.diameter)
      ctx.addIssue({ code: 'custom', message: 'expected it inside the innermost ring', path: ['innerTen'] })
    // hits beside the sheet score nothing
    if (paper && Math.min(paper.width, paper.height) < blackDiameter)
      ctx.addIssue({ code: 'custom', message: 'expected a sheet no smaller than the black', path: ['paper'] })
  })

const day = z.iso.date('expected a date as YYYY-MM-DD')
const count = (least: number) => z.int('expected a whole number').min(least, `expected at least ${least}`)

const datedSchemas = {
  click: quantity('angle', true),
  clickAcross: quantity('angle', true),
  optic: z.string(),
  barrelLength: quantity('length', true),
  twist: quantity('length', true),
  otherShots: z.strictObject({ count: count(0), date: day }),
  triggerPull: quantity('mass', true),
  muzzle: z.string(),
} satisfies { [K in DatedKey]: z.ZodType<NonNullable<OwnWeapon[K]>> }

const wasSchema: z.ZodType<DatedValues> = z.strictObject({
  click: datedSchemas.click.nullable().exactOptional(),
  clickAcross: datedSchemas.clickAcross.nullable().exactOptional(),
  optic: datedSchemas.optic.nullable().exactOptional(),
  barrelLength: datedSchemas.barrelLength.nullable().exactOptional(),
  twist: datedSchemas.twist.nullable().exactOptional(),
  otherShots: datedSchemas.otherShots.nullable().exactOptional(),
  triggerPull: datedSchemas.triggerPull.nullable().exactOptional(),
  muzzle: datedSchemas.muzzle.nullable().exactOptional(),
})

const weaponChangeSchema: z.ZodType<WeaponChange> = z.strictObject({
  id,
  date: day,
  note: z.string().exactOptional(),
  parts: z.array(z.enum(weaponParts)),
  was: wasSchema,
  counts: z.enum(['before', 'after']).exactOptional(),
})

export const ownWeaponSchema: z.ZodType<OwnWeapon> = z
  .strictObject({
    id,
    name: z.string().min(1, 'expected a name'),
    cartridgeId: id.exactOptional(),
    notes: z.string().exactOptional(),
    click: datedSchemas.click.exactOptional(),
    clickAcross: datedSchemas.clickAcross.exactOptional(),
    optic: datedSchemas.optic.exactOptional(),
    barrelLength: datedSchemas.barrelLength.exactOptional(),
    twist: datedSchemas.twist.exactOptional(),
    otherShots: datedSchemas.otherShots.exactOptional(),
    triggerPull: datedSchemas.triggerPull.exactOptional(),
    zeroDistance: quantity('length', true).exactOptional(),
    muzzle: datedSchemas.muzzle.exactOptional(),
    variant: z.string().exactOptional(),
    changes: z.array(weaponChangeSchema).exactOptional(),
    retired: z.literal(true).exactOptional(),
  })
  .superRefine((weapon, ctx) => uniqueIds(weapon.changes ?? [], ctx, ['changes']))

const batchSchema: z.ZodType<Batch> = z.strictObject({
  lot: z.string().min(1, 'expected a name'),
  loadedOn: day.exactOptional(),
  loaded: count(1).exactOptional(),
  powderLot: z.string().exactOptional(),
  bulletLot: z.string().exactOptional(),
  primerLot: z.string().exactOptional(),
  caseFirings: count(1).exactOptional(),
  annealed: z.literal(true).exactOptional(),
})

export const ownAmmunitionSchema: z.ZodType<OwnAmmunition> = z.strictObject({
  id,
  name: z.string().min(1, 'expected a name'),
  kind: z.enum(ammunitionKinds),
  cartridgeId: id.exactOptional(),
  bullet: z.string().exactOptional(),
  bulletWeight: quantity('mass', true).exactOptional(),
  bulletDiameter: quantity('length', true).exactOptional(),
  bulletForm: z.string().exactOptional(),
  headSize: quantity('length', true).exactOptional(),
  lot: z.string().exactOptional(),
  notes: z.string().exactOptional(),
  load: z
    .strictObject({
      powder: z.string().exactOptional(),
      ...loadSizes,
      primer: z.string().exactOptional(),
      case: z.string().exactOptional(),
      caseLength: quantity('length', true).exactOptional(),
      crimp: z.string().exactOptional(),
      neckTension: z.string().exactOptional(),
    })
    .refine(isOneLength, 'expected one of the two lengths')
    .exactOptional(),
  batches: z.array(batchSchema).exactOptional(),
  retired: z.literal(true).exactOptional(),
})

const ownStageSchema: z.ZodType<OwnStage> = z.strictObject({
  name: z.string().min(1, 'expected a name').exactOptional(),
  faceId: id,
  distance: z.custom<Si<'length'>>(
    (value) => typeof value === 'number' && value > 0 && value <= maxStageDistance,
    `expected a distance over 0 and up to ${maxStageDistance} m`,
  ),
  shots: z.int('expected a whole number').min(1, 'expected at least 1').max(maxStageShots),
  eventId: id.exactOptional(),
  alsoScoredAs: id.exactOptional(),
})

export const ownDisciplineSchema: z.ZodType<OwnDiscipline> = z
  .strictObject({
    id,
    name: z.string().min(1, 'expected a name'),
    stages: z.array(ownStageSchema).min(1, 'expected at least one stage').max(maxStages),
    tenths: z.literal(true).exactOptional(),
    best: z.int('expected a whole number').min(1, 'expected at least 1').exactOptional(),
    retired: z.literal(true).exactOptional(),
  })
  .superRefine(({ stages, best }, ctx) => {
    if (best !== undefined && best >= stages.reduce((n, s) => n + s.shots, 0))
      ctx.addIssue({ code: 'custom', message: 'expected fewer than all shots', path: ['best'] })
    if (stages.filter((s) => s.alsoScoredAs !== undefined).length > 1)
      ctx.addIssue({ code: 'custom', message: 'expected at most one that counts twice', path: ['stages'] })
  })

/** An id for `entry` that the same one always gets, as a file may be read again, and no other: FNV-1a of 128 bits, as with 32 two lots got the same one. */
function ownIdFor(entry: OwnAmmunition): string {
  let hash = 0x6c62272e07bb014262b821756295c58dn
  for (const c of JSON.stringify(entry))
    hash = BigInt.asUintN(128, (hash ^ BigInt(c.codePointAt(0) ?? 0)) * 0x1000000000000000000013bn)
  return `own-${entry.id}-${hash.toString(36)}`
}

/** `file` with its ammunition of the list `retired`: an app that does not know the list drops that, and offers the entry as one of the user's own. One that got a lot or a note there is one, under an id of its own, with all that was shot with it. */
function withListedSettled(file: ShotbookFile): ShotbookFile {
  const listed = (file.ammunition ?? []).filter((a) => isListedId(a.id) && !a.retired)
  if (listed.length === 0) return file
  const ids = new Map(listed.flatMap((a) => (a.lot || a.notes ? [[a.id, ownIdFor(a)] as const] : [])))
  const known = new Set(file.ammunition?.map((a) => a.id))
  const settled = (a: OwnAmmunition): OwnAmmunition[] => {
    if (!listed.includes(a)) return [a]
    const ownId = ids.get(a.id)
    if (ownId === undefined) return [{ ...a, retired: true }]
    // there already where that app has joined two files
    return known.has(ownId) ? [] : [{ ...a, id: ownId }]
  }
  const moved = <T extends Group | Session>(item: T): T => {
    const ammunitionId = ids.get(item.ammunitionId ?? '')
    return ammunitionId === undefined ? item : { ...item, ammunitionId }
  }
  return {
    ...file,
    ammunition: (file.ammunition ?? []).flatMap(settled),
    sessions: file.sessions.map((s) => ({ ...moved(s), groups: s.groups.map(moved) })),
  }
}

/** `file` without the weapon or the ammunition of a session or a group that is none of its own, which names nothing, and without a lot beside bought ammunition of the user's own: only another program writes one. */
function withKnownOwn(file: ShotbookFile): ShotbookFile {
  const own = { weaponId: file.weapons, ammunitionId: file.ammunition }
  const withLots = new Set(file.ammunition?.flatMap((a) => (a.kind === 'load' || isListedId(a.id) ? [a.id] : [])))
  const checked = <T extends Group | Session>(item: T): T => {
    const unknown = (['weaponId', 'ammunitionId'] as const).filter(
      (key) => item[key] !== undefined && !own[key]?.some((o) => o.id === item[key]),
    )
    const isLotKnown = item.lot === undefined || withLots.has(item.ammunitionId ?? '')
    if (unknown.length === 0 && isLotKnown) return item
    const { lot, ...rest } = withSetup(item, Object.fromEntries(unknown.map((key) => [key, undefined])))
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the optional `lot` may be left out
    return (lot === undefined || !isLotKnown ? rest : { ...rest, lot }) as T
  }
  return { ...file, sessions: file.sessions.map((s) => ({ ...checked(s), groups: s.groups.map(checked) })) }
}

export const shotbookFileSchema: z.ZodType<ShotbookFile> = z
  .strictObject({
    format: z.literal('shotbook', 'expected format "shotbook"'),
    version: z.literal(fileVersion, `expected version ${fileVersion}`),
    sessions: z.array(sessionSchema),
    faces: z.array(ownFaceSchema).exactOptional(),
    weapons: z.array(ownWeaponSchema).exactOptional(),
    ammunition: z.array(ownAmmunitionSchema).exactOptional(),
    disciplines: z.array(ownDisciplineSchema).exactOptional(),
  })
  .superRefine((file, ctx) => {
    uniqueIds(file.sessions, ctx, ['sessions'])
    uniqueIds(file.faces ?? [], ctx, ['faces'])
    uniqueIds(file.weapons ?? [], ctx, ['weapons'])
    uniqueIds(file.ammunition ?? [], ctx, ['ammunition'])
    uniqueIds(file.disciplines ?? [], ctx, ['disciplines'])
  })
  .transform((file) => withKnownOwn(withListedSettled(file)))
