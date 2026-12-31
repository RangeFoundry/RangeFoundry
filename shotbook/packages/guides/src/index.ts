/** The guides of the help page as plain data: nothing here draws, so that a website can show the same texts. */
import {
  addEnglish,
  enHoles,
  enLater,
  enTargets,
  type Language,
  type TextKey,
  type Translate,
} from '@rangefoundry/shotbook-texts'
import { cs } from './cs/index.ts'
import { de } from './de/index.ts'
import { en } from './en/index.ts'
import { es } from './es/index.ts'
import { fr } from './fr/index.ts'
import { it } from './it/index.ts'
import { pl } from './pl/index.ts'
import { sv } from './sv/index.ts'

// `numbers` names a button of the page of a saved target
addEnglish(enHoles)
addEnglish(enTargets)
addEnglish(enLater)

/** The guides in their order; each has its title in the screen texts, as `guide.title.<id>`. */
export const guideIds = ['first', 'photo', 'velocities', 'numbers', 'compare', 'score', 'data'] as const
export type GuideId = (typeof guideIds)[number]

export const isGuideId = (x: string): x is GuideId => (guideIds as readonly string[]).includes(x)

/** A picture the page has to supply: a drawing, or a part of the app as it looks at that step. */
export type PictureName =
  | 'start'
  | 'camera'
  | 'unsure'
  | 'face'
  | 'save'
  | 'result'
  | 'cartridge'
  | 'velocities'
  | 'import'
  | 'ticks'
  | 'mean'
  | 'values'
  | 'cep'
  | 'onTarget'
  | 'evenness'
  | 'ranges'
  | 'note'
  | 'picks'
  | 'compared'
  | 'table'
  | 'tries'
  | 'setup'
  | 'offer'
  | 'score'
  | 'menu'
  | 'transfer'
  | 'session'
  | 'homeScreen'
  | 'good'
  | 'cut'
  | 'angle'
  | 'glare'
  | 'blur'
  | 'pasters'
  | 'light'
  | 'dark'
  | 'missed'
  | 'spread'
  | 'radius'
  | 'touch'
  | 'centre'
  | 'outward'

/** A picture, with a text below it where the step does not say what it shows. */
export interface Picture {
  name: PictureName
  caption?: string
}

/** One thing to do, and what the user sees then. */
export interface Step {
  text: string
  /** Why, or what to do in other cases. */
  note?: string
  see?: string
  pictures?: readonly Picture[]
}

/** A list of points with a heading. */
export interface Part {
  title: string
  pictures?: readonly Picture[]
  points: readonly string[]
}

/** One guide. In its texts `**` marks bold words, and `{key}` or `{key 5}` stands for a text of the app, the latter for a count: see {@link textParts}. */
export interface Guide {
  /** What the reader has at the end, in plain words. */
  result: string
  steps: readonly Step[]
  more?: Part
  /** What to do when it does not work: each starts with the problem in bold words. */
  trouble: readonly string[]
}

/** The guides of a language, with the words around them. */
export interface Guides {
  labels: {
    see: string
    trouble: string
    next: string
    /** Over the first guide in the list. */
    start: string
    /** Over the others. */
    others: string
  }
  guides: Readonly<Record<GuideId, Guide>>
}

/** The guides in each language of the app. */
export const guides: Readonly<Record<Language, Guides>> = { en, de, fr, it, es, cs, pl, sv }

/** A piece of a guide's text; `app` is a word on the screen of the app. */
export interface TextPart {
  kind: 'plain' | 'bold' | 'app'
  text: string
}

/** The pieces of `text`, with the words of the app from `t`, so that a renamed button has its new name here too. */
export function textParts(text: string, t: Translate): TextPart[] {
  const found = text.matchAll(/\*\*(?<bold>.+?)\*\*|\{(?<key>[\w.]+)(?: (?<n>\d+))?\}|(?<plain>(?:(?!\*\*|\{).)+)/gsu)
  return [...found].map(({ groups: { bold, key, n, plain } = {} }): TextPart => {
    if (key === undefined)
      return bold === undefined ? { kind: 'plain', text: plain ?? '' } : { kind: 'bold', text: bold }
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a key that is none throws, and the tests read every text
    return { kind: 'app', text: t.message({ key: key as TextKey, values: n === undefined ? {} : { n: Number(n) } }) }
  })
}
