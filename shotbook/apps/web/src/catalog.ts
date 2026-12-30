/** Catalogue records for the screens, loaded on first use. */
import {
  compareDisciplines,
  compareTargetFaces,
  type Discipline,
  disciplineChoice,
  type FitCatalog,
  faceChoice,
  faceFederations,
  faceIn,
  faceWidth,
  findById,
  isOwnDiscipline,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  namesBefore,
  ownFederation,
  ownTargetFace,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import { type Catalogue, type Choice, type Display, shown, shownTo, useText } from '@rangefoundry/range-ui'
import type { ShotbookFile } from '@rangefoundry/session-model'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useBook } from './book.tsx'
import { ownDisciplineRecord } from './own-discipline.ts'
import { type FederationPlace, federationsFirst, suggestsFor, usedFederations } from './photo/used-federations.ts'
import { useSettings } from './settings.tsx'

/** One entry for each use on the screen whose records did not load, with what should have loaded them. */
const failed = new Map<object, unknown>()
const listeners = new Set<() => void>()
const tell = () => {
  for (const listener of listeners) listener()
}
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Whether the screen shown uses a part of the catalogue that did not load; with `load` only the part that it loads. */
export const useCatalogueFailed = (load?: () => Promise<unknown>): boolean =>
  useSyncExternalStore(listen, () => (load ? [...failed.values()].includes(load) : failed.size > 0))

/**
 * A hook with the records `load` gives, or undefined while they load and when they do not. A later screen has them at
 * its first render: Back then finds the list as long as it was, and returns to the same row. Nothing loads while `wanted` is false or 0; another number loads again.
 */
function recordsHook<T>(load: () => Promise<readonly T[]>): (wanted?: boolean | number) => readonly T[] | undefined {
  let loaded: readonly T[] | undefined
  return function useRecords(wanted: boolean | number = true) {
    const [records, setRecords] = useState(loaded)
    useEffect(() => {
      if (!wanted) return () => {}
      let live = true
      const use = {}
      load().then(
        (r) => {
          loaded = r
          if (live) setRecords(r)
          return r
        },
        (e: unknown) => {
          console.error(e)
          if (!live) return
          failed.set(use, load)
          tell()
        },
      )
      return () => {
        live = false
        if (failed.delete(use)) tell()
      }
    }, [wanted])
    return records
  }
}

/** {@link recordsHook} for records that load once `ask` is called, or `atOnce`; until they are there each call tries again. */
export function askedRecordsHook<T>(load: () => Promise<readonly T[]>) {
  const useRecords = recordsHook(load)
  return function useAsked(atOnce = false): { records: readonly T[] | undefined; ask: () => void } {
    const [asked, setAsked] = useState(0)
    const records = useRecords(asked || atOnce)
    return {
      records,
      ask: () => {
        if (!records) setAsked(asked + 1)
      },
    }
  }
}

export const useCartridges = recordsHook(loadCartridges)
export const useCartridgeRules = recordsHook(loadCartridgeRules)
const useCatalogueFaces = recordsHook(loadTargetFaces)
const useCatalogueDisciplines = recordsHook(loadDisciplines)
const useFederations = recordsHook(loadFederations)
const useResultsPart = recordsHook(async () => [(await import('./session-results.ts')).sessionResults])

/** What gives the results of a session, once it is loaded. */
export const useSessionResults = () => useResultsPart()?.[0]

/** The faces last named in a language: the same records on every screen, as others keep what they know of them. */
let inLanguage: { faces: readonly TargetFace[]; language: string; all: readonly TargetFace[] } | undefined

function facesIn(faces: readonly TargetFace[], language: string): readonly TargetFace[] {
  if (inLanguage?.faces !== faces || inLanguage.language !== language)
    inLanguage = { faces, language, all: faces.map((f) => faceIn(f, language)) }
  return inLanguage.all
}

/** The faces of the catalogue, by their names in the language of the user, and the user's own, also those kept only for the groups shot on them. */
export function useTargetFaces(): readonly TargetFace[] | undefined {
  const { language } = useText()
  const known = useCatalogueFaces()
  const faces = known && facesIn(known, language)
  const own = useBook().file.faces
  return useMemo(() => faces && (own ? [...faces, ...own.map(ownTargetFace)] : faces), [faces, own])
}

/** The disciplines last joined with the user's own: the same records on every screen, as a score is kept as long as they are. */
let withOwnOnes: ({ known: readonly Discipline[]; all: readonly Discipline[] } & Own) | undefined
type Own = Pick<ShotbookFile, 'disciplines' | 'faces'>

