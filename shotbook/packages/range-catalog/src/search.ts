/** One matcher and one ranking for every list and picker. */

/** What search reads of a record. */
export interface Searchable {
  name: string
  aliases?: readonly string[]
  abbreviation?: string
  number?: string
  /** What a target face is shot in; a match that needs one of them comes after all others. */
  events?: readonly { name: string }[]
  /** The user has entered it: a match comes before all others. */
  own?: true
  /** Among equally good matches those in common use come first: 1 before 2, both before the rest. */
  common?: 1 | 2
}

// letters that hold no accent to drop
const plainLetters: Record<string, string> = { ß: 'ss', ø: 'o', ł: 'l', æ: 'ae', œ: 'oe', đ: 'd', ı: 'i' }

// only these need the rules for other letters
const beyondPlain = /[^\0-~\xA0·]/u

/** `s` in one spelling, for {@link wordsOf}. */
function spelled(s: string): string {
  const plain = beyondPlain.test(s)
    ? s
        .normalize('NFKD')
        .replaceAll(/\p{M}/gu, '')
        .toLowerCase()
        .replaceAll(/[ßøłæœđı]/gu, (c) => plainLetters[c] ?? c)
    : s.toLowerCase()
  // each rule below needs one of these after a number
  if (!/\d\s*[mxy×]/u.test(plain)) return plain
  return plain
    .replaceAll(/([.,]\d+|\d\s*[x×]\s*\d+)\s*mm(?!\p{L})/gu, '$1 ')
    .replaceAll(/(\d)\s*[x×]\s*(?=\d|$)/gu, '$1 ')
    .replaceAll(/(\d)\s*met\p{L}*/gu, '$1m ')
    .replaceAll(/(\d)\s*y(?:a[rds]*|ds?)(?!\p{L})/gu, '$1yd ')
    .replaceAll(/(\d)\s+(mm?)(?![\p{L}\p{N}])/gu, '$1$2 ')
}

/**
 * The words of `s` in one spelling: lower case, no accents or punctuation, no x between numbers, no mm after a decimal
 * calibre or a case length, and a unit joined to its number: "7,62×51 mm" is 7 62 51, "9 mm Luger" 9mm luger.
 */
export const wordsOf = (s: string): string[] =>
  spelled(s)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w !== '' && w !== 'x')

/** `words` cut between digits and letters: 22lr is 22 lr. */
const partsOf = (words: readonly string[]): string[] => words.flatMap((w) => w.match(/\p{N}+|\p{L}+/gu) ?? [])

/** {@link partsOf} the words of a name; most hold neither an x nor other letters than a to z, and need no words first. */
function partsOfName(name: string): string[] {
  const s = spelled(name)
  return s.includes('x') || beyondPlain.test(s) ? partsOf(wordsOf(name)) : (s.match(/\d+|[a-z]+/gu) ?? [])
}

/** The numbers of `s` with a decimal part, with a point: "7,62 x 51" holds 7.62. */
const decimalsOf = (s: string): string[] => (s.match(/(?<!\d)\d+[.,]\d+/gu) ?? []).map((d) => d.replace(',', '.'))

/** 30-06 is also typed 30.06. */
const hyphensAsPoints = (name: string) => name.replaceAll(/(?<=\d)-(?=\d)/gu, '.')

/** The parts of a name as they are typed in short: 9 para for 9 mm Para. */
const withoutMm = (parts: readonly string[]) => parts.filter((p) => p !== 'mm')

/** An umlaut typed as two letters: praezision is prazision, as Präzision is once folded. */
const withoutE = (word: string) => word.replaceAll(/([aou])e/gu, '$1')

/** What the catalogue calls a word that shooters type, joined as `holds` reads it: "3 Positions" holds 3posi. */
const otherWords: Record<string, readonly string[]> = {
  br50: ['benchrestrimfire'],
  bthp: ['hpbt'],
  bullseye: ['precisionpistol', 'coursepistol', 'aggregatepistol', 'pistolnationalmatch'],
  creedmore: ['creedmoor'],
  dreistellung: ['3stellung', '3posi', 'threeposition'],
  fmj: ['vollmantel'],
  gebrauchspistole: ['dienstpistole', 'dienstsportpistole'],
  hpbt: ['bthp'],
  kk: ['kleinkaliber', 'smallbore', '50mrifle', '50mgewehr', 'gewehr50m'],
  liegend: ['prone'],
  loader: ['vorderlader', 'mlaic'],
  muzzle: ['vorderlader', 'mlaic'],
  ppc: ['wa1500', 'pistol1500', 'revolver1500'],
  schrot: ['gauge', 'flinte'],
  swiss: ['schweizer', 'ssv'],
  vollmantel: ['fmj'],
  wadcutter: ['wc'],
  wc: ['wadcutter'],
}

/** Whether a slip in `word` is forgiven. */
const isLong = (word: string) => /^\p{L}{5,}$/u.test(word)

