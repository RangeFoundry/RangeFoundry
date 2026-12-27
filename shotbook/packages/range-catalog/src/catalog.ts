import { z } from 'zod'

/** A length in mm, the unit of the records. */
export interface Length {
  value: number
}

/** `air` is the pellet of an air gun, which has a diameter but no case. */
export type CartridgeKind = 'rifle' | 'handgun' | 'rimfire' | 'shot' | 'air'

/** Where the sizes of a cartridge come from that C.I.P. does not list. */
export interface CartridgeOrigin {
  /** `saami`: the American standard; `maker`: one maker's cartridge; `wildcat`: made from the case of another, without a standard. */
  by: 'saami' | 'maker' | 'wildcat'
  /** What they were read from where no standard gives them: a drawing of the case, one of the chamber, or only the few figures its maker states. */
  from?: 'case' | 'chamber' | 'figures'
  /** The symbols of the sizes that no source gives: worked out, or taken from the parent or a like cartridge. */
  estimates?: string[]
}

/** The dimensions of a case by the symbols of the C.I.P. sheets; L3, L6 and G1 (a shotshell's l) are fields of the cartridge. */
export interface CartridgeSheet {
  /** The table of the sheet: I to V and VIII to X for rifles, handguns and rimfire, VII for shotshells, XI for caseless cartridges. */
  table: string
  /** Lengths in mm, angles in degrees. */
  values: Record<string, number>
  /** The case lengths l of a shotshell sold in several, mm by name. */
  lengths?: Record<string, number>
  /** The points of a curved shoulder on each side, where the sheet lists them: length from the head and diameter, mm. */
  shoulder?: Record<'cartridge' | 'chamber', [length: number, diameter: number][]>
  /** The front is closed or crimped past the case length, such as a shot cartridge's. */
  closedFront?: true
}

/** A cartridge or an air gun pellet; every length runs from the head face. */
export interface Cartridge {
  id: string
  name: string
  /** Other names and spellings; also those of a round fired from the same chamber, such as 5,56 x 45 for 223 Rem. */
  aliases?: string[]
  /** By the table of its sheet, or set by hand where that table mixes kinds; none where unknown. */
  kind?: CartridgeKind
  /** None on a cartridge of C.I.P. */
  origin?: CartridgeOrigin
  /** How common it is: 1 at most ranges, 2 often seen or in a calibre class disciplines name. */
  common?: 1 | 2
  bulletDiameter?: Length
  caseLength?: Length
  /** Maximum length of the loaded cartridge. */
  overallLength?: Length
  /** The dimensions its drawing needs. */
  sheet?: CartridgeSheet
}

/** A ring of a face, outer to inner; `height` for an oval, a stadium, a rectangle (`square` with a height) or an `arch`: a rectangle whose top is a half circle over its whole width. */
export interface FaceRing {
  value: number
  diameter: Length
  height?: Length
  shape?: 'circle' | 'square' | 'stadium' | 'arch'
  fill?: 'black' | 'white' | 'green'
  line?: 'white' | 'green'
  /** Counts only where the hole covers it whole, whatever the event says. */
  rule?: 'cover'
}

/** An event shot on a face: the gauge that scores it and how a hole counts. */
export interface FaceEvent {
  id: string
  name: string
  federation?: string
  distance: Length
  scoring: 'touch' | 'centre' | 'outward'
  gauge?: Length
}

/** A scoring centre of a sheet with several, from the sheet centre (x right, y up); from one of the bulls on a face without `paper` or whose `paper` has its middle elsewhere, whose saved shots count from that bull. */
export interface FaceBull {
  x: Length
  y: Length
  zone?: string
  /** For sighting shots, which do not count. */
  sighter?: true
}

/** A printed shape that scores nothing, such as an aiming mark: a disc, or a rectangle; `x` and `y` are its centre from the point shots count from (x right, y up). */
export interface FaceMark {
  x: Length
  y: Length
  width: Length
  height?: Length
  /** A `triangle` stands on its point. */
  shape?: 'square' | 'stadium' | 'triangle'
  fill: 'black' | 'white' | 'green'
}

