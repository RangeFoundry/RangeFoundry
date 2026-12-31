import { describe, expect, it } from 'vitest'
import { addEnglish, english, isLanguage, languageNames, loadTranslate, message, pickLanguage } from '../src/index.ts'
import { type PrivacyPart, type PrivacyPolicy, privacyPolicies } from '../src/privacy.ts'
import type { Plural, Texts } from '../src/text.ts'
import { cs } from '../src/text-cs.ts'
import { de } from '../src/text-de.ts'
import { en as enFirst } from '../src/text-en.ts'
import { enAmmunition } from '../src/text-en-ammunition.ts'
import { enBackup } from '../src/text-en-backup.ts'
import { enBatch } from '../src/text-en-batch.ts'
import { enCartridge } from '../src/text-en-cartridge.ts'
import { enChange } from '../src/text-en-change.ts'
import { enCompare } from '../src/text-en-compare.ts'
import { enDiscipline } from '../src/text-en-discipline.ts'
import { enDistance } from '../src/text-en-distance.ts'
import { enExample } from '../src/text-en-example.ts'
import { enFace } from '../src/text-en-face.ts'
import { enHeat } from '../src/text-en-heat.ts'
import { enHoles } from '../src/text-en-holes.ts'
import { enImport } from '../src/text-en-import.ts'
import { enInstall } from '../src/text-en-install.ts'
import { enLater } from '../src/text-en-later.ts'
import { enLicences } from '../src/text-en-licences.ts'
import { enLink } from '../src/text-en-link.ts'
import { enProgress } from '../src/text-en-progress.ts'
import { enResult } from '../src/text-en-result.ts'
import { enScale } from '../src/text-en-scale.ts'
import { enSharing } from '../src/text-en-sharing.ts'
import { enSheet } from '../src/text-en-sheet.ts'
import { enTargets } from '../src/text-en-targets.ts'
import { enTell } from '../src/text-en-tell.ts'
import { enTest } from '../src/text-en-test.ts'
import { enWeapon } from '../src/text-en-weapon.ts'
import { es } from '../src/text-es.ts'
import { fr } from '../src/text-fr.ts'
import { it as italian } from '../src/text-it.ts'
import { pl } from '../src/text-pl.ts'
import { sv } from '../src/text-sv.ts'

const en = {
  ...enFirst,
  ...enCartridge,
  ...enCompare,
  ...enDiscipline,
  ...enDistance,
  ...enBatch,
  ...enTargets,
  ...enExample,
  ...enFace,
  ...enHeat,
  ...enHoles,
  ...enImport,
  ...enAmmunition,
  ...enBackup,
  ...enInstall,
  ...enLater,
  ...enLicences,
  ...enLink,
  ...enProgress,
  ...enResult,
  ...enScale,
  ...enSharing,
  ...enSheet,
  ...enChange,
  ...enTell,
  ...enTest,
  ...enWeapon,
}
const all: Record<string, Texts> = { en, de, fr, it: italian, es, cs, pl, sv }

const formsOf = (text: string | Plural): string[] => (typeof text === 'string' ? [text] : Object.values(text))
const placeholders = (text: string) => [...new Set(text.match(/\{\w+\}/g))].toSorted().join(' ')
const boldMarks = (text: string) => text.split('**').length

/** Whether every form of `text` has the placeholders and as many bold words as the English `source`. */
function isLike(text: string | Plural, source: string | Plural): boolean {
  const [first = ''] = formsOf(source)
  return (
    typeof text === typeof source &&
    formsOf(text).every(
      (f) => f.trim() !== '' && placeholders(f) === placeholders(first) && boldMarks(f) === boldMarks(first),
    )
  )
}

