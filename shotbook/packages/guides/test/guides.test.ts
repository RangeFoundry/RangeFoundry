import { addEnglish, english, enHoles, isLanguage, loadTranslate, type Translate } from '@rangefoundry/shotbook-texts'
import { describe, expect, it } from 'vitest'
import { type Guide, guideIds, guides, isGuideId, textParts } from '../src/index.ts'

// as the page of the guides does
addEnglish(enHoles)

const textsOf = (g: Guide): string[] => [
  g.result,
  ...g.steps.flatMap((s) => [s.text, s.note ?? '', s.see ?? '', ...(s.pictures ?? []).map((p) => p.caption ?? '')]),
  ...(g.more ? [g.more.title, ...(g.more.pictures ?? []).map((p) => p.caption ?? ''), ...g.more.points] : []),
  ...g.trouble,
]
const appWords = (text: string) => (text.match(/\{[^}]+\}|[+⋮✕↓]/g) ?? []).toSorted()
const shown = (text: string, t: Translate) =>
  textParts(text, t)
    .map((p) => p.text)
    .join('')

const pictures = (g: Guide) => [...g.steps, g.more].map((s) => s?.pictures?.map((p) => p.name))
const languages = Object.keys(guides).filter(isLanguage)

describe.each(guideIds)('the guide %s', (id) => {
  it.each(languages)('has only words the app has, in %s', async (language) => {
    const t = await loadTranslate(language)
    expect(textsOf(guides[language].guides[id]).filter((text) => /[{}]|\*\*|\.\./.test(shown(text, t)))).toEqual([])
  })

  it.each(languages)('names the same buttons, signs and pictures as in English, text by text, in %s', (language) => {
    const [en, other] = [guides.en.guides[id], guides[language].guides[id]]
    expect(textsOf(other).map(appWords)).toEqual(textsOf(en).map(appWords))
    expect(pictures(other)).toEqual(pictures(en))
  })
})

describe('the texts', () => {
  it('start each problem with bold words, which the page shows as its row', () => {
    const all = Object.values(guides).flatMap((l) => Object.values(l.guides).flatMap((g) => g.trouble))
    expect(all.filter((text) => !/^(?:\{[^}]+\} )?\*\*/.test(text))).toEqual([])
  })

  it('make nothing sound easier than it is', () => {
    const all = Object.values(guides).flatMap((l) => Object.values(l.guides).flatMap(textsOf))
    expect(all.filter((text) => /\b(simply|just|einfach)\b/i.test(text))).toEqual([])
  })
})

describe('textParts', () => {
  it('takes the words of the app from its texts, with a count', () => {
    expect(textParts('Tap {photo.addShots 5}, **not** {delete}.', english)).toEqual([
      { kind: 'plain', text: 'Tap ' },
      { kind: 'app', text: 'Save 5 shots' },
      { kind: 'plain', text: ', ' },
      { kind: 'bold', text: 'not' },
      { kind: 'plain', text: ' ' },
      { kind: 'app', text: 'Delete' },
      { kind: 'plain', text: '.' },
    ])
  })

  it('refuses a word the app does not have', () => {
    expect(() => textParts('{no.such}', english)).toThrow('no.such')
  })
})

it('knows its guides', () => {
  expect([isGuideId('first'), isGuideId('other')]).toEqual([true, false])
})
