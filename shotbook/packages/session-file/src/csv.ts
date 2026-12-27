import { decimalMark, plainNumber, type Quantity, type UnitSystem } from '@rangefoundry/locale-format'
import { type Group, type Reading, type Session, type Shot, sessionName } from '@rangefoundry/session-model'

/**
 * A text cell. One that starts like a formula gets a leading apostrophe, so a spreadsheet shows it as text
 * (https://owasp.org/www-community/attacks/CSV_Injection), and so does each part of it that a spreadsheet which
 * separates by the other mark, comma or semicolon, would take for a cell; then it is quoted when it holds either or a quote.
 */
export function csvText(value: string | undefined): string {
  if (value === undefined) return ''
  const safe = value.replaceAll(/^(?=[=+\-@＝＋－＠\t\r\n])|(?<=[,;\n])(?=[=+\-@＝＋－＠])/g, "'")
  return /[",;\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

// numbers and flags come from the validated model, never from text, so a minus sign stays a number;
// 6 significant digits are finer than any shot is measured (0.01 ft/s, 0.00001 in) and drop the conversion noise
const csvNumber = (value: number | undefined, language: string) =>
  value === undefined ? '' : plainNumber(Number(value.toPrecision(6)), language)

/** What the shots of a group were fired with, as far as it is known. */
export interface ShotWith {
  cartridgeId?: string | undefined
  faceId?: string | undefined
  /** m */
  distance?: number | undefined
  weaponId?: string | undefined
}

interface Named {
  id: string
  name: string
}

export interface ShotsCsvOptions {
  /** The display units, such as `presetUnits('us')`. */
  units: UnitSystem
  /** The language of the app: one with a decimal comma gets decimal commas, and semicolons between the cells. */
  language: string
  /** The one place that says what a group was shot with; what nobody confirmed is left out, and its cell stays empty. */
  setupOf: (session: Session, group: Group) => ShotWith
  /** The bull a shot of a group belongs to, by its number where there are several, whether it is for sighting shots, and the place on it, m, as `shotPlace` of `@rangefoundry/session-stats` gives it; undefined while nobody has confirmed the sheet of several bulls: its cells stay empty. */
  placeOf: (group: Group, shot: Shot) => { bull?: number; sighter: boolean; x: number; y: number } | undefined
  cartridges: readonly Named[]
  faces: readonly Named[]
  /** The user's own. */
  weapons: readonly Named[]
}

/** The name of the record `id`, or the id where the catalogue has none. */
const nameOf = (records: readonly Named[], id: string | undefined) =>
  csvText(records.find((r) => r.id === id)?.name ?? id)

const headerOf = ({ range, length, velocity }: UnitSystem, hasStep: boolean): string[] => [
  'session',
  'date',
  'place',
  'group',
  `distance (${range.symbol})`,
  ...(hasStep ? ['step', 'step value'] : []),
  'kind',
  'number',
  `x (${length.symbol})`,
  `y (${length.symbol})`,
  `velocity (${velocity.symbol})`,
  'excluded',
  'cold bore',
  `hole diameter (${length.symbol})`,
  // from here on in the order they were added: a reader that counts the columns finds each where it was
  'session name',
  'cartridge',
  'target face',
  'bull',
  'sighter',
  `x from bull (${length.symbol})`,
  `y from bull (${length.symbol})`,
  'weapon',
]

/** The rows of `group`: its shots, those that missed the paper, then its velocities; `hasStep`: with the two cells of its step. */
function rowsOf(session: Session, group: Group, hasStep: boolean, options: ShotsCsvOptions): string[][] {
  const { units, language, setupOf, placeOf, cartridges, faces, weapons } = options
  const number = (value: number | undefined) => csvNumber(value, language)
  const inUnit = (q: Quantity, si: number | undefined) => number(si === undefined ? si : units[q].fromSi(si))
  const { cartridgeId, faceId, distance, weaponId } = setupOf(session, group)
  const row = (kind: 'shot' | 'miss' | 'velocity', entry: Partial<Shot & Reading>, i: number, onBull: string[]) => [
    csvText(session.id),
    csvText(session.date),
    csvText(session.place),
    csvText(group.name),
    inUnit('range', distance),
    ...(hasStep ? [csvText(group.step?.label), number(group.step?.value)] : []),
    kind,
    String(i + 1),
    inUnit('length', entry.x),
    inUnit('length', entry.y),
    inUnit('velocity', entry.velocity),
    String(entry.excluded ?? false),
    String(entry.coldBore ?? false),
    inUnit('length', entry.holeDiameter),
    csvText(sessionName(session)),
    nameOf(cartridges, cartridgeId),
    nameOf(faces, faceId),
    ...onBull,
    nameOf(weapons, weaponId),
  ]
  const shots = group.shots.map((shot, i) => {
    const at = placeOf(group, shot)
    const onBull = [number(at?.bull), at ? String(at.sighter) : '', inUnit('length', at?.x), inUnit('length', at?.y)]
    return row('shot', shot, i, onBull)
  })
  const nowhere = ['', '', '', '']
  const misses = Array.from({ length: group.misses ?? 0 }, (_, i) => row('miss', {}, i, nowhere))
  return [...shots, ...misses, ...(group.velocities ?? []).map((reading, i) => row('velocity', reading, i, nowhere))]
}

/**
 * One row per shot of `sessions`, then one per shot that missed the paper and one per velocity, each kind numbered from 1 in its group, as nobody knows which
 * velocity belongs to which hole; each unit is named in its column header; lines end in CRLF (RFC 4180), and a
 * byte-order mark at the start tells a spreadsheet that the text is UTF-8. A spreadsheet set to a country with a decimal
 * comma parts cells at semicolons, so the separator goes with the decimal mark. The columns of the step are there only
 * when a group of an older file has one, that of the weapon only when a group has one.
 */
export function shotsCsv(sessions: readonly Session[], options: ShotsCsvOptions): string {
  const separator = decimalMark(options.language) === ',' ? ';' : ','
  const hasStep = sessions.some((s) => s.groups.some((g) => g.step))
  const hasWeapon = sessions.some((s) => s.groups.some((g) => options.setupOf(s, g).weaponId !== undefined))
  const rows = sessions.flatMap((s) => s.groups.flatMap((g) => rowsOf(s, g, hasStep, options)))
  // that of the weapon is the last one
  const cells = [headerOf(options.units, hasStep), ...rows].map((row) => (hasWeapon ? row : row.slice(0, -1)))
  return `\uFEFF${cells.map((row) => `${row.join(separator)}\r\n`).join('')}`
}
