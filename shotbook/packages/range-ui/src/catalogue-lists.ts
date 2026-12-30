/** What the list of each kind of catalogue record filters, sorts and says, in the language and the units of the user. */

import {
  bandOf,
  type Cartridge,
  type CartridgeRule,
  compareBands,
  compareCartridgeNames,
  compareDisciplines,
  compareFederations,
  compareNames,
  compareTargetFaces,
  type Discipline,
  type DisciplineFit,
  disciplineChoice,
  distancesOf,
  type Facet,
  type Federation,
  faceChoice,
  faceFederations,
  faceWidth,
  findById,
  ignitionOf,
  isOwnDiscipline,
  namesBefore,
  ownFederation,
  ringShapes,
  scoringOf,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { colon, type Display, shown, shownTo } from './format.ts'
import type { Listed, ListKind } from './RecordList.tsx'

/** The records that refer to each other. */
export interface Catalogue {
  faces: readonly TargetFace[]
  disciplines: readonly Discipline[]
  federations: readonly Federation[]
}

/** mm; the calibres people tell apart. */
const bulletBands = [5, 6, 7, 8, 9, 10, 12]
/** mm; from an air rifle face to a long range one. */
const widthBands = [50, 100, 200, 500, 1000]

const optional = <V>(value: V | undefined): V[] => (value === undefined ? [] : [value])

/** The texts of a filter with few values. */
const named = (texts: Readonly<Record<string, string>>) => (value: string) => texts[value] ?? value

/** The value of a row whose record states none: its own option, so that no row vanishes without a word. */
const none = 'none'
const given = (values: readonly string[]) => (values.length > 0 ? values : [none])

/** A filter over what some records do not state: those come last as "Not stated". */
function stated<T>(t: Translate, facet: Facet<T>): Facet<T> {
  const text = (v: string) => (v === none ? t('library.notStated') : (facet.text?.(v) ?? v))
  const order = facet.order ?? ((a, b) => compareNames(text(a), text(b)))
  return {
    ...facet,
    values: (row) => given(facet.values(row)),
    text,
    order: (a, b) => Number(a === none) - Number(b === none) || order(a, b),
  }
}

/** The names of countries by their code in the language of `t`. */
export function countryNames(t: Translate): (code: string) => string {
  const names = new Intl.DisplayNames([t.language], { type: 'region' })
  return (code) => (code === 'international' ? t('library.country.international') : (names.of(code) ?? code))
}

/** The short name of a federation. */
export const federationText = (federations: readonly Federation[], id: string): string =>
  findById(federations, id)?.abbreviation ?? id

/** Whose a discipline is: the short name of its federation, or that it is the user's own. */
export const ownerText = (federations: readonly Federation[], id: string, t: Translate): string =>
  id === ownFederation ? t('discipline.own') : federationText(federations, id)

/** What `rule` asks for besides the calibre, and that it was not read in the federation's own book; empty where the calibre settles it. */
export const openConditions = (rule: CartridgeRule | undefined, t: Translate): string[] => [
  ...(rule?.conditions?.map((c) => t(`setup.only.${c}`)) ?? []),
  ...(rule?.read ? [] : [t('setup.notChecked')]),
]

/** A band of lengths in mm in the display unit: "5.00–6.00 mm", or open at one end. */
function bandText(band: string, display: Display): string {
  const digits = display.units.length.symbol === 'in' ? 2 : 0
  const [low, high] = band.split('-').map((e) => e && shownTo('length', display, Number(e) / 1000, digits))
  if (!low) return `< ${high}`
  return high ? `${low} – ${high}` : `≥ ${low}`
}

/** A sort by a length; the records without one last. */
const byLength =
  <T>(length: (r: T) => { value: number } | undefined) =>
  (a: T, b: T): number =>
    (length(a)?.value ?? Number.MAX_VALUE) - (length(b)?.value ?? Number.MAX_VALUE)

const byName = (t: Translate) => ({
  value: 'name',
  text: t('library.sort.name'),
  compare: (a: Listed, b: Listed) => compareNames(a.name, b.name),
})

export function cartridgeList(cartridges: readonly Cartridge[], display: Display, t: Translate): ListKind<Cartridge> {
  const heads = [t('library.bullet'), t('library.case'), t('library.overall')]
  const lengths = (c: Cartridge) =>
    [c.bulletDiameter, c.caseLength, c.overallLength].map((x) => (x ? shown('length', display, x.value / 1000) : ''))
  return {
    label: t('library.cartridges'),
    records: cartridges.toSorted((a, b) => compareCartridgeNames(a.name, b.name)),
    facets: [
      stated(t, {
        key: 'bullet',
        label: t('cartridge.bulletDiameter'),
        values: (c) => (c.bulletDiameter ? [bandOf(c.bulletDiameter.value, bulletBands)] : []),
        text: (band) => bandText(band, display),
        order: compareBands,
      }),
      stated(t, {
        key: 'ignition',
        label: t('library.ignition'),
        values: (c) => optional(ignitionOf(c)),
        text: named({
          rimfire: t('library.ignition.rimfire'),
          centrefire: t('library.ignition.centrefire'),
          shotshell: t('library.ignition.shotshell'),
          air: t('library.ignition.air'),
        }),
      }),
    ],
    sorts: [
      { value: 'bullet', text: t('cartridge.bulletDiameter'), compare: byLength((c) => c.bulletDiameter) },
      { value: 'case', text: t('cartridge.caseLength'), compare: byLength((c) => c.caseLength) },
    ],
    facts: (c) =>
      lengths(c)
        .flatMap((x, i) => (x ? [`${heads[i]}${colon(t)}${x}`] : []))
        .join(' · '),
    columns: { heads, of: lengths },
  }
}

/** A face with what its search knows. */
type ListedFace = ReturnType<typeof faceChoice>

export function faceList(
  { faces, disciplines, federations }: Catalogue,
  display: Display,
  t: Translate,
): ListKind<ListedFace> {
  const by = faceFederations(faces, disciplines)
  const federation = (id: string) => (id === ownFederation ? t('face.own') : federationText(federations, id))
  return {
    label: t('library.faces'),
    records: faces.toSorted(compareTargetFaces).map((f) => faceChoice(f, federation(f.federation))),
    facets: [
      { key: 'federation', label: t('library.federation'), values: (f) => by.get(f.id) ?? [], text: federation },
      {
        key: 'shape',
        label: t('library.shape'),
        values: ringShapes,
        text: named({
          round: t('library.shape.round'),
          oval: t('library.shape.oval'),
          rectangular: t('library.shape.rectangular'),
        }),
      },
      {
        key: 'width',
        label: t('library.width'),
        values: (f) => [bandOf(faceWidth(f).value, widthBands)],
        text: (band) => bandText(band, display),
        order: compareBands,
      },
    ],
    sorts: [byName(t), { value: 'width', text: t('library.width'), compare: byLength(faceWidth) }],
    facts: (f) =>
      [
        f.detail,
        `${t('library.rings')}${colon(t)}${f.rings.length}`,
        f.blackDiameter.value > 0 &&
          `${t('library.black')}${colon(t)}${shown('length', display, f.blackDiameter.value / 1000)}`,
      ]
        .filter(Boolean)
        .join(' · '),
  }
}

const metresPer: Record<string, number> = { yd: 0.9144, ft: 0.3048 }
/** The metres of a distance as text: 50 yd is 45.72 m. */
const metres = (distance: string) => Number.parseFloat(distance) * (metresPer[distance.slice(-2)] ?? 1)

/** A discipline with the names its search knows. */
type ListedDiscipline = Discipline & { aliases: string[]; own?: true }

/** The shots of a discipline over all its stages; 0 where its rules give none. */
export const shotsOf = ({ targets }: Discipline): number => targets.reduce((n, target) => n + (target.shots ?? 0), 0)

/** The disciplines a cartridge goes with, as `disciplinesFor` gives them. */
export interface ShotWith {
  cartridge: Cartridge
  fits: readonly DisciplineFit[]
}

/** The filters of a list opened from a cartridge: that cartridge, and whether the rules allow it. */
function cartridgeFacets(
  { id, name }: Cartridge,
  fitOf: ReadonlyMap<string, DisciplineFit>,
  t: Translate,
): Facet<ListedDiscipline>[] {
  return [
    { key: 'cartridge', label: t('setup.cartridge'), values: (d) => (fitOf.has(d.id) ? [id] : []), text: () => name },
    {
      key: 'rules',
      label: t('library.rules'),
      values: (d) => optional(fitOf.get(d.id)).map((fit) => (fit.allowed ? 'allowed' : 'check')),
      text: named({ allowed: t('cartridge.allowed'), check: t('cartridge.check') }),
    },
  ]
}

/** What disciplines filter by. */
function disciplineFacets({ faces, federations }: Catalogue, t: Translate): Facet<ListedDiscipline>[] {
  const faceOf = new Map(faces.map((f) => [f.id, f]))
  const country = new Map(federations.map((f) => [f.id, f.country]))
  return [
    {
      key: 'federation',
      label: t('library.federation'),
      values: (d) => [d.federation],
      text: (id) => ownerText(federations, id, t),
    },
    {
      key: 'country',
      label: t('library.country'),
      values: (d) => optional(country.get(d.federation)),
      text: countryNames(t),
    },
    {
      key: 'distance',
      label: t('setup.distance'),
      values: distancesOf,
      order: (a, b) => metres(a) - metres(b),
    },
    stated(t, {
      key: 'firearm',
      label: t('library.firearm'),
      values: (d) => optional(d.firearm),
      text: named({ rifle: t('library.firearm.rifle'), pistol: t('library.firearm.pistol') }),
    }),
    stated(t, {
      key: 'scoring',
      label: t('library.scoring'),
      values: (d) => scoringOf(d, faceOf),
      text: named({
        touch: t('library.scoring.touch'),
        centre: t('library.scoring.centre'),
        outward: t('library.scoring.outward'),
      }),
    }),
    {
      key: 'face',
      label: t('setup.face'),
      // one the user has deleted is no longer there
      values: (d) => d.targets.map((target) => target.faceId).filter((id) => faceOf.has(id)),
      text: (id) => faceOf.get(id)?.name ?? id,
    },
  ]
}

/** With `shotWith` the list also filters by that cartridge and says what the rules ask for besides it. */
export function disciplineList(catalogue: Catalogue, t: Translate, shotWith?: ShotWith): ListKind<ListedDiscipline> {
  const { disciplines, federations } = catalogue
  const fitOf = new Map(shotWith?.fits.map((fit) => [fit.discipline.id, fit]))
  const before = namesBefore(disciplines)
  const federation = (id: string) => ownerText(federations, id, t)
  return {
    label: t('library.disciplines'),
    records: disciplines.toSorted(compareDisciplines).map((d) => ({
      ...d,
      aliases: [...disciplineChoice(d, federation(d.federation)).aliases, ...(before.get(d.id) ?? [])],
      ...(isOwnDiscipline(d) && { own: true as const }),
    })),
    facets: [...(shotWith ? cartridgeFacets(shotWith.cartridge, fitOf, t) : []), ...disciplineFacets(catalogue, t)],
    sorts: [byName(t), { value: 'distance', text: t('setup.distance'), compare: byLength((d) => d.distance) }],
    facts: (d) => {
      const shots = shotsOf(d)
      const fit = fitOf.get(d.id)
      return [
        disciplineChoice(d, federation(d.federation)).detail,
        ...(shots > 0 ? [t('count.shots', { n: shots })] : []),
        ...(fit ? openConditions(fit.rule, t) : []),
      ].join(' · ')
    },
  }
}

export function federationList({ federations, disciplines }: Catalogue, t: Translate): ListKind<Federation> {
  const countryText = countryNames(t)
  const count = (id: string) => disciplines.filter((d) => d.federation === id).length
  return {
    label: t('library.federations'),
    records: federations.toSorted(compareFederations),
    facets: [
      {
        key: 'country',
        label: t('library.country'),
        values: (f) => [f.country],
        text: countryText,
      },
    ],
    sorts: [byName(t)],
    facts: (f) =>
      [f.abbreviation, countryText(f.country), `${t('library.disciplines')}${colon(t)}${count(f.id)}`].join(' · '),
  }
}
