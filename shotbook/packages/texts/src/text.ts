import { localeOf } from '@rangefoundry/locale-format'
import { en } from './text-en.ts'
import type { enAmmunition } from './text-en-ammunition.ts'
import type { enBackup } from './text-en-backup.ts'
import type { enBatch } from './text-en-batch.ts'
import type { enCartridge } from './text-en-cartridge.ts'
import type { enChange } from './text-en-change.ts'
import type { enCompare } from './text-en-compare.ts'
import type { enDiscipline } from './text-en-discipline.ts'
import type { enDistance } from './text-en-distance.ts'
import type { enExample } from './text-en-example.ts'
import type { enFace } from './text-en-face.ts'
import type { enHeat } from './text-en-heat.ts'
import type { enHoles } from './text-en-holes.ts'
import type { enImport } from './text-en-import.ts'
import type { enInstall } from './text-en-install.ts'
import type { enLater } from './text-en-later.ts'
import type { enLicences } from './text-en-licences.ts'
import type { enLink } from './text-en-link.ts'
import type { enProgress } from './text-en-progress.ts'
import type { enResult } from './text-en-result.ts'
import type { enScale } from './text-en-scale.ts'
import type { enSharing } from './text-en-sharing.ts'
import type { enSheet } from './text-en-sheet.ts'
import type { enTargets } from './text-en-targets.ts'
import type { enTell } from './text-en-tell.ts'
import type { enTest } from './text-en-test.ts'
import type { enWeapon } from './text-en-weapon.ts'

/** The languages of the screen text, each by its own name; every one but English is loaded on use. */
export const languageNames = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  es: 'Español',
  cs: 'Čeština',
  pl: 'Polski',
  sv: 'Svenska',
} as const
export type Language = keyof typeof languageNames

export const isLanguage = (x: unknown): x is Language => typeof x === 'string' && Object.hasOwn(languageNames, x)

/** The first of `preferred` (such as `navigator.languages`: "de-AT") that the app has, else English. */
export const pickLanguage = (preferred: readonly string[]): Language =>
  preferred.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'en'

/** The forms of a text that counts `n`: those the language has (`Intl.PluralRules`), `other` for every other number. */
export type Plural<Text extends string = string> = Partial<Record<Intl.LDMLPluralRule, Text>> & { other: Text }

type English = typeof en &
  typeof enAmmunition &
  typeof enBackup &
  typeof enCartridge &
  typeof enChange &
  typeof enCompare &
  typeof enDiscipline &
  typeof enDistance &
  typeof enBatch &
  typeof enTargets &
  typeof enExample &
  typeof enFace &
  typeof enHeat &
  typeof enHoles &
  typeof enImport &
  typeof enInstall &
  typeof enLater &
  typeof enLicences &
  typeof enLink &
  typeof enProgress &
  typeof enResult &
  typeof enScale &
  typeof enSharing &
  typeof enSheet &
  typeof enTell &
  typeof enTest &
  typeof enWeapon
export type TextKey = keyof English

type Placeholder<S> = S extends `${string}{${infer P}}${infer Rest}` ? P | Placeholder<Rest> : never

/** A text that holds every placeholder of the English text `S`; a parameter of functions, as only those intersect. */
type Like<S> = { [P in Placeholder<S>]: (text: `${string}{${P}}${string}`) => void }[Placeholder<S>] extends (
  text: infer Text extends string,
) => void
  ? Text
  : never

/** The texts of a language: one for every English key with its placeholders, plural forms where English has them. */
export type Texts = {
  readonly [K in TextKey]: English[K] extends string ? Like<English[K]> : Plural<Like<English[K][keyof English[K]]>>
}
type ValuesOf<K extends TextKey> = English[K] extends string
  ? { [P in Placeholder<English[K]>]: string | number }
  : { [P in Placeholder<English[K][keyof English[K]]>]: string | number } & { n: number }

/** The placeholder values of `K`, left out when it has none. */
type Values<K extends TextKey> = keyof ValuesOf<K> extends never ? [] : [values: ValuesOf<K>]

/** A text to show later, or in a language only the reader knows: for errors and for the messages of a worker. */
export interface Message {
  key: TextKey
  values?: Readonly<Record<string, string | number>> | undefined
}

export const message = <K extends TextKey>(key: K, ...[values]: Values<K>): Message => ({ key, values })

/** Gives the text of a key in one language. */
export interface Translate {
  <K extends TextKey>(key: K, ...values: Values<K>): string
  language: Language
  message: (m: Message) => string
  /** "a, b and c". */
  list: (items: readonly string[]) => string
}

/** The {@link Translate} of `language` over its `texts`. */
export function translator(language: Language, texts: Partial<Texts>): Translate {
  const plurals = new Intl.PluralRules(language)
  const lists = new Intl.ListFormat(localeOf(language))
  const fill = ({ key, values = {} }: Message): string => {
    const entry: string | Plural | undefined = texts[key]
    if (entry === undefined) throw new Error(`The text ${key} is not loaded.`)
    const text = typeof entry === 'string' ? entry : (entry[plurals.select(Number(values['n']))] ?? entry.other)
    return text.replaceAll(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole))
  }
  return Object.assign(<K extends TextKey>(key: K, ...[values]: Values<K>) => fill({ key, values }), {
    language,
    message: fill,
    list: (items: readonly string[]) => lists.format(items),
  })
}

const englishTexts: Partial<Texts> = { ...en }
export const english: Translate = translator('en', englishTexts)

/** Adds texts that load with the screens that need them, such as those of `@rangefoundry/shotbook-texts/sharing-texts`. */
export const addEnglish = (texts: Partial<Texts>): void => void Object.assign(englishTexts, texts)

const loaders: Readonly<Record<Exclude<Language, 'en'>, () => Promise<Texts>>> = {
  de: async () => (await import('./text-de.ts')).de,
  fr: async () => (await import('./text-fr.ts')).fr,
  it: async () => (await import('./text-it.ts')).it,
  es: async () => (await import('./text-es.ts')).es,
  cs: async () => (await import('./text-cs.ts')).cs,
  pl: async () => (await import('./text-pl.ts')).pl,
  sv: async () => (await import('./text-sv.ts')).sv,
}

export const loadTranslate = async (language: Language): Promise<Translate> =>
  language === 'en' ? english : translator(language, await loaders[language]())
