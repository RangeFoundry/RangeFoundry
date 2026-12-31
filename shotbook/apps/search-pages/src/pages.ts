/** The HTML of the pages: every number comes from the catalogue or, on a guide, from the guide of the app. */
import {
  type Discipline,
  type DisciplineTarget,
  distanceText,
  type Federation,
  faceIn,
  findById,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  ownDistance,
  scoringOf,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import { type GuideId, guides, textParts } from '@rangefoundry/shotbook-guides'
import { addEnglish, enDiscipline, enFace, loadTranslate, type Translate } from '@rangefoundry/shotbook-texts'
import { type BullShape, bullShapes, centresOf, markShapes, sheetOf } from '@rangefoundry/svg-drawings/target'
import { disciplines, faces, guidePages, languages, type PageLanguage, type Sentences } from './content.ts'

addEnglish(enFace)
addEnglish(enDiscipline)

const site = 'https://rangefoundry.github.io'

type Kind = 'guides' | 'faces' | 'disciplines'
const kinds = ['guides', 'faces', 'disciplines'] as const satisfies readonly Kind[]

const texts = {
  en: {
    guides: 'Guides',
    faces: 'Target faces',
    disciplines: 'Disciplines',
    'guides.about': 'Short answers on groups, chance and scoring.',
    'faces.about': 'A few target faces with their drawing and the size of every ring.',
    'disciplines.about': 'A few disciplines with their distance, their shots and their target.',
    'faces.title': '{name}: ring sizes',
    'disciplines.title': '{name} ({federation}): shots and target',
    diary:
      'Shotbook is a free range diary in the browser. Photograph your target, check the marks, and get your rings.',
    openGuide: 'Open this guide in Shotbook',
    openFace: 'Open this target in Shotbook',
    openDiscipline: 'Open this discipline in Shotbook',
    open: 'Open Shotbook',
    alsoCalled: 'Also called',
    usedBy: 'Some disciplines with this target',
    drawing: 'Drawing: {name}',
    ringSizes: 'Ring sizes',
    across: 'Diameter',
    varies: '{ways}, depending on the discipline',
    whole: 'whole rings',
    covers: '{ten}: the hole covers the whole dot',
    inches: '{mm} ({inches} in)',
    holeSize: 'Size of the hole that counts',
    each: '{n} each',
    dsbToo: 'The DSB uses this target of the ISSF under its own number.',
    rules: 'The rule book of the {federation} is what counts, not this page.',
    rulesLink: 'Rules of the {federation}',
    notAffiliated: 'Shotbook is not affiliated with or endorsed by the {federation}.',
    here10: 'Three ways to score the same hole',
    imprint: 'Imprint / <span lang="de">Impressum</span>',
    privacy: 'Privacy / <span lang="de">Datenschutz</span>',
    start: 'Start page',
    other: 'Deutsch',
  },
  de: {
    guides: 'Anleitungen',
    faces: 'Scheiben',
    disciplines: 'Disziplinen',
    'guides.about': 'Kurze Antworten zu Gruppen, Zufall und Wertung.',
    'faces.about': 'Einige Scheiben mit ihrer Zeichnung und der Größe jedes Rings.',
    'disciplines.about': 'Einige Disziplinen mit Entfernung, Schusszahl und Scheibe.',
    'faces.title': '{name}: Ringgrößen',
    'disciplines.title': '{name} ({federation}): Schüsse und Scheibe',
    diary:
      'Shotbook ist ein kostenloses Schießtagebuch im Browser. Fotografiere deine Scheibe, prüfe die Markierungen und erhalte deine Ringe.',
    openGuide: 'Diese Anleitung in Shotbook öffnen',
    openFace: 'Diese Scheibe in Shotbook öffnen',
    openDiscipline: 'Diese Disziplin in Shotbook öffnen',
    open: 'Shotbook öffnen',
    alsoCalled: 'Heißt auch',
    usedBy: 'Einige Disziplinen mit dieser Scheibe',
    drawing: 'Zeichnung: {name}',
    ringSizes: 'Ringgrößen',
    across: 'Durchmesser',
    varies: '{ways}, je nach Disziplin',
    whole: 'ganze Ringe',
    covers: '{ten}: Das Loch deckt den ganzen Punkt ab',
    inches: '{mm} ({inches} Zoll)',
    holeSize: 'Größe des Lochs, die zählt',
    each: 'je {n}',
    dsbToo: 'Der DSB nutzt diese Scheibe der ISSF unter seiner eigenen Nummer.',
    rules: 'Es gilt das Regelwerk des Verbands ({federation}), nicht diese Seite.',
    rulesLink: 'Regeln: {federation}',
    notAffiliated: 'Shotbook ist unabhängig {from} und wird von {them} nicht empfohlen.',
    here10: 'Drei Arten, dasselbe Loch zu werten',
    imprint: 'Impressum',
    privacy: 'Datenschutz',
    start: 'Startseite',
    other: 'English',
  },
} as const satisfies Record<PageLanguage, Record<string, string>>
type OwnText = keyof (typeof texts)['en']

const folders: Record<PageLanguage, Record<Kind, string>> = {
  en: { guides: 'guides', faces: 'targets', disciplines: 'disciplines' },
  de: { guides: 'de/anleitungen', faces: 'de/scheiben', disciplines: 'de/disziplinen' },
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }
const escaped = (text: string): string => text.replaceAll(/[&<>"]/g, (c) => entities[c] ?? c)

/** `text` with each `{name}` as in `values`; one without a value stops the build. */
function filled(text: string, values: Readonly<Record<string, string | undefined>>): string {
  return text.replaceAll(/\{(\w+)\}/g, (_, name: string) => {
    const value = values[name]
    if (value === undefined) throw new Error(`No value for {${name}} in: ${text}`)
    return value
  })
}

/** A record that has to be there. */
function known<T extends { id: string }>(records: readonly T[], id: string): T {
  const record = findById(records, id)
  if (!record) throw new Error(`${id} is not in the catalogue.`)
  return record
}

/** One page in one language: the words around it are the same for all kinds. */
interface Page {
  kind: Kind
  /** The last part of its address in each language; empty for the list of its kind. */
  slug: Sentences
  title: string
  /** For search engines, and below the title in the list. */
  about: string
  /** The language of its title, where it is another one. */
  titleLanguage?: PageLanguage | undefined
  main: string
}

const pathOf = (language: PageLanguage, kind: Kind, slug = '') =>
  `/${folders[language][kind]}/${slug === '' ? '' : `${slug}/`}`

const langOf = (language: PageLanguage | undefined, own: PageLanguage) =>
  language && language !== own ? ` lang="${language}"` : ''

/** The language of the names of a federation's own disciplines and faces. */
const nameLanguage = (federation: string): PageLanguage | undefined => {
  if (federation === 'issf') return 'en'
  return ['dsb', 'bds', 'bdmp'].includes(federation) ? 'de' : undefined
}

const colours = { black: '#141414', white: '#fff', green: '#2b8a3e' } as const

/** A shape of a face, as the app draws it; its line is as wide in a small drawing as in a large one. */
function zone({ w, h, corner, arch, triangle, x = 0, y = 0, fill, line }: BullShape): string {
  // none of the chosen faces has one
  if (arch || triangle) throw new Error('This drawing has no arch and no triangle yet.')
  const look = `fill="${fill ? colours[fill] : 'none'}" stroke="${line ? colours[line] : 'none'}" vector-effect="non-scaling-stroke"`
  return corner === undefined
    ? `<ellipse cx="${x}" cy="${-y}" rx="${w / 2}" ry="${h / 2}" ${look}/>`
    : `<rect x="${x - w / 2}" y="${-y - h / 2}" width="${w}" height="${h}" rx="${corner}" ${look}/>`
}

function drawing(face: TargetFace, label: string): string {
  const { w, h, cx, cy } = sheetOf(face)
  const bulls = centresOf(face).map(
    (c) => `<g transform="translate(${c.x} ${-c.y})">${bullShapes(face).map(zone).join('')}</g>`,
  )
  return `<svg class="face" role="img" aria-label="${escaped(label)}" viewBox="${cx - w / 2} ${-cy - h / 2} ${w} ${h}">
<rect x="${cx - w / 2}" y="${-cy - h / 2}" width="${w}" height="${h}" fill="#fff"/>${bulls.join('')}${markShapes(face).map(zone).join('')}</svg>`
}

/** One hole over the lines of 8, 9 and 10, the ring that counts in blue: it touches the 10, has its middle in the 9 and lies whole only in the 8. */
function scoredHole(ring: 8 | 9 | 10): string {
  const rings = [7, 8, 9, 10].map(
    (n) =>
      `<circle cx="50" cy="110" r="${40 + 22 * (10 - n)}" fill="${n === ring ? '#a5d8ff' : '#f4f1e8'}" stroke="#333"/>`,
  )
  const numbers = [
    [72, 94, 10],
    [82, 72, 9],
    [82, 47, 8],
  ].map(([x, y, n]) => `<text x="${x}" y="${y}" font-size="11" text-anchor="middle" fill="#222">${n}</text>`)
  const how = {
    10: '<circle cx="50" cy="72" r="2.5" fill="#c92a2a"/>',
    9: '<circle cx="50" cy="59" r="2.5" fill="#c92a2a"/>',
    8: '<circle cx="50" cy="59" r="15" fill="none" stroke="#c92a2a" stroke-width="2.5"/>',
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${rings.join('')}${numbers.join('')}<circle cx="50" cy="59" r="15" fill="#b9a583" fill-opacity=".75" stroke="#111"/>${how[ring]}</svg>`
}

const facts = (rows: readonly (readonly [string, string | undefined])[]): string =>
  `<dl>${rows.flatMap(([name, value]) => (value === undefined ? [] : [`<div><dt>${escaped(name)}</dt><dd>${value}</dd></div>`])).join('')}</dl>`

const paragraph = (text: string) => `<p>${text}</p>`

/** What the pages of one language are made with. */
interface Maker {
  language: PageLanguage
  t: Translate
  own: (key: OwnText, values?: Readonly<Record<string, string | undefined>>) => string
  mm: (value: number) => string
  /** A size on a face of `federation`: its rule book may state it in inches. */
  size: (value: number, federation: string) => string
  faces: readonly TargetFace[]
  disciplines: readonly Discipline[]
  federations: readonly Federation[]
}

/** The values a sentence on a face can name. */
function faceValues(
  { mm, size: sized }: Maker,
  face: TargetFace,
  gauge: number | undefined,
): Record<string, string | undefined> {
  const { rings, blackDiameter: black, federation } = face
  const size = (value: number) => sized(value, federation)
  const [first] = rings
  const steps = rings
    .slice(1)
    .map((r, i) => Math.round(100 * ((rings[i]?.diameter.value ?? 0) - r.diameter.value)) / 100)
  const ten = rings.find((r) => r.value === 10)
  const inBlack = rings.find((r) => r.diameter.value <= black.value)
  return {
    first: first && `${first.value}`,
    outer: first && size(first.diameter.value),
    ten: ten && size(ten.diameter.value),
    // only where it is the same everywhere
    step: new Set(steps).size === 1 ? size(steps[0] ?? 0) : undefined,
    black: size(black.value),
    inBlack: inBlack && `${inBlack.value}`,
    gauge: gauge === undefined ? undefined : mm(gauge),
  }
}

const eventOf = (all: readonly TargetFace[], { faceId, eventId }: DisciplineTarget) =>
  known(all, faceId).events.find((e) => e.id === eventId)

/** The rings on the outer side first, and the inner ten. */
function ringTable({ t, own, size }: Maker, { rings, innerTen, federation }: TargetFace): string {
  const rows = rings.map((r) => [`${r.value}`, r.diameter.value] as const)
  const ten = t('face.innerTen')
  const all = innerTen
    ? [...rows, [innerTen.rule === 'cover' ? own('covers', { ten }) : ten, innerTen.diameter.value] as const]
    : rows
  return `<table><thead><tr><th scope="col">${t('face.ring')}</th><th scope="col">${own('across')}</th></tr></thead>
<tbody>${all.map(([name, value]) => `<tr><th scope="row">${name}</th><td>${size(value, federation)}</td></tr>`).join('')}</tbody></table>`
}

/** The German words for "from it", by the gender of the federation; one that is missing stops the build. */
const fromIt: Readonly<Record<string, readonly [string, string]>> = {
  bdmp: ['vom', 'ihm'],
  bds: ['vom', 'ihm'],
  dsb: ['vom', 'ihm'],
  issf: ['von der', 'ihr'],
  nra: ['von der', 'ihr'],
}

/** What stands below every record: whose rules count, and that nobody of them stands behind the page. */
function aboutRules({ own }: Maker, main: Federation, dsb?: Federation): string {
  const { abbreviation: federation, rules } = main
  const all = dsb ? [main, dsb] : [main]
  const from = all.map(({ id, abbreviation }) => `${fromIt[id]?.[0]} ${abbreviation}`).join(' und ')
  const link = (address: string | undefined, name: string) =>
    address ? ` <a href="${escaped(address)}">${escaped(own('rulesLink', { federation: name }))}</a>` : ''
  return `<section class="small">
${paragraph(escaped(own('rules', { federation })) + link(rules, federation))}
${dsb ? paragraph(escaped(own('dsbToo')) + link(dsb.rules, dsb.abbreviation)) : ''}
${paragraph(escaped(own('notAffiliated', { federation, from, them: dsb ? 'ihnen' : fromIt[main.id]?.[1] })))}
</section>`
}

const appButton = (words: string, address: string) => `<a class="button" href="/shotbook/#/${address}">${words}</a>`

/** What the catalogue says of a face besides its rings. */
function faceFacts(
  { language, t, own, size }: Maker,
  record: TargetFace,
  name: string,
  federation: Federation,
): string {
  // the other names in the catalogue are the German ones people search for
  const more = language === 'de' ? record.aliases : undefined
  const others = [record.name, record.names?.['de'], ...(more ?? [])].flatMap((n) =>
    n === undefined || name.endsWith(n) ? [] : escaped(n),
  )
  const distances = record.events
    .filter((e) => (e.federation ?? record.federation) === record.federation)
    .flatMap((e) => e.distance?.value ?? [])
    .toSorted((a, b) => a - b)
    .map((value) => distanceText(ownDistance(value)))
  const ways = [...new Set(record.events.map((e) => e.scoring))].map((way) => t(`library.scoring.${way}`))
  return facts([
    [t('library.federation'), escaped(`${federation.name} (${federation.abbreviation})`)],
    [own('alsoCalled'), others.length > 0 ? others.join('<br>') : undefined],
    [t('setup.distance'), [...new Set(distances)].join(', ')],
    [t('library.black'), size(record.blackDiameter.value, record.federation)],
    [
      t('library.scoring'),
      escaped(
        ways.length > 1
          ? own('varies', { ways: new Intl.ListFormat(language, { type: 'disjunction' }).format(ways) })
          : ways.join(''),
      ),
    ],
  ])
}

function facePage(maker: Maker, id: string, sentences: Sentences): Page {
  const { language, own } = maker
  const record = known(maker.faces, id)
  const name = nameOf(maker, record)
  const federation = known(maker.federations, record.federation)
  const using = maker.disciplines.filter((d) => d.targets.some((target) => target.faceId === id))
  const gauge = using.flatMap((d) => d.targets.flatMap((target) => eventOf(maker.faces, target)?.gauge ?? []))[0]
  const text = filled(sentences[language], faceValues(maker, record, gauge?.value))
  // the name in the language of the page is the one of its national federation, if it has one there
  const nameIs = record.names?.[language] ? language : nameLanguage(record.federation)
  const isDsbToo = language === 'de' && record.federation === 'issf' && name.startsWith('DSB ')
  return {
    kind: 'faces',
    slug: { en: id, de: id },
    title: name,
    titleLanguage: nameIs,
    about: text,
    main: `<p class="lead">${escaped(text)}</p>
<div class="beside"><figure>${drawing(record, own('drawing', { name }))}</figure><div>
${faceFacts(maker, record, name, federation)}
<h2>${own('ringSizes')}</h2>
${ringTable(maker, record)}</div></div>
${using.length > 0 ? `<h2>${own('usedBy')}</h2><ul>${using.map((d) => `<li>${disciplineLink(maker, d)}</li>`).join('')}</ul>` : ''}
${appButton(own('openFace'), `library/faces/${id}`)}
${aboutRules(maker, federation, isDsbToo ? known(maker.federations, 'dsb') : undefined)}`,
  }
}

const disciplineLink = ({ language, federations }: Maker, { id, name, federation }: Discipline) =>
  `<a href="${pathOf(language, 'disciplines', id)}"${langOf(nameLanguage(federation), language)}>${escaped(name)}</a> (${escaped(known(federations, federation).abbreviation)})`

/** The name of a face on its page. The NRA calls several by a few letters alone. */
function nameOf({ language }: Pick<Maker, 'language'>, face: TargetFace): string {
  const { name } = faceIn(face, language)
  return name.startsWith('No. ') ? `NRA ${name}` : name
}

const isNamedFor = (name: string, distance: string) =>
  name.replaceAll(/\s/g, '').includes(distance.replaceAll(/\s/g, ''))

/** The name of a face as it is called at this distance, as a link where it has a page. */
function faceLink(maker: Maker, id: string, distance: string): string {
  const { language, faces: all } = maker
  const face = known(all, id)
  const usual = nameOf(maker, face)
  const name = isNamedFor(usual, distance) ? usual : (face.aliases?.find((n) => isNamedFor(n, distance)) ?? usual)
  return Object.hasOwn(faces, id) ? `<a href="${pathOf(language, 'faces', id)}">${escaped(name)}</a>` : escaped(name)
}

/** One part of a discipline, or all of them where they are `alike`: then these are their names. A value the whole discipline states stands above all parts. */
function stage(maker: Maker, discipline: Discipline, target: DisciplineTarget, alike?: string): string {
  const { language, t, own, mm } = maker
  const { gauge } = eventOf(maker.faces, target) ?? {}
  const scoring = scoringOf({ ...discipline, targets: [target] }, new Map(maker.faces.map((f) => [f.id, f])))
  const count = (n: number | 'unlimited' | undefined) => (n === 'unlimited' ? t('discipline.unlimited') : n?.toString())
  const inItsLanguage = (text: string) =>
    `<span${langOf(nameLanguage(discipline.federation), language)}>${escaped(text)}</span>`
  const heading =
    target.stage && !alike
      ? `<h2${langOf(nameLanguage(discipline.federation), language)}>${escaped(target.stage)}</h2>`
      : ''
  return `<section>${heading}${facts([
    [t('discipline.stage'), alike && inItsLanguage(alike)],
    [t('library.face'), faceLink(maker, target.faceId, distanceText(discipline.distance))],
    [t('stat.shots'), alike ? own('each', { n: `${target.shots}` }) : count(target.shots)],
    [t('discipline.series'), count(target.seriesShots ?? discipline.seriesShots)],
    [t('discipline.sighters'), count(target.sighters ?? discipline.sighters)],
    [
      t('library.scoring'),
      escaped(
        [...scoring.map((s) => t(`library.scoring.${s}`)), discipline.tenths ? t('score.inTenths') : own('whole')].join(
          ', ',
        ),
      ),
    ],
    [own('holeSize'), gauge && mm(gauge.value)],
  ])}</section>`
}

function disciplinePage(maker: Maker, id: string, sentences: Sentences): Page {
  const { language, t, own } = maker
  const d = known(maker.disciplines, id)
  const federation = known(maker.federations, d.federation)
  const shots = d.targets.reduce((sum, { shots: n }) => {
    if (n === undefined) throw new Error(`${id} has a part without a number of shots.`)
    return sum + n
  }, 0)
  const [first] = d.targets
  if (!first) throw new Error(`${id} has no target.`)
  const series = new Set(d.targets.map((target) => target.seriesShots ?? d.seriesShots))
  const [each] = series
  const text = filled(sentences[language], {
    name: d.name,
    shots: `${shots}`,
    distance: distanceText(d.distance),
    series: series.size === 1 && each !== undefined ? `${each}` : undefined,
    // in tenths a shot can be worth more than its ring
    most: d.tenths ? undefined : (10 * shots).toLocaleString(language),
    ten: faceValues(maker, known(maker.faces, first.faceId), undefined)['ten'],
  })
  // the same table for each position says nothing new
  const isAlike =
    d.targets.length > 1 && new Set(d.targets.map((target) => JSON.stringify({ ...target, stage: '' }))).size === 1
  const stages = isAlike
    ? stage(maker, d, first, d.targets.map((target) => target.stage).join(', '))
    : d.targets.map((target) => stage(maker, d, target)).join('\n')
  const drawn = [...new Set(d.targets.map((target) => target.faceId))].map((faceId) =>
    drawing(known(maker.faces, faceId), own('drawing', { name: faceIn(known(maker.faces, faceId), language).name })),
  )
  return {
    kind: 'disciplines',
    slug: { en: id, de: id },
    title: d.name,
    titleLanguage: nameLanguage(d.federation),
    about: text,
    main: `<p class="lead">${escaped(text).replace(escaped(d.name), (name) => `<span${langOf(nameLanguage(d.federation), language)}>${name}</span>`)}</p>
<div class="beside"><figure>${drawn.join('')}</figure><div>
${facts([
  [t('library.federation'), escaped(`${federation.name} (${federation.abbreviation})`)],
  [t('discipline.number'), d.number && escaped(d.number)],
  [t('setup.distance'), distanceText(d.distance)],
  [t('stat.shots'), d.targets.length > 1 ? `${shots}` : undefined],
])}
${stages}</div></div>
${appButton(own('openDiscipline'), `library/disciplines/${id}`)}
${aboutRules(maker, federation)}`,
  }
}

/** A text of a guide without a word on what was shot with, and without what is about sessions in the app. */
const plain = (text: string) =>
  text
    .replaceAll('the same rifle', 'the same setup')
    .replaceAll('demselben Gewehr', 'demselben Aufbau')
    .replaceAll(/; (?:if that gives several groups|werden es mehrere Gruppen), [^.]+/g, '')

function guidePage({ language, t, own }: Maker, id: GuideId, content: NonNullable<(typeof guidePages)[GuideId]>): Page {
  const guide = guides[language].guides[id]
  const say = (text: string) =>
    textParts(plain(text), t)
      .map(({ kind, text: part }) => (kind === 'plain' ? escaped(part) : `<b>${escaped(part)}</b>`))
      .join('')
  const at = <T>(all: readonly T[], i: number): T => {
    const one = all[i]
    if (one === undefined) throw new Error(`The guide ${id} has no part ${i} in ${language}.`)
    return one
  }
  const steps = content.steps.map((i) => at(guide.steps, i))
  const points = content.points.map((i) => at(guide.more?.points ?? [], i))
  const ways = (id === 'score' ? ([10, 9, 8] as const) : []).map(
    (ring, i) =>
      `<figure>${scoredHole(ring)}<figcaption>${say(at(guide.more?.pictures ?? [], i).caption ?? '')}</figcaption></figure>`,
  )
  return {
    kind: 'guides',
    slug: content.slug,
    title: t(`guide.title.${id}`),
    about: guide.result,
    main: `<p class="lead">${escaped(content.opening[language])}</p>
${ways.length > 0 ? `<h2>${own('here10')}</h2><div class="ways">${ways.join('')}</div>` : ''}
${steps.map(({ text, note }) => `<h2>${say(text)}</h2>${note ? paragraph(say(note)) : ''}`).join('\n')}
${points.length > 0 ? `<h2>${escaped(id === 'score' ? t('library.scoring') : (guide.more?.title ?? ''))}</h2><ul>${points.map((p) => `<li>${say(p)}</li>`).join('')}</ul>` : ''}
${appButton(own('openGuide'), `guide/${id}`)}`,
  }
}

/** The list of a kind: only what has a page. */
const listPage = ({ language, own }: Maker, kind: Kind, pages: readonly Page[]): Page => ({
  kind,
  slug: { en: '', de: '' },
  title: own(kind),
  about: own(`${kind}.about`),
  main: `<p class="lead">${own(`${kind}.about`)}</p>
<ul class="list">${pages
    .map(
      (p) =>
        `<li><a href="${pathOf(language, kind, p.slug[language])}"${langOf(p.titleLanguage, language)}>${escaped(p.title)}</a></li>`,
    )
    .join('')}</ul>
${paragraph(own('diary'))}
${appButton(own('open'), '')}`,
})

/** The title of the tab and of a preview: it says what the page has. */
function longTitle({ own, federations, disciplines: all }: Maker, { kind, slug, title }: Page): string {
  if (slug.en === '') return title
  if (kind === 'faces') return own('faces.title', { name: title })
  if (kind === 'guides') return title
  const { abbreviation: federation } = known(federations, known(all, slug.en).federation)
  return own('disciplines.title', { name: title, federation })
}

function headOf(maker: Maker, page: Page): string {
  const { language } = maker
  const { kind, slug, about } = page
  const title = longTitle(maker, page)
  const address = (l: PageLanguage) => site + pathOf(l, kind, slug[l])
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaped(`${title} | Shotbook`)}</title>
<meta name="description" content="${escaped(about)}">
<meta name="color-scheme" content="light dark">
<link rel="canonical" href="${address(language)}">
${languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${address(l)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${address('en')}">
<link rel="icon" type="image/png" href="/icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="RangeFoundry">
<meta property="og:locale" content="${{ en: 'en_US', de: 'de_DE' }[language]}">
<meta property="og:title" content="${escaped(title)}">
<meta property="og:description" content="${escaped(about)}">
<meta property="og:url" content="${address(language)}">
<meta property="og:image" content="${site}/shotbook/screenshots/preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/tokens.css">
<link rel="stylesheet" href="/pages.css">
</head>`
}

function html(maker: Maker, page: Page): string {
  const { own, language } = maker
  const { kind, slug, title, titleLanguage, main } = page
  const other = language === 'en' ? 'de' : 'en'
  return `<!DOCTYPE html>
<html lang="${language}">
${headOf(maker, page)}
<body>
<header>
<nav><a href="${language === 'en' ? '/' : '/de/'}">Shotbook</a>${slug.en === '' ? '' : ` <span aria-hidden="true">›</span> <a href="${pathOf(language, kind)}">${own(kind)}</a>`}</nav>
<a href="${pathOf(other, kind, slug[other])}" lang="${other}" hreflang="${other}">${own('other')}</a>
</header>
<main>
<h1${langOf(titleLanguage, language)}>${escaped(title)}</h1>
${main}
</main>
<footer>
${kinds.map((k) => `<a href="${pathOf(language, k)}">${own(k)}</a>`).join('\n')}
<a href="/shotbook/#/imprint">${own('imprint')}</a>
<a href="/shotbook/#/privacy">${own('privacy')}</a>
</footer>
</body>
</html>
`
}

const style = `/* Albert Sans: Copyright 2021 The Albert Sans Project Authors, SIL Open Font License 1.1, see /fonts/OFL.txt */
@font-face { font-family: "Albert Sans"; src: url(/fonts/albert-sans-latin-wght-normal.woff2) format("woff2"); font-weight: 100 900; font-display: swap; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--surface); color: var(--ink); font: 400 1.125rem/1.6 "Albert Sans", system-ui, sans-serif; overflow-wrap: anywhere; }
header, main, footer { max-width: 60rem; margin: 0 auto; padding: 1rem 1.5rem; }
header, footer { display: flex; flex-wrap: wrap; gap: 0 1.5rem; font-size: 1rem; }
header { justify-content: space-between; }
header a, footer a, .list a { display: inline-block; min-width: 44px; min-height: 44px; padding: .6rem 0; }
footer { margin-top: 2rem; color: var(--muted); }
a { color: inherit; text-underline-offset: .2em; }
a:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
h1 { margin: .5rem 0 1rem; font-size: clamp(1.75rem, 5vw, 2.75rem); font-weight: 400; line-height: 1.2; }
h2 { margin: 1.75rem 0 .5rem; font-size: 1.25rem; font-weight: 650; line-height: 1.35; }
h2::first-letter { text-transform: uppercase; }
p, li { max-width: 42rem; }
p, dl, figure { margin: 0 0 1rem; }
ul { margin: 0 0 1rem; padding-left: 1.25rem; }
li { margin-bottom: .5rem; }
.list { padding: 0; list-style: none; }
.list li { margin: 0; }
.lead { font-size: 1.25rem; }
.small { margin-top: 1.5rem; color: var(--muted); font-size: 1rem; }
.face { display: block; width: 100%; margin-bottom: 1rem; border: 1px solid var(--control-line); }
dl > div { display: flex; flex-wrap: wrap; gap: 0 1rem; padding: .4rem 0; border-bottom: 1px solid var(--line); }
dt { flex: 0 1 9rem; color: var(--muted); }
dd { flex: 1 1 8rem; min-width: 0; margin: 0; }
table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
th, td { padding: .4rem 0; border-bottom: 1px solid var(--line); text-align: left; font-weight: 400; }
thead th { color: var(--muted); }
th { hyphens: auto; }
td, th:last-child { text-align: right; }
td { overflow-wrap: normal; }
.ways { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr)); gap: 1.5rem; }
.ways svg { display: block; width: 100%; max-width: 16rem; margin-bottom: .5rem; }
.button { display: inline-block; margin: 1rem 0; padding: .65rem 1.25rem; border-radius: .5rem; background: var(--accent); color: var(--on-accent); font-weight: 600; text-decoration: none; }
.button:hover { background: var(--accent-hover); }
@media (min-width: 48rem) { .beside { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2.5rem; align-items: start; margin-top: 1.5rem; } }
`

/** Every file by its path from the root of the site, and the addresses for the sitemap. All of it is made before anything is written. */
export async function build(): Promise<{ files: ReadonlyMap<string, string>; addresses: string[] }> {
  const [allFaces, allDisciplines, federations] = await Promise.all([
    loadTargetFaces(),
    loadDisciplines(),
    loadFederations(),
  ])
  const files = new Map([['pages.css', style]])
  const addresses: string[] = []
  for (const language of languages) {
    const number = (value: number) => value.toLocaleString(language, { maximumFractionDigits: 2 })
    const mm = (value: number) => `${number(value)}\u00a0mm`
    const maker: Maker = {
      language,
      t: await loadTranslate(language),
      own: (key, values = {}) => filled(texts[language][key], values),
      mm,
      size: (value, federation) =>
        federation === 'nra'
          ? filled(texts[language].inches, { mm: mm(value), inches: number(value / 25.4) })
          : mm(value),
      faces: allFaces,
      disciplines: Object.keys(disciplines).map((id) => known(allDisciplines, id)),
      federations,
    }
    const made: Record<Kind, Page[]> = {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of guidePages are GuideId
      guides: Object.entries(guidePages).map(([id, content]) => guidePage(maker, id as GuideId, content)),
      faces: Object.entries(faces).map(([id, sentences]) => facePage(maker, id, sentences)),
      disciplines: Object.entries(disciplines).map(([id, sentences]) => disciplinePage(maker, id, sentences)),
    }
    for (const kind of kinds)
      for (const page of [listPage(maker, kind, made[kind]), ...made[kind]]) {
        const path = pathOf(language, kind, page.slug[language])
        files.set(`${path.slice(1)}index.html`, html(maker, page))
        addresses.push(site + path)
      }
  }
  return { files, addresses }
}