function joinedWith(known: readonly Discipline[], { disciplines, faces }: Own): readonly Discipline[] {
  if (!disciplines?.length) return known
  const last = withOwnOnes
  if (last?.known === known && last.disciplines === disciplines && last.faces === faces) return last.all
  const all = [...known, ...disciplines.map((d) => ownDisciplineRecord(d, faces))]
  withOwnOnes = { known, disciplines, all, ...(faces && { faces }) }
  return all
}

/** The disciplines of the catalogue, and the user's own; one deleted since is hidden, and kept only for the sessions shot in it. */
export function useDisciplines(): readonly Discipline[] | undefined {
  const known = useCatalogueDisciplines()
  const { file } = useBook()
  return known && joinedWith(known, file)
}

/** What says which values go together, once all of it is loaded: with a part of it one value could look like the only one, and nothing would speak against another. */
export function useFitCatalog(): FitCatalog | undefined {
  const cartridges = useCartridges()
  const faces = useTargetFaces()
  const disciplines = useDisciplines()
  const rules = useCartridgeRules()
  return cartridges && faces && disciplines && rules ? { cartridges, faces, disciplines, rules } : undefined
}

/** The faces to choose from: without those the user edited or deleted since, but for the `chosen` and the `suggested` one. */
function useOfferedFaces(chosen?: string, suggested?: string): readonly TargetFace[] | undefined {
  const faces = useTargetFaces()
  const own = useBook().file.faces
  return useMemo(() => {
    const retired = new Set(own?.filter((f) => f.retired).map((f) => f.id))
    return faces?.filter(({ id }) => !retired.has(id) || id === chosen || id === suggested)
  }, [faces, own, chosen, suggested])
}

/** The region of the browser's language that the app shows, or the usual one of the app's: "de-AT" is AT, "sv" SE; none for a tag that is no language tag, such as "en-US@posix". */
export function regionOf(language: string): string | undefined {
  try {
    return new Intl.Locale(navigator.languages.find((l) => l.split('-')[0] === language) ?? language).maximize().region
  } catch {
    return undefined
  }
}

/** The faces, the disciplines and the federations, which refer to each other, once all are loaded. */
export function useCatalogue(): Catalogue | undefined {
  const faces = useOfferedFaces()
  const all = useDisciplines()
  const federations = useFederations()
  // the catalogue shows those of its own that no picker offers, but none the user has deleted
  const disciplines = useMemo(() => all?.filter((d) => !(d.hidden && isOwnDiscipline(d))), [all])
  return useMemo(
    () => (faces && disciplines && federations ? { faces, disciplines, federations } : undefined),
    [faces, disciplines, federations],
  )
}

/** The federations as {@link federationsFirst} orders them for this user. */
export function useFederationPlaces() {
  const { language } = useText()
  const { file } = useBook()
  const catalogue = useCatalogue()
  // compared as text: it stays the same through a change of the file that moves none
  const asked = useMemo(
    () => JSON.stringify(catalogue ? federationsFirst(file, catalogue, regionOf(language)) : []),
    [file, catalogue, language],
  )
  return useMemo(() => {
    const all: FederationPlace[] = JSON.parse(asked)
    const place = new Map(all.map((f, i) => [f.id, { near: f.near, i }]))
    // the user's own come first
    const placeOf = (id: string) => (id === ownFederation ? -1 : (place.get(id)?.i ?? all.length))
    return {
      all,
      compare: (a: string, b: string) => placeOf(a) - placeOf(b),
      // the user's own faces are of none
      nearOf: (id: string) => place.get(id)?.near ?? 0,
    }
  }, [asked])
}

/** {@link suggestsFor} this user; nothing while the catalogue loads. */
export function useSuggestsFor(): (federation: string) => boolean {
  const { language } = useText()
  const { file } = useBook()
  const catalogue = useCatalogue()
  return useMemo(
    () => (catalogue ? suggestsFor(file, catalogue, regionOf(language)) : () => false),
    [file, catalogue, language],
  )
}

/** The short names of the federations the user shot by, those of their country and the international ones. */
export function useNearFederations(): readonly string[] {
  const { all } = useFederationPlaces()
  const name = useFederationName()
  return name ? all.flatMap((f) => (f.near < 3 ? [name(f.id)] : [])) : []
}