export interface TargetFace {
  id: string
  name: string
  /** What the rule book of a national federation calls it, by language code; README.md lists the books. */
  names?: Record<string, string>
  /** Names in other languages, as a federation's events use them. */
  aliases?: string[]
  federation: string
  /** None where the rule book draws the rings but does not give their sizes: such a face has no score. */
  rings: FaceRing[]
  /** Without a `rule` it is read as the event reads the rings. */
  innerTen?: { diameter: Length; height?: Length; rule?: 'touch' | 'cover'; fill?: 'white' }
  /** 0 on a face without a black. */
  blackDiameter: Length
  blackHeight?: Length
  /** A rectangle; without it the black is an oval, or a stadium like the rings. */
  blackShape?: 'square'
  /** The centre of the black above that of the rings; negative below. */
  blackY?: Length
  /** Tenths can be worked out on it; whether they count is for the discipline to say (`tenths`). */
  decimal?: boolean
  /** Ring numbers printed on the face. */
  numerals?: boolean
  /** False: the photo search skips the face, which it cannot tell from another. */
  photoSearch?: boolean
  bulls?: FaceBull[]
  /** Painted after the bulls. */
  marks?: FaceMark[]
  /** The most shots the rule book allows on one of the bulls, sighting shots apart; only where it states a number for the sheet. */
  shotsPerBull?: number
  /** The sheet has several targets, but the rules do not say where: the face is one of them, without `paper`. */
  oneOfSeveral?: true
  /** The sheet; `x` and `y` are its middle where the bulls do not count from it, default 0. */
  paper?: { format?: 'A3' | 'A4' | 'A5' | 'other'; width: Length; height: Length; x?: Length; y?: Length }
  events: FaceEvent[]
}

/** Sighting shots allowed: a count, or no limit. */
export type Sighters = number | 'unlimited'

/** A face a discipline is shot on, in one stage where it has several. */
export interface DisciplineTarget {
  faceId: string
  /** None in a discipline of the user's own that says nothing of how a hole counts. */
  eventId?: string
  /** Stated only in a discipline of the user's own; else it is that of the event. */
  distance?: Length
  stage?: string
  shots?: number
  /** The discipline that this stage is scored in as well, on request of the shooter: BDS handbook K 3.09 and L 7.08 (30 June 2026) and P 3.02.2.2 (30 August 2023), BKV rules H.1.3.09 (7 December 2021). */
  alsoScoredAs?: string
  /** Targets with another number are another way to shoot the same match, by its distance or the class of the gun, or a part with its own result: a score is that of the targets of one number. */
  choice?: number
  seriesShots?: number
  sighters?: Sighters
}

export interface Discipline {
  id: string
  name: string
  federation: string
  /** The federation's own number of the discipline. */
  number?: string
  /** What it is shot with, where the rules or its name say so. */
  firearm?: 'rifle' | 'pistol'
  /** `unit` is how the rule book states it. */
  distance: Length & { unit: 'm' | 'yd' | 'm/yd' }
  seriesShots?: number
  sighters?: Sighters
  /** Its rule book counts tenths. Without it whole rings count, also where the book does not settle it. */
  tenths?: true
  /** How many shots count where not all do, the best ones: ten of the 13 of a muzzle-loading match of the MLAIC. */
  best?: number
  targets: DisciplineTarget[]
  /** Targets this catalogue named before it was corrected. Nothing offers them: a saved group on one keeps its event and its score. */
  earlier?: (Pick<DisciplineTarget, 'faceId' | 'eventId'> & {
    /** The face of `targets` whose stage its shots count for: the user has edited their own face since. */
    now?: string
  })[]
  /** No picker offers it, as entries of their own stand for what it brings together: a session that has it keeps it. */
  hidden?: true
}

export interface Federation {
  id: string
  name: string
  abbreviation: string
  /** ISO 3166 code of its country, or `international`. */
  country: string
  /** Whether it is a member of the ISSF; README.md names the list. */
  issf?: true
  /** Its official website; none where none was found. */
  website?: string
  /** The official page or document with its current rules; none where none was found. */
  rules?: string
}