/** Whether `part` starts with `word`, but for one slip in it at most: a wrong letter, one too many, one left out or two swapped. */
function startsWithSlip(part: string, word: string): boolean {
  let i = 0
  while (i < word.length && word[i] === part[i]) i++
  const swapped = word[i] === part[i + 1] && word[i + 1] === part[i]
  return (
    part.startsWith(word.slice(i + 1), i + 1) ||
    part.startsWith(word.slice(i + 1), i) ||
    part.startsWith(word.slice(i), i + 1) ||
    (swapped && part.startsWith(word.slice(i + 2), i + 2))
  )
}

const otherWordsFor = (word: string, slip: boolean) =>
  Object.entries(otherWords).flatMap(([w, others]) =>
    w === word || (slip && isLong(word) && startsWithSlip(w, word)) ? others : [],
  )

/** Whether `word` is in a name of these parts: at the start of one, also written without the spaces after it, or anywhere in one when it has three letters or more, or two Chinese or Japanese characters, which a name writes without spaces. A `whole` number is not the start of a longer one. */
function holds(parts: readonly string[], word: string, whole: boolean): boolean {
  if (/^(\p{L}{3,}|[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]{2})$/u.test(word) && parts.some((p) => p.includes(word)))
    return true
  const number = /^\p{N}+$/u.test(word)
  return parts.some((part, i) => {
    let joined = part
    if (number && whole ? joined === word : joined.startsWith(word)) return true
    for (const next of parts.slice(i + 1)) {
      if (joined.length >= word.length) return false
      joined += next
      // 300 is not the start of 30-06
      if (number ? joined === word : joined.startsWith(word)) return true
    }
    return false
  })
}

/** Whether a name of these parts holds a word in one of its spellings, or with `slip` nearly so. */
const holdsAny = (parts: readonly string[], spellings: readonly string[], { slip, whole }: Reading) =>
  // a short one of `otherWords`, which follow the two of the word itself, stands whole: wc is not in 30 WCF
  spellings.some(
    (s, i) =>
      (i > 1 && s.length < 3 ? parts.includes(s) : holds(parts, s, whole)) ||
      (slip && isLong(s) && parts.some((p) => startsWithSlip(p, s))),
  )

/** Names as they are searched. */
interface Folded {
  /** The parts of each name. */
  names: string[][]
  texts: string[]
  /** The names without spaces, one in each line. */
  glued: string
  /** Read only for a number with a decimal part. */
  decimals: () => string[]
}

function foldedOf(given: readonly string[]): Folded {
  const names = given.map(partsOfName).flatMap((n) => (n.includes('mm') ? [n, withoutMm(n)] : [n]))
  return {
    names,
    texts: names.map((n) => n.join(' ')),
    glued: names.map((n) => n.join('')).join('\n'),
    decimals: () => given.flatMap((n) => decimalsOf(hyphensAsPoints(n))),
  }
}

// folded once: a list is searched again at every key
const foldedRecords = new WeakMap<Searchable, { own: Folded; events: Folded[] }>()

function folded(r: Searchable) {
  const known = foldedRecords.get(r)
  if (known) return known
  const fresh = {
    own: foldedOf([r.name, ...(r.aliases ?? []), r.abbreviation, r.number].filter((n) => n !== undefined)),
    events: (r.events ?? []).map((e) => foldedOf([e.name])),
  }
  foldedRecords.set(r, fresh)
  return fresh
}

/** How closely a name has to hold a word. */
interface Reading {
  /** Whether a word may have one slip. */
  slip: boolean
  /** Whether a number has to be there whole: 20 is not in 200. */
  whole: boolean
}

interface Query extends Reading {
  /** Each word in the spellings it may have. */
  words: string[][]
  /** The whole query in those spellings. */
  texts: string[]
  /** Whether a spelling holds a number: without one `whole` changes nothing. */
  hasNumber: boolean
  /** A typed 1.10 is one number, not a 1 and a 10. */
  decimals: string[]
}

function queryOf(typed: string, slip: boolean): Query {
  const words = wordsOf(typed.replaceAll(/\bwad[\s-]+(?=cut)/giu, 'wad'))
  const spellings = words.map((w) => [w, withoutE(w), ...otherWordsFor(w, slip)])
  return {
    words: spellings,
    hasNumber: spellings.some((all) => all.some((w) => /\p{N}/u.test(w))),
    texts: [words, words.map(withoutE)].map((s) => partsOf(s).join(' ')),
    decimals: decimalsOf(typed),
    slip,
    whole: false,
  }
}

/** The words and decimals of `query` that no name of `folded` holds. */
const missingIn = (
  { names, decimals }: Folded,
  { words, decimals: typed, ...reading }: Omit<Query, 'texts' | 'hasNumber'>,
) => ({
  words: words.filter((w) => !names.some((n) => holdsAny(n, w, reading))),
  // its start is enough: 7.6 is on the way to 7.62
  decimals: typed.length === 0 ? typed : typed.filter((d) => !decimals().some((own) => own.startsWith(d))),
  ...reading,
})