/** The cartridges to pick from, each with its bullet diameter. */
export function useCartridgeChoices(display: Display): readonly Choice[] | undefined {
  const t = useText()
  const cartridges = useCartridges()
  return useMemo(
    () =>
      cartridges?.map((c) => ({
        ...c,
        detail:
          c.bulletDiameter && t('setup.bullet', { diameter: shown('length', display, c.bulletDiameter.value / 1000) }),
      })),
    [cartridges, display, t],
  )
}

/** The short name of a federation by its id, once they are loaded. */
function useFederationName(): ((id: string) => string) | undefined {
  const t = useText()
  const federations = useFederations()
  return useMemo(
    () =>
      federations &&
      ((id: string) => (id === ownFederation ? t('face.own') : (findById(federations, id)?.abbreviation ?? id))),
    [federations, t],
  )
}

/** The federations that shoot on a face, in short: its own, then those the user shoots with, then the ones that use it most. */
export function useFaceUses(): ((face: TargetFace) => string) | null {
  const t = useText()
  const { file } = useBook()
  const catalogue = useCatalogue()
  const name = useFederationName()
  return useMemo(() => {
    if (!catalogue || !name) return null
    const uses = faceFederations(catalogue.faces, catalogue.disciplines)
    const users = usedFederations(file, catalogue)
    return ({ id, federation }) => {
      const others = (uses.get(id) ?? []).filter((f) => f !== federation)
      const sorted = [...users.filter((f) => others.includes(f)), ...others.filter((f) => !users.includes(f))]
      // never "and 1 more", which has room itself
      const named = sorted.length > 4 ? sorted.slice(0, 3) : sorted
      const words = { own: name(federation), others: named.map(name).join(', ') }
      if (sorted.length === 0) return words.own
      const n = sorted.length - named.length
      return n > 0 ? t('setup.faceAlsoMore', { ...words, n }) : t('setup.faceAlso', words)
    }
  }, [catalogue, file, name, t])
}

/** What tells `face` from one that looks the same: where its own federation shoots it, and its outer ring. */
export function useFaceSize(): (face: TargetFace) => string {
  const t = useText()
  const { display } = useSettings()
  return (face) => {
    const own = face.events.filter((e) => (e.federation ?? face.federation) === face.federation)
    const metres = [...new Set(own.map((e) => e.distance.value / 1000))].toSorted((a, b) => a - b)
    const width = faceWidth(face).value / 1000
    // whole millimetres are enough to tell two faces apart
    const wide =
      display.units.length.symbol === 'mm' ? shownTo('length', display, width, 0) : shown('length', display, width)
    return [metres.map((m) => shown('range', display, m)).join(', '), t('photo.faces.wide', { width: wide })]
      .filter(Boolean)
      .join(' · ')
  }
}

/** The target faces to pick from, each with the federations that shoot on it; "issf" finds its faces. The `chosen` and the `suggested` one are there in any case. */
export function useFaceChoices(chosen?: string, suggested?: string): readonly Choice[] | undefined {
  const faces = useOfferedFaces(chosen, suggested)
  const federation = useFederationName()
  const uses = useFaceUses()
  const { compare, nearOf } = useFederationPlaces()
  return useMemo(
    () =>
      federation &&
      faces
        ?.toSorted((a, b) => compare(a.federation, b.federation) || compareTargetFaces(a, b))
        .map((f) => {
          const choice = faceChoice(f, federation(f.federation))
          return {
            ...choice,
            group: choice.abbreviation,
            near: nearOf(f.federation),
            detail: uses?.(f) ?? choice.detail,
          }
        }),
    [faces, federation, uses, compare, nearOf],
  )
}

/** The disciplines to pick from; a hidden one only when it is among `used`. */
export function useDisciplineChoices(...used: (string | undefined)[]): readonly Choice[] | undefined {
  const t = useText()
  const disciplines = useDisciplines()
  const federation = useFederationName()
  const { compare, nearOf } = useFederationPlaces()
  const choices = useMemo(() => {
    const before = namesBefore(disciplines ?? [])
    return (
      federation &&
      disciplines
        ?.toSorted((a, b) => compare(a.federation, b.federation) || compareDisciplines(a, b))
        .map((d) => {
          const owner = isOwnDiscipline(d) ? t('discipline.own') : federation(d.federation)
          const choice = disciplineChoice(d, owner)
          const aliases = [...choice.aliases, ...(before.get(d.id) ?? [])]
          return { ...choice, aliases, group: owner, near: nearOf(d.federation), hidden: d.hidden }
        })
    )
  }, [disciplines, federation, compare, nearOf, t])
  const kept = used.join()
  return useMemo(() => choices?.filter((c) => !c.hidden || kept.split(',').includes(c.id)), [choices, kept])
}