describe('the translation files', () => {
  it('there is one for every language', () => {
    expect(Object.keys(all)).toEqual(Object.keys(languageNames))
  })

  it.each(Object.keys(languageNames).filter(isLanguage))('%s loads its own', async (language) => {
    expect((await loadTranslate(language))('reload')).toBe(all[language]?.reload)
  })

  it.each(Object.entries(all))('%s has every key, with the placeholders and bold words of English', (_, texts) => {
    expect(Object.keys(texts).toSorted()).toEqual(Object.keys(en).toSorted())
    const translated: Record<string, string | Plural> = texts
    expect(Object.entries(en).filter(([key, source]) => !isLike(translated[key] ?? '', source))).toEqual([])
  })

  it.each(Object.entries(all))('%s has the plural form of every count up to 200', (language, texts) => {
    const rules = new Intl.PluralRules(language)
    const needed = [...new Set(Array.from({ length: 201 }, (_, n) => rules.select(n)))]
    const lacking = Object.entries(texts).filter(
      ([, text]) => typeof text !== 'string' && needed.some((form) => !Object.hasOwn(text, form)),
    )
    expect(lacking).toEqual([])
  })
})

describe('a placeholder left out or misspelt', () => {
  it('is refused by the type check and by the check above', () => {
    const texts: Pick<Texts, 'save.savedTo'>[] = [
      { 'save.savedTo': 'Saved: {file}' },
      // @ts-expect-error -- no {file}
      { 'save.savedTo': 'Saved' },
      // @ts-expect-error -- {files} for {file}
      { 'save.savedTo': 'Saved: {files}' },
    ]
    expect(texts.map((t) => isLike(t['save.savedTo'], en['save.savedTo']))).toEqual([true, false, false])
    // @ts-expect-error -- one form without {n}
    const plural: Texts['count.shots'] = { one: 'One shot', other: '{n} shots' }
    expect(isLike(plural, en['count.shots'])).toBe(false)
  })
})

describe('a translation', () => {
  it('fills the placeholders and picks the plural form', async () => {
    const t = await loadTranslate('pl')
    expect([1, 2, 5, 22].map((n) => t('entry.photoAdded', { n }))).toEqual([
      'Zapisano 1 strzał.',
      'Zapisano 2 strzały.',
      'Zapisano 5 strzałów.',
      'Zapisano 22 strzały.',
    ])
    expect(english('count.shots', { n: 1 })).toBe('1 shot')
  })

  it('has the English texts on sharing once they are added', () => {
    expect(() => english('share.send')).toThrow('share.send')
    addEnglish(enSharing)
    expect(english('share.send')).toBe('Send')
  })

  it('shows a message made elsewhere in its own language', async () => {
    const m = message('undo.delete')
    expect([english.message(m), (await loadTranslate('de')).message(m)]).toEqual(['Undo delete', 'Wiederherstellen'])
  })
})

describe('the language of the device', () => {
  it.each([
    [['de-AT', 'en'], 'de'],
    [['nl-NL', 'fr-CH'], 'fr'],
    [['PL'], 'pl'],
    [['nl', 'ja-JP'], 'en'],
    [[], 'en'],
  ])('%j gives %s', (preferred, language) => {
    expect(pickLanguage(preferred)).toBe(language)
  })
})

/** The bold words, the placeholders and the articles of the law in each paragraph of `policy`. */
const partsOf = (policy: PrivacyPolicy) =>
  Object.entries<string | PrivacyPart>({ ...policy }).map(([key, part]) => [
    key,
    (typeof part === 'string' ? [part] : part.text).map((text) => [
      boldMarks(text),
      placeholders(text),
      ...(text.match(/\b(?:\d{4}\/\d+|6|1[2-8]|2[015]|45|46|77)\b/g) ?? []),
    ]),
  ])

describe('the privacy policy', () => {
  it.each(Object.entries(privacyPolicies))(
    'says in %s as much as in German, on the same articles of the law',
    (_, policy) => {
      expect(partsOf(policy)).toEqual(partsOf(privacyPolicies.de))
    },
  )
})