const isEmpty = ({ words, decimals }: Pick<Query, 'words' | 'decimals'>) => words.length + decimals.length === 0

/** Whether the name of a target face, of these parts, starts with the words of a query in any order, with one part more for a unit: "10m Air Rifle Target" is as good for "air rifle 10" as "AIR 11 air rifle, 10 metres". */
function startsWithAll(parts: readonly string[], query: Query): boolean {
  const start = parts.slice(0, (query.texts[0]?.split(' ').length ?? 0) + 1)
  return query.words.every((w) => holdsAny(start, w, query))
}

/** Rank of `r` for a query: 0 a name equals it, 1 a name starts with it, 2 a name holds its words side by side, or that of a target face starts with them in any order, 3 a name holds every word, 4 its names together do, 5 they do with the name of one event; undefined no match. */
function rank(r: Searchable, query: Query): number | undefined {
  const { own, events } = folded(r)
  const missing = missingIn(own, query)
  if (!isEmpty(missing)) return events.some((e) => isEmpty(missingIn(e, missing))) ? 5 : undefined
  const { names, texts } = own
  if (texts.some((n) => query.texts.includes(n))) return 0
  if (texts.some((n) => query.texts.some((q) => n.startsWith(q)))) return 1
  if (
    texts.some((n) => query.texts.some((q) => `${n} `.includes(` ${q}${query.whole && /\p{N}$/u.test(q) ? ' ' : ''}`)))
  )
    return 2
  // only target faces have events
  if (r.events && names.some((n) => startsWithAll(n, query))) return 2
  return names.some((n) => query.words.every((w) => holdsAny(n, w, query))) ? 3 : 4
}

/** {@link rank}, but what holds a number only as the start of a longer one, as 200 yards does for "3x20", comes after all others, unless a name starts with it. */
function placeOf(r: Searchable, query: Query): number | undefined {
  const loose = rank(r, query)
  if (loose === undefined || loose < 2 || !query.hasNumber) return loose
  return rank(r, { ...query, whole: true }) ?? loose + 6
}

/** Whether a name of `r` holds the query as whole words: "Kombi" is in "25 m Kombi Pistole", not in "Kombinationswettbewerb". */
const holdsWhole = (r: Searchable, query: Query) =>
  folded(r).own.names.some((n) => query.texts.some((q) => q.split(' ').every((w) => n.includes(w))))

/** What a name without spaces holds one of when it holds `word`: the word, and with `slip` the half before or after the slip. */
function tracesOf(word: string, slip: boolean): string[] {
  if (!slip || !isLong(word)) return [word]
  const half = Math.floor(word.length / 2)
  // two swapped letters may be the last of one half and the first of the other
  return [word, word.slice(0, half), word.slice(half + 1)]
}

/** Whether `r` may match: a quick look, as every record is asked at every key. */
function mayMatch(r: Searchable, traces: readonly string[][]): boolean {
  const { own, events } = folded(r)
  return traces.every((any) => any.some((s) => own.glued.includes(s) || events.some((e) => e.glued.includes(s))))
}

/** The order of two matches: the first number that differs decides. */
function byOrder({ order: a }: { order: readonly number[] }, { order: b }: { order: readonly number[] }): number {
  for (const [i, n] of a.entries()) if (n !== b[i]) return n - (b[i] ?? 0)
  return 0
}

function matches<T extends Searchable>(records: readonly T[], query: Query, nearOf: (r: T) => number): T[] {
  const traces = query.words.map((spellings) => spellings.flatMap((s) => tracesOf(s, query.slip)))
  return records
    .flatMap((r) => {
      if (!mayMatch(r, traces)) return []
      const at = placeOf(r, query)
      if (at === undefined) return []
      return [{ r, order: [r.own ? 0 : 1, at, r.common ?? 3, nearOf(r), holdsWhole(r, query) ? 0 : 1] }]
    })
    .toSorted(byOrder)
    .map((m) => m.r)
}

/** Records whose names (name, aliases, abbreviation, number, and one of their events) hold every word of `query` in any order, the user's own first, then the best match, then the common ones, then the lowest `nearOf`, as those of a federation the user shot by before foreign ones, then those that hold it as whole words; case, accents, punctuation and spacing do not count. Where none does, a word of five letters or more may have one slip, unless `slips` is false. */
export function search<T extends Searchable>(
  records: readonly T[],
  query: string,
  nearOf: (r: T) => number = () => 0,
  slips = true,
): T[] {
  if (wordsOf(query).length === 0) return []
  const exact = matches(records, queryOf(query, false), nearOf)
  return exact.length > 0 || !slips ? exact : matches(records, queryOf(query, true), nearOf)
}
