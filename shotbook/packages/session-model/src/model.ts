import type { Si } from '@rangefoundry/units'
import { z } from 'zod'
import { fileVersion } from './empty.ts'
import { maxFaceSize, maxStageDistance, maxStageShots, maxStages } from './limits.ts'
import { type SetupKey, setupKeys, withSetup } from './setup.ts'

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
  distance?: Si<'length'>
  /** The values left open on purpose: cleared, or missing in a group of an older app. They are not offered. */
  leftOpen?: SetupKey[]
  aim: Point
  step?: Step
  shots: Shot[]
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

/** One visit to the range. Its discipline, cartridge, weapon and distance are what the app suggests for its groups, never what a group was shot with. */
export interface Session {
  id: string
  /** What the user calls it; without one, its date stands for it. */
  name?: string
  /** Day of the session, YYYY-MM-DD. */
  date: string
  place?: string
  /** A discipline of the catalogue, or one of the file's own `disciplines`. */
  disciplineId?: string
  /** A cartridge of the catalogue. */
  cartridgeId?: string
  /** One of the file's own `weapons`. */
  weaponId?: string
  distance?: Si<'length'>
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

/** A weapon the user entered. */
export interface OwnWeapon {
  id: string
  name: string
  /** A cartridge of the catalogue: the one it fires. */
  cartridgeId?: string
  notes?: string
  /** The angle one click of its sight moves the hits by. */
  click?: Si<'angle'>
  /** Deleted: kept for the groups shot with it, and no longer offered. */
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
  /** The user's own disciplines. */
  disciplines?: OwnDiscipline[]
}

const siUnits = { length: 'm', velocity: 'm/s', temperature: 'K', angle: 'rad' } as const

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

/** `group` without notes on it and its shots, and with the velocities its shots hold moved to the front of its list, each with the flags of its shot, so the velocity statistics stay the same. */
function asKept({ notes: _, ...group }: Omit<Group, 'shots'> & { shots: StoredShot[] } & WithNotes): Group {
  const moved = group.shots.flatMap(({ velocity, excluded, coldBore }): Reading[] =>
    velocity === undefined ? [] : [{ velocity, ...(excluded && { excluded }), ...(coldBore && { coldBore }) }],
  )
  return {
    ...group,
    shots: group.shots.map(({ velocity: _velocity, notes: _notes, ...shot }) => shot),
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
    distance: quantity('length', true).exactOptional(),
    leftOpen: z.array(z.enum(setupKeys)).exactOptional(),
    aim: pointSchema,
    step: stepSchema.exactOptional(),
    shots: z.array(storedShotSchema),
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
    cartridgeId: id.exactOptional(),
    weaponId: id.exactOptional(),
    distance: quantity('length', true).exactOptional(),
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

export const ownWeaponSchema: z.ZodType<OwnWeapon> = z.strictObject({
  id,
  name: z.string().min(1, 'expected a name'),
  cartridgeId: id.exactOptional(),
  notes: z.string().exactOptional(),
  click: quantity('angle', true).exactOptional(),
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

/** `file` without the weapon of a session or a group that is none of its own: it names nothing, and only another program writes one. */
function withKnownWeapons(file: ShotbookFile): ShotbookFile {
  const known = new Set(file.weapons?.map((w) => w.id))
  const checked = <T extends Group | Session>(item: T): T =>
    item.weaponId === undefined || known.has(item.weaponId) ? item : withSetup(item, { weaponId: undefined })
  return { ...file, sessions: file.sessions.map((s) => ({ ...checked(s), groups: s.groups.map(checked) })) }
}

export const shotbookFileSchema: z.ZodType<ShotbookFile> = z
  .strictObject({
    format: z.literal('shotbook', 'expected format "shotbook"'),
    version: z.literal(fileVersion, `expected version ${fileVersion}`),
    sessions: z.array(sessionSchema),
    faces: z.array(ownFaceSchema).exactOptional(),
    weapons: z.array(ownWeaponSchema).exactOptional(),
    disciplines: z.array(ownDisciplineSchema).exactOptional(),
  })
  .superRefine((file, ctx) => {
    uniqueIds(file.sessions, ctx, ['sessions'])
    uniqueIds(file.faces ?? [], ctx, ['faces'])
    uniqueIds(file.weapons ?? [], ctx, ['weapons'])
    uniqueIds(file.disciplines ?? [], ctx, ['disciplines'])
  })
  .transform(withKnownWeapons)