/** Bounds in mm, both included. */
export interface Range {
  min?: number
  max?: number
}

/** Cartridges by id, or all of a kind within the bounds. */
export type CartridgeSelector =
  { cartridges: string[] } | { kind: CartridgeKind; bullet?: Range; case?: Range; except?: string[] }

/** What the rules ask for besides the calibre, which a cartridge alone does not tell: `original` only the original calibre of the gun, `converted` that or a permitted conversion, `gun` only certain guns, `action` some calibres only in certain actions, `class` each class has its own calibres, `power` a limit of power, `bullet` a limit for the bullet. */
const ruleConditions = ['original', 'converted', 'gun', 'action', 'class', 'power', 'bullet'] as const
export type RuleCondition = (typeof ruleConditions)[number]

/** Which cartridges a rule lets in by their size alone, where not all: `factory` no wildcat, also where the rules ask for guns made in series, `listed` only what SAAMI or C.I.P. lists, `cip` only what C.I.P. lists. `unread`: nobody has read what the book says on cases, so what C.I.P. does not list is never called allowed. */
const ruleCases = ['factory', 'listed', 'cip', 'unread'] as const

/** The calibres disciplines are shot with. */
export interface CartridgeRule {
  disciplines: string[]
  /** The rule book and section. */
  rule: string
  /** The limit as the book states it, where one short text says it. */
  calibre?: string
  /** Empty where no cartridge is shot, only loose powder and ball. */
  any: CartridgeSelector[]
  conditions?: RuleCondition[]
  cases?: (typeof ruleCases)[number]
  /** Where the limit was read, with the date of the book: the federation's own, or the ISSF rules where its event follows them. Without it nobody has read it in the book that applies. */
  read?: { edition: string; date: string; page: string }
}

const id = z.string().min(1)
const text = z.string().min(1)
const secureUrl = z.url({ protocol: /^https$/ })
const count = z.int().nonnegative()
const length: z.ZodType<Length> = z.strictObject({ value: z.number().nonnegative() })
const offset: z.ZodType<Length> = z.strictObject({ value: z.number() })
const sighters: z.ZodType<Sighters> = z.union([count, z.literal('unlimited')])

const kind: z.ZodType<CartridgeKind> = z.enum(['rifle', 'handgun', 'rimfire', 'shot', 'air'])

export const cartridgeSchema: z.ZodType<Cartridge> = z.strictObject({
  id,
  name: text,
  aliases: z.array(text).min(1).exactOptional(),
  kind: kind.exactOptional(),
  origin: z
    .strictObject({
      by: z.enum(['saami', 'maker', 'wildcat']),
      from: z.enum(['case', 'chamber', 'figures']).exactOptional(),
      estimates: z.array(text).min(1).exactOptional(),
    })
    .exactOptional(),
  common: z.union([z.literal(1), z.literal(2)]).exactOptional(),
  bulletDiameter: length.exactOptional(),
  caseLength: length.exactOptional(),
  overallLength: length.exactOptional(),
  sheet: z
    .strictObject({
      table: text,
      values: z.record(text, z.number().nonnegative()),
      lengths: z.record(text, z.number().positive()).exactOptional(),
      shoulder: z
        .record(z.enum(['cartridge', 'chamber']), z.array(z.tuple([z.number().positive(), z.number().positive()])))
        .exactOptional(),
      closedFront: z.literal(true).exactOptional(),
    })
    .exactOptional(),
})

