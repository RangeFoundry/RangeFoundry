// Checked by hand: a schema library took most of the CPU time a first request has.

/** The most bytes of the marks as JSON. */
export const maxMarks: number = 64 * 1024
/** The photo's shortest and longest allowed side, px; the app scales a photo to the longest. */
const minSide = 64
const maxSide = 2000
/** The most entries of each list; a target has tens of holes, and each entry costs time to check. */
const most = 300

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** Whether `value` is an id or delete secret as `crypto.randomUUID()` makes it. */
export const isId = (value: unknown): value is string => typeof value === 'string' && uuid.test(value)

/** The most characters of the sender's name. */
export const maxName = 60
/** Control characters, line breaks, halves of a character, and invisible marks, those of text direction too; not the two joiners, which emoji and some scripts need. */
const notInName = /(?![\u200c\u200d])[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu
/** What shows nothing by itself; the last is the empty braille pattern. */
const unseen = /[\s\p{M}\p{Default_Ignorable_Code_Point}\u2800]/gu

/** The name to send for what the user typed; undefined when nothing of it can be seen. */
export function cleanName(typed: string): string | undefined {
  const name = typed.replaceAll(notInName, '').trim()
  return name.replaceAll(unseen, '') === '' ? undefined : name
}

type Check = (value: unknown) => boolean

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const number =
  (min: number, max: number): Check =>
  (value) =>
    typeof value === 'number' && value >= min && value <= max
const above0 =
  (max: number): Check =>
  (value) =>
    typeof value === 'number' && value > 0 && value <= max
const whole =
  (min: number, max: number): Check =>
  (value) =>
    Number.isInteger(value) && number(min, max)(value)
const text =
  (pattern: RegExp): Check =>
  (value) =>
    typeof value === 'string' && pattern.test(value)
const list =
  (entry: Check, min: number, max: number): Check =>
  (value) =>
    Array.isArray(value) && value.length >= min && value.length <= max && value.every((v) => entry(v))
const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined || check(value)

/** An object with the fields of `checks` and no other, so that nothing else gets stored. */
function fields(checks: Record<string, Check>): Check {
  const all = Object.entries(checks)
  return (value) =>
    isRecord(value) &&
    Object.keys(value).every((name) => Object.hasOwn(checks, name)) &&
    all.every(([name, check]) => check(value[name]))
}

const isFlag: Check = (value) => typeof value === 'boolean'

const isName: Check = (value) =>
  typeof value === 'string' && cleanName(value) === value && Array.from(value).length <= maxName

type Image = { width: number; height: number }

const side = whole(minSide, maxSide)
const imageFields = fields({ width: side, height: side })
const isImage = (value: unknown): value is Image => imageFields(value)

function marksOn(image: Image): Check {
  const position = { x_px: number(0, image.width), y_px: number(0, image.height) }
  const diameter = above0(maxSide)
  const marks = (min: number) => list(fields({ ...position, diameter_px: optional(diameter) }), min, most)
  const count = whole(0, 10_000)
  return fields({
    version: (value) => value === 1,
    appVersion: text(/^[\w.+-]{1,40}$/),
    image: isImage,
    /** The holes, as the user left them. */
    shots: marks(1),
    /** What the search had found; `leftOut` past the edge of the paper, so no mark unless the user asked for it. */
    proposals: list(
      fields({ ...position, diameter_px: diameter, confidence: number(0, 1), leftOut: optional(isFlag) }),
      0,
      most,
    ),
    /** Marks nobody confirmed. */
    unsure: marks(0),
    /** Areas whose holes the search could not count, with its estimate, which may be a fraction. */
    regions: list(fields({ outline: list(fields(position), 3, 50), holes: number(0, most) }), 0, 20),
    corrections: fields({ added: count, moved: count, deleted: count }),
    caliberMm: optional(above0(50)),
    /** The id of the target face. */
    target: optional(text(/^[\p{L}\p{N}-]{1,100}$/u)),
    /** Whether the user says that every hole has a mark. */
    allMarked: isFlag,
    /** The user says they took the photo and own the rights: without it nothing is taken. */
    ownPhoto: (value) => value === true,
    /** Whether the photo may be shown on the public photo page; training needs no yes to this. */
    publicOk: isFlag,
    /** The name the user gave, as typed: whoever shows it has to escape it. */
    submittedBy: optional(isName),
    /** Who the user gave the rights to, as the consent text named them. */
    rightsTo: (value) => typeof value === 'string' && value !== '',
    /** Which consent text the user saw, and in which language. */
    consentVersion: whole(1, 10_000),
    consentLanguage: text(/^[a-z]{2}$/),
  })
}

/** What readers of checked marks use of them. */
export interface CheckedMarks {
  image: Image
  /** The holes, as the user left them. */
  shots: { x_px: number; y_px: number; diameter_px?: number }[]
  /** The diameter of the bullet, mm. */
  caliberMm?: number
  /** The id of the target face. */
  target?: string
  publicOk: boolean
  submittedBy?: string
  rightsTo: string
}

/** Whether `value` is the marks of a photo, all in its px. */
export const isMarks = (value: unknown): value is CheckedMarks =>
  isRecord(value) && isImage(value['image']) && marksOn(value['image'])(value)