export const targetFaceSchema: z.ZodType<TargetFace> = z.strictObject({
  id,
  name: text,
  names: z.record(z.string().regex(/^[a-z]{2}$/), text).exactOptional(),
  aliases: z.array(text).min(1).exactOptional(),
  federation: id,
  rings: z.array(
    z.strictObject({
      value: z.number(),
      diameter: length,
      height: length.exactOptional(),
      shape: z.enum(['circle', 'square', 'stadium', 'arch']).exactOptional(),
      fill: z.enum(['black', 'white', 'green']).exactOptional(),
      line: z.enum(['white', 'green']).exactOptional(),
      rule: z.literal('cover').exactOptional(),
    }),
  ),
  innerTen: z
    .strictObject({
      diameter: length,
      height: length.exactOptional(),
      rule: z.enum(['touch', 'cover']).exactOptional(),
      fill: z.literal('white').exactOptional(),
    })
    .exactOptional(),
  blackDiameter: length,
  blackHeight: length.exactOptional(),
  blackShape: z.literal('square').exactOptional(),
  blackY: offset.exactOptional(),
  decimal: z.boolean().exactOptional(),
  numerals: z.boolean().exactOptional(),
  photoSearch: z.boolean().exactOptional(),
  bulls: z
    .array(
      z.strictObject({ x: offset, y: offset, zone: text.exactOptional(), sighter: z.literal(true).exactOptional() }),
    )
    .exactOptional(),
  marks: z
    .array(
      z.strictObject({
        x: offset,
        y: offset,
        width: length,
        height: length.exactOptional(),
        shape: z.enum(['square', 'stadium', 'triangle']).exactOptional(),
        fill: z.enum(['black', 'white', 'green']),
      }),
    )
    .min(1)
    .exactOptional(),
  shotsPerBull: count.exactOptional(),
  oneOfSeveral: z.literal(true).exactOptional(),
  paper: z
    .strictObject({
      format: z.enum(['A3', 'A4', 'A5', 'other']).exactOptional(),
      width: length,
      height: length,
      x: offset.exactOptional(),
      y: offset.exactOptional(),
    })
    .exactOptional(),
  events: z.array(
    z.strictObject({
      id,
      name: text,
      federation: id.exactOptional(),
      distance: length,
      scoring: z.enum(['touch', 'centre', 'outward']),
      gauge: length.exactOptional(),
    }),
  ),
})

export const disciplineSchema: z.ZodType<Discipline> = z.strictObject({
  id,
  name: text,
  federation: id,
  number: text.exactOptional(),
  firearm: z.enum(['rifle', 'pistol']).exactOptional(),
  distance: z.strictObject({ value: z.number().positive(), unit: z.enum(['m', 'yd', 'm/yd']) }),
  seriesShots: count.exactOptional(),
  sighters: sighters.exactOptional(),
  tenths: z.literal(true).exactOptional(),
  best: count.exactOptional(),
  targets: z.array(
    z.strictObject({
      faceId: id,
      eventId: id,
      stage: text.exactOptional(),
      alsoScoredAs: id.exactOptional(),
      choice: count.exactOptional(),
      shots: count.exactOptional(),
      seriesShots: count.exactOptional(),
      sighters: sighters.exactOptional(),
    }),
  ),
  earlier: z
    .array(z.strictObject({ faceId: id, eventId: id }))
    .min(1)
    .exactOptional(),
  hidden: z.literal(true).exactOptional(),
})

export const federationSchema: z.ZodType<Federation> = z.strictObject({
  id,
  name: text,
  abbreviation: text,
  country: z.union([z.literal('international'), z.string().regex(/^[A-Z]{2}$/)]),
  issf: z.literal(true).exactOptional(),
  website: secureUrl.exactOptional(),
  rules: secureUrl.exactOptional(),
})

const range: z.ZodType<Range> = z.strictObject({
  min: z.number().positive().exactOptional(),
  max: z.number().positive().exactOptional(),
})
const named = z.array(id).min(1)

export const cartridgeRuleSchema: z.ZodType<CartridgeRule> = z.strictObject({
  disciplines: named,
  rule: text,
  calibre: text.exactOptional(),
  any: z.array(
    z.union([
      z.strictObject({ cartridges: named }),
      z.strictObject({
        kind,
        bullet: range.exactOptional(),
        case: range.exactOptional(),
        except: named.exactOptional(),
      }),
    ]),
  ),
  conditions: z.array(z.enum(ruleConditions)).min(1).exactOptional(),
  cases: z.enum(ruleCases).exactOptional(),
  read: z.strictObject({ edition: text, date: z.string().regex(/^\d{4}(-\d\d){0,2}$/), page: text }).exactOptional(),
})
