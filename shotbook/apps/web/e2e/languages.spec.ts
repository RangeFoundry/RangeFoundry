/** The main flows in another language: no English text is left on the screens, and no text is cut off. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import {
  faceIn,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
} from '@rangefoundry/range-catalog'
import { guides } from '@rangefoundry/shotbook-guides'
import { type Language, languageNames, loadTranslate, type Translate } from '@rangefoundry/shotbook-texts'
import { imprintScope } from '@rangefoundry/shotbook-texts/imprint'
import { authority, privacyPolicies } from '@rangefoundry/shotbook-texts/privacy'
import type { Texts } from '../../../packages/texts/src/text.ts'
import { cs } from '../../../packages/texts/src/text-cs.ts'
import { de } from '../../../packages/texts/src/text-de.ts'
import { es } from '../../../packages/texts/src/text-es.ts'
import { fr } from '../../../packages/texts/src/text-fr.ts'
import { it as italian } from '../../../packages/texts/src/text-it.ts'
import { pl } from '../../../packages/texts/src/text-pl.ts'
import { sv } from '../../../packages/texts/src/text-sv.ts'
import { imprint, shareUrl } from '../playwright.config.ts'
import { fileAction, readQuestion, withoutPickers } from './app.ts'
import { pressAdd, searching } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const federations = await loadFederations()
const disciplines = await loadDisciplines()
const names = (records: readonly { name: string }[]) => records.map((r) => r.name)
const longestFirst = (all: readonly string[]) => all.toSorted((a, b) => b.length - a.length)
/** Names that stay as their rulebooks write them, longest first: one can hold another. */
const catalogue = longestFirst([
  ...(await loadCartridges()).flatMap(({ name, aliases = [], sheet }) => [
    name,
    ...aliases,
    // the number of its C.I.P. table; a shorter one is no word anyway
    ...(sheet && sheet.table.length > 2 ? [sheet.table] : []),
  ]),
  ...disciplines.flatMap((d) => [d.name, d.number ?? d.name, ...d.targets.flatMap((target) => target.stage ?? [])]),
  ...federations.flatMap((f) => [f.name, f.abbreviation]),
  ...federations.flatMap((f) =>
    [f.website, f.rules].flatMap((l) => (l ? [new URL(l).hostname.replace(/^www\./, '')] : [])),
  ),
])
const faces = await loadTargetFaces()
/** With the target faces as the language calls them. */
const catalogueIn = (language: Language) =>
  longestFirst([...catalogue, ...names(faces.map((f) => faceIn(f, language)))])

type Row = Partial<Record<string, string>>
/** Every row of the lists of ammunition and guns. */
const products = ['names', 'guns'].flatMap((list) => {
  const folder = join(import.meta.dirname, '../src/lists', list)
  return readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => Object.values<Row[]>(JSON.parse(readFileSync(join(folder, f), 'utf8'))).flat())
})
const makerNames = new Map(products.map(({ id, name }) => [id, name]))
/** The names of products, with and without their maker: too many to look for each within a text. */
const productNames = products.flatMap(({ name = '', makerId }) =>
  makerId === undefined ? [name] : [name, `${makerNames.get(makerId)} ${name}`],
)
const bulletTypes = longestFirst([...new Set(products.flatMap((p) => p['bulletType'] ?? []))])

const unread = new Set((await loadCartridgeRules()).flatMap((r) => (r.read ? [] : r.disciplines)))
/** A discipline whose rule was not read in the federation's own book, with one target face, no 50 m rifle one: from the data, as each reading leaves fewer. */
const unreadDiscipline = disciplines.find(({ id, targets: [first, ...others] }) => {
  const one = first !== undefined && others.every((o) => o.faceId === first.faceId)
  return unread.has(id) && one && first.faceId !== 'issf-50m-rifle'
})

/** A no-break space, which holds a number and its unit together, reads as any other. */
const plainSpaces = (text: string) => text.replaceAll('\u00a0', ' ')

const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`)

/** Each text of a language as a pattern, whole and for each part between bold marks and links; a placeholder is a group. */
const patternsOf = (texts: Readonly<Record<string, string | object>>, language: Language): RegExp[] =>
  [
    ...Object.values(texts).flatMap((text) => (typeof text === 'string' ? [text] : Object.values<string>({ ...text }))),
    imprintScope[language],
    ...Object.values(privacyPolicies[language]).flatMap((part) =>
      typeof part === 'string' ? [part] : [part.title, ...part.text],
    ),
  ]
    .flatMap((text) => [text, ...text.split(/\*\*|\{owner\}/)])
    .map((part) => plainSpaces(part).trim())
    .filter((part) => /\p{L}{2}/u.test(part))
    .map(
      (part) =>
        new RegExp(
          `^${part
            .split(/\{\w+\}/)
            .map(escaped)
            .join('(.*)')}$`,
          'su',
        ),
    )

/** No word at all: numbers, units, marks and single letters. */
const isPlain = (text: string) => !/\p{L}{3}/u.test(text.replaceAll(/(?<!\p{L})(MOA|mrad|mil|CEP|CSV)(?!\p{L})/gu, ''))

/** A check of one text: from the language's file, whose placeholder values are checked too, or data. */
function checkerOf(texts: Texts, language: Language): (text: string) => boolean {
  // the score of a session says of how many groups it is
  const scoreIn = `${texts['stat.score']} ${texts['sessions.scoreIn']}`
  const patterns = patternsOf({ ...texts, 'sessions.scoreIn': scoreIn }, language)
  const months = (['long', 'short'] as const).flatMap((month) =>
    Array.from({ length: 12 }, (_, m) =>
      new Date(2026, m, 1).toLocaleDateString(language, { day: 'numeric', month }).replace(/^1\.? /, ''),
    ),
  )
  const { labels, guides: ofLanguage } = guides[language]
  const country = new Intl.DisplayNames([language], { type: 'region' })
  const countries = federations.flatMap((f) => (f.country === 'international' ? [] : [country.of(f.country) ?? '']))
  const data = [
    // the words of the list of guides
    labels.start,
    labels.others,
    ...Object.values(ofLanguage).map((g) => g.result),
    // before a number of the catalogue can match a part of them
    ...Object.values(imprint),
    authority,
    '1.json',
    ...catalogueIn(language),
    ...bulletTypes,
    ...months,
    ...countries,
    ...Object.values(languageNames),
    // for visitors from Germany beside the words of each language
    'Impressum',
    'Datenschutz',
    'Shotbook by RangeFoundry',
    'Shotbook',
  ].map((name) => new RegExp(String.raw`(?<!\p{L})${escaped(plainSpaces(name))}(?!\p{L})`, 'gu'))
  // each part once: a list of 30 names splits in more ways than can be tried
  const answers = new Map(productNames.map((name) => [plainSpaces(name), true]))
  const isKnown = (text: string): boolean => {
    const clean = plainSpaces(text).trim()
    const known = answers.get(clean) ?? judge(clean)
    answers.set(clean, known)
    return known
  }
  /** A name with a text about it in brackets: "Geschw. Mittel (schneller)". */
  const isNoted = (text: string): boolean => {
    const [, name, note] = /^([^()]+) \(([^()]+)\)$/.exec(text) ?? []
    return name !== undefined && note !== undefined && isKnown(name) && isKnown(note)
  }
  const judge = (clean: string): boolean => {
    if (isPlain(clean)) return true
    const isText = patterns.some((p) => {
      const values = p.exec(clean)?.slice(1)
      return values?.every((v) => v.length < clean.length && isKnown(v)) ?? false
    })
    // a label can join texts and values: "Scheibe: 50m Rifle Target"
    return (
      isText ||
      isNoted(clean) ||
      // a label can end with its unit in brackets, a filter's option with its count, or with the letters of the compared it is about
      (/ \((mm|°C|\d+|[A-D](, [A-D])*)\)$/.test(clean) && isKnown(clean.replace(/ \([^)]+\)$/, ''))) ||
      // or a value after its name: "Geschw. Mittel 896", whose unit is the next placeholder, or "Beste Gruppe 69,3 mm"
      (/ \d[\d.,]*( mm)?$/.test(clean) && isKnown(clean.replace(/ \d[\d.,]*( mm)?$/, ''))) ||
      // or stand behind another text
      (clean.startsWith('· ') && isKnown(clean.slice(2))) ||
      // or two sentences, each a text of its own
      [...clean.matchAll(/: |, |; | · |\n|(?<=\.) /g)].some(
        ({ index, 0: mark }) => isKnown(clean.slice(0, index)) && isKnown(clean.slice(index + mark.length)),
      )
    )
  }
  // the id of a shared photo, before a name can match a part of it
  data.unshift(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g)
  return (text) => isKnown(text) || isKnown(data.reduce((rest, name) => rest.replaceAll(name, '#'), plainSpaces(text)))
}

/** Every text a user can see or hear on the screen. */
const textsOn = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const found = new Set<string>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const { parentElement, textContent } = walker.currentNode
      if (textContent?.trim() && !parentElement?.closest('script, style, textarea[aria-hidden]'))
        found.add(textContent.trim())
    }
    for (const e of document.querySelectorAll(':is([aria-label], [placeholder], [title], [alt]):not([aria-hidden])'))
      for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
        const text = e.getAttribute(name)?.trim()
        if (text) found.add(text)
      }
    return [...found]
  })

/** Texts `within` a part of the page that are cut off, and those past the edge of the window. */
const cutOff = (page: Page, language: Language, within = 'body'): Promise<string[]> =>
  page.evaluate(
    ([part, known]) =>
      [...document.querySelectorAll<HTMLElement>(`${part} *`)]
        .filter(
          (e) =>
            e.checkVisibility() &&
            e.textContent?.trim() &&
            !e.closest('svg, .mantine-TableScrollContainer-scrollContainer'),
        )
        .filter((e) => {
          // text for screen readers only is one pixel wide
          if (e.clientWidth <= 1) return false
          // a pinned label is as wide as its value, so it is cut while there is none
          if (e.closest('.stats-strip-cells') && e.nextElementSibling?.textContent === '–') return false
          // a picked name ends with an ellipsis where it is too long
          if (getComputedStyle(e).textOverflow === 'ellipsis' && known.includes(e.textContent ?? '')) return false
          // the label of a field reaches into the one beside it
          if (e.matches('.mantine-InputWrapper-root') && e.scrollWidth > e.clientWidth + 1) return true
          const clips = getComputedStyle(e).overflowX !== 'visible' && getComputedStyle(e).overflowX !== 'auto'
          // these rows scroll to the side
          const isPast =
            !e.closest('.picker-groups, [role="tablist"]') && e.getBoundingClientRect().right > innerWidth + 1
          return (clips && e.scrollWidth > e.clientWidth + 1) || isPast
        })
        .map((e) => `${e.className}, ${e.scrollWidth} in ${e.clientWidth} px: ${e.textContent?.slice(0, 60)}`),
    [within, catalogueIn(language)] as const,
  )

const languages = { cs, de, es, fr, it: italian, pl, sv } satisfies Partial<Record<Language, Texts>>

interface Walk {
  page: Page
  t: Translate
  /** Looks for other text and for text cut off, the latter only in `area` when given, and keeps a picture. */
  check: (name: string, area?: string) => Promise<void>
}

const press = ({ page }: Walk, name: string) => page.getByRole('button', { name, exact: true }).click()

async function closeDialog({ page }: Walk): Promise<void> {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

const place = ({ page, t }: Walk, key: 'nav.settings' | 'nav.guide' | 'nav.library' | 'nav.stats' | 'nav.sessions') =>
  page
    .getByRole('navigation', { name: t('nav.places') })
    .filter({ visible: true })
    .getByRole('link', { name: t(key) })
    .click()

async function newGroup(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await check('sessions-empty')
  await press(walk, t('sessions.withoutPhoto'))
  await expect(page.getByRole('heading', { name: t('group.defaultName', { n: 1 }), level: 1 })).toBeVisible()
  await check('group-empty')
  await openSetup(walk)
  const setup = page.getByRole('group', { name: t('setup.label') })
  for (const key of ['setup.cartridge', 'setup.face', 'setup.distance', 'setup.discipline'] as const) {
    await setup.getByRole('button', { name: t(key) }).click()
    // on a phone over the sheet of the setup
    await expect(page.getByRole('dialog', { name: t(key) })).toBeVisible()
    await check(key)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: t(key) })).toHaveCount(0)
  }
  await closeSetup(walk)
}

/** A discipline that offers its distance and face in place of those set, one with a long list of numbers, and what it says of cartridges. */
async function pickDiscipline(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await openSetup(walk)
  const setup = page.getByRole('group', { name: t('setup.label') })
  const find = async (key: 'setup.face' | 'setup.discipline', query: string) => {
    await setup.getByRole('button', { name: t(key) }).click()
    await page
      .getByRole('dialog', { name: t(key) })
      .getByRole('searchbox')
      .fill(query)
  }
  await find('setup.face', 'issf 50m rifle')
  await page.getByRole('searchbox').press('Enter')
  // the discipline below offers its own in place of it
  await setup.getByRole('button', { name: t('setup.distance') }).click()
  await page
    .getByRole('dialog', { name: t('setup.distance') })
    .getByRole('textbox')
    .fill('50')
  await page.keyboard.press('Enter')
  await find('setup.discipline', 'dsb 1.40')
  await check('discipline-found')
  // a line too long for its row runs under the star, which clips nothing
  const wide = await page
    .getByRole('dialog')
    .getByRole('listitem')
    .getByRole('button')
    .evaluateAll((rows) => rows.filter((r) => r.scrollWidth > r.clientWidth + 1).map((r) => r.textContent))
  expect.soft(wide, 'rows wider than their place').toEqual([])
  if (!unreadDiscipline) throw new Error('every rule was read: setup.notChecked is shown nowhere')
  const federation = federations.find((f) => f.id === unreadDiscipline.federation)?.abbreviation
  await page.getByRole('searchbox').fill(`${federation} ${unreadDiscipline.name}`)
  await page.getByRole('searchbox').press('Enter')
  await expect(setup.getByRole('button', { name: t('setup.discipline') })).toContainText(unreadDiscipline.name)
  await expect(page.getByRole('button', { name: t('setup.useBoth'), exact: true })).toBeVisible()
  await check('discipline-offer')
  await setup.getByRole('button', { name: t('setup.cartridge') }).click()
  await expect(page.getByText(t('setup.notChecked')).first()).toBeVisible()
  await check('cartridge-limits')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await closeSetup(walk)
}

/** Types shots into the sheet for X and Y, which stays open. */
async function typeShots(walk: Walk, ...xs: string[]): Promise<void> {
  const { page, t } = walk
  const values = page.getByRole('button', { name: t('group.statistics'), exact: true })
  await expect(values).toBeVisible()
  if ((await values.getAttribute('aria-expanded')) === 'false') await values.click()
  await press(walk, t('shot.addByXY'))
  for (const x of xs) {
    await page.getByRole('textbox', { name: 'X (mm)' }).fill(x)
    await page.getByRole('textbox', { name: 'Y (mm)' }).fill('-2')
    await press(walk, t('shot.add'))
  }
}

/** Presses `key` in the menu over an open photo. */
async function photoAction({ page, t }: Omit<Walk, 'check'>, key: 'setup.statistics' | 'photo.scaleAndHoles') {
  await page.getByRole('button', { name: t('session.actions', { session: '' }).trim() }).click()
  await readQuestion(page)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t(key), exact: true })
    .click()
}

/** Shows the setup of the group in its sheet: from its row, or from the line under an open photo or its menu. */
async function openSetup({ page, t }: Walk): Promise<void> {
  const setup = page.getByRole('group', { name: t('setup.label') })
  const row = page
    .locator('button[aria-haspopup="dialog"]')
    .and(page.getByRole('button', { name: new RegExp(`^${escaped(t('setup.statistics'))}`) }))
  const way = row.or(page.locator('#photo-check-setup'))
  await expect(setup.or(way).or(page.locator('.photo-check')).first()).toBeVisible()
  if (await setup.isVisible()) return
  if (await way.isVisible()) await way.click()
  else await photoAction({ page, t }, 'setup.statistics')
  await expect(setup).toBeVisible()
  // the sheet drops the second tap of a double tap at the place of its row
  await readQuestion(page)
}

async function closeSetup({ page, t }: Walk): Promise<void> {
  const sheet = page.getByRole('dialog', { name: t('setup.statistics') })
  if (await sheet.isVisible()) await sheet.getByRole('button', { name: t('done'), exact: true }).click()
  await expect(sheet).toHaveCount(0)
}

async function editShots(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await typeShots(walk, '3', '4')
  await check('shot-form')
  // a label on two lines would push its field down
  const tops = await page
    .getByRole('textbox', { name: /^X |^Y / })
    .evaluateAll((fields) => fields.map((f) => f.getBoundingClientRect().top))
  expect.soft(new Set(tops).size, `X and Y are on one line: ${tops.join(', ')}`).toBe(1)
  await closeDialog(walk)
  const velocities = page.getByRole('button', { name: new RegExp(`^${escaped(t('velocities.title'))} `) })
  // one row leads to the fields while there is nothing in them
  await page
    .locator('main button[aria-expanded="false"]')
    .filter({ hasText: t('velocities.title') })
    .click()
  await velocities.click()
  await check('velocities-empty')
  const field = page
    .getByRole('textbox', { name: t('velocities.field', { unit: 'm/s' }) })
    .and(page.locator('textarea'))
  await field.fill('810 815')
  await press(walk, t('import.add', { n: 2 }))
  await field.fill('812815')
  await check('velocities')
  await field.fill('')
  await press(walk, t('velocity.edit', { n: 1 }))
  await expect(page.getByRole('dialog')).toHaveCount(2)
  await check('velocity-editor')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await press(walk, t('import.action'))
  await page.getByRole('textbox', { name: t('import.paste') }).fill('1, 812.4\n2, 809.1\n3, 815.0')
  await check('import')
  // closing asks before it drops the text
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: t('import.discard.title') })).toBeVisible()
  await check('import-discard')
  await press(walk, t('velocities.discard.action'))
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await closeDialog(walk)
  await check('group')
  await press(walk, t('shot.edit', { n: 1 }))
  await expect(page.getByRole('dialog')).toBeVisible()
  await check('shot-editor')
  await closeDialog(walk)
  await page.getByRole('button', { name: t('session.actions', { session: '' }).trim() }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await check('group-menu')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t('group.rename'), exact: true })
    .click()
  await check('rename')
  await closeDialog(walk)
}

/** The target while its holes are changed, with one picked out: on the narrowest phone each button shows its word. */
async function showTarget(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  // a group that was empty is still open for its first holes
  const holes = page.getByRole('group', { name: t('holes.change') })
  if (!(await holes.isVisible())) await press(walk, t('holes.change'))
  await check('target-holes')
  // the second one lies over the edge of the first
  await holes.locator('[data-mark="1"]').click()
  await expect(holes.getByRole('button', { name: t('holes.delete') })).toBeVisible()
  await check('target-hole')
  const size = page.viewportSize()
  if (size && size.width < 600) {
    await page.setViewportSize({ width: 320, height: size.height })
    const buttons = await holes.locator('button').evaluateAll((all) =>
      all.map((e) => {
        // it cuts its word itself
        const label = e.querySelector('.mantine-Button-label') ?? e
        return [e.textContent, e.getBoundingClientRect().width, label.scrollWidth - label.clientWidth] as const
      }),
    )
    expect
      .soft(
        buttons.filter(([, width, cut]) => width < 44 || cut > 0),
        'under 44 px or cut off at 320 px',
      )
      .toEqual([])
    await page.setViewportSize(size)
  }
  await press(walk, t('done'))
}

/** Narrow phones show each word of the photo's screen, and nothing of it is wider than the screen. */
async function checkPhotoNarrow({ page, t }: Walk): Promise<void> {
  const size = page.viewportSize()
  if (!size || size.width >= 600) return
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: size.height })
    await expect
      .configure({ soft: true })
      .poll(() => cutOff(page, t.language, '.photo-check'), `the photo at ${width} px`)
      .toEqual([])
  }
  await page.setViewportSize(size)
}

async function enterPhoto(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await page.getByRole('button', { name: t('session.actions', { session: '' }).trim() }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t('group.newPhoto') })
    .click()
  await check('photo-pick')
  await readQuestion(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: t('photo.choose') }).click()
  await (await chooser).setFiles(await facePhoto())
  await expect(page.getByRole('group', { name: t('photo.check') })).toBeVisible({ timeout: 30_000 })
  await expect(searching(page, t('photo.searching'))).toBeHidden({ timeout: 90_000 })
  await check('photo-marks')
  await checkPhotoNarrow(walk)
  // the setup names the other faces it may be
  await openSetup(walk)
  await page
    .getByRole('group', { name: t('setup.label') })
    .getByRole('button', { name: new RegExp(`^${escaped(t('setup.face'))}`) })
    .first()
    .click()
  await check('photo-faces')
  await readQuestion(page)
  await page
    .getByRole('dialog', { name: t('setup.face') })
    .getByRole('button', { name: /^NRA / })
    .first()
    .click()
  await closeSetup(walk)
  await expect(searching(page, t('photo.searching'))).toBeHidden({ timeout: 90_000 })
  await expect(page.getByText(t('photo.onlyFaceSaved'))).toBeVisible()
  await check('photo-face-changed')
  await photoAction(walk, 'photo.scaleAndHoles')
  await check('photo-scale-row')
  await press(walk, t('photo.setScale'))
  await check('photo-scale')
  await press(walk, t('scale.back'))
  // between the corners: the zoom buttons take one without marks
  await page.getByRole('group', { name: t('photo.label.marks') }).click({ position: { x: 180, y: 15 } })
  await check('photo-mark-added')
  // leaving asks for the photo first
  await page.goBack()
  await check('photo-discard')
  const leave = page.getByRole('dialog', { name: t('photo.leave.title') })
  await leave.getByRole('button', { name: t('photo.leave.stay'), exact: true }).click()
  await expect(leave).toHaveCount(0)
  await sharePhoto(walk)
  await place(walk, 'nav.settings')
}

/** Adds the shots and says yes to sharing the photo; no server answers, so it stays in the list of the settings. */
async function sharePhoto({ page, t, check }: Walk): Promise<void> {
  await page.getByRole('checkbox', { name: t('share.offer') }).check()
  const forms = [1, 2, 5].map((n) => escaped(t('photo.replaceWith', { n })).replace(String(n), String.raw`\d+`))
  const save = new RegExp(`^(${forms.join('|')})$`)
  // the values to confirm are out of view on the way out: it asks about the scale of the face changed above, a guess
  await page.goBack()
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: save }).click()
  await expect(page.getByRole('dialog').getByText(t('photo.ask.size'))).toBeVisible()
  await check('photo-ask', '[role="dialog"]')
  await readQuestion(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // another face, with shots in the group, asks first
  await page.locator('#photo-check-face .mantine-Button-root').last().click()
  const list = page.getByRole('dialog', { name: t('setup.face') })
  // the one on the photo is the first
  await list.getByRole('listitem').nth(1).getByRole('button').first().click()
  const other = page.getByRole('dialog', { name: t('photo.changeFace.title') })
  await expect(other).toBeVisible()
  await check('photo-change-face', '[role="dialog"]')
  await readQuestion(page)
  await other.getByRole('button', { name: t('cancel'), exact: true }).click()
  await expect(other).toHaveCount(0)
  await pressAdd(page, page.getByRole('button', { name: save }))
  const sheet = page.getByRole('dialog', { name: t('share.title') })
  await expect(sheet.getByRole('img', { name: t('share.preview') })).toBeVisible()
  // a pinned label behind the sheet can be wider than its value
  await check('share', '[role="dialog"]')
  await sheet.getByRole('textbox', { name: t('share.name') }).fill('Shotbook')
  await expect(sheet.getByText(t('share.publicOk.name'))).toBeVisible()
  for (const key of ['share.ownPhoto', 'share.noNames'] as const)
    await sheet.getByRole('checkbox', { name: t(key) }).check()
  await check('share-answered', '[role="dialog"]')
  await sheet.getByRole('button', { name: t('share.send'), exact: true }).click()
  await expect(sheet.getByText(t('share.unknown'))).toBeVisible()
  await check('share-waiting', '[role="dialog"]')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

/** A second session: what the last one had stands there as suggestions. */
async function suggestions(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await fileAction(page, t('sessions.withoutPhoto'), t('session.actions', { session: t('nav.sessions') }))
  await page.getByRole('button', { name: t('session.actions', { session: '' }).trim() }).click()
  await press(walk, t('session.show'))
  await check('session-suggestions')
  const row = (name: 'session.placeAndWeather' | 'session.shared') =>
    page.getByRole('main').getByRole('button', { name: `${t(name)} ` })
  await row('session.placeAndWeather').click()
  await check('session-place')
  await closeDialog(walk)
  await row('session.shared').click()
  await check('session-shared')
  await closeDialog(walk)
  // the last group has only a face: a second suggestion for "Use all"
  await page
    .getByRole('main')
    .getByRole('button', { name: `${t('setup.distance')} ` })
    // that of the photo saved before is suggested, with a button to confirm it
    .first()
    .click()
  // the choice can lie where the button was: a click right after it counts as the second of a double tap
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: '100 m', exact: true }).click()
  await press(walk, t('session.addGroup'))
  const all = page.getByRole('button', { name: t('setup.useAll'), exact: true })
  await openSetup(walk)
  await expect(all).toBeVisible()
  await closeSetup(walk)
  await typeShots(walk, '3')
  await closeDialog(walk)
  await check('group-suggestions')
  await openSetup(walk)
  await page
    .getByRole('group', { name: t('setup.label') })
    .getByRole('button', { name: new RegExp(`^${escaped(t('setup.face'))}`) })
    // in German the button that confirms it starts with the same word
    .first()
    .click()
  await expect(page.getByRole('dialog').getByRole('region', { name: t('setup.recent') })).toBeVisible()
  await check('face-suggestion')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await all.click()
  for (const source of [t('setup.from.before'), t('setup.from.session')])
    await expect(page.getByText(t('setup.notSet', { source }))).toHaveCount(0)
  await closeSetup(walk)
  await place(walk, 'nav.sessions')
  await expect(page.getByRole('heading', { name: t('nav.sessions'), level: 1 })).toBeVisible()
}

async function otherPlaces(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  await expect(page.getByRole('heading', { name: t('nav.settings'), level: 1 })).toBeVisible()
  await check('settings')
  // on a phone one button steps through the three themes, and names each
  const theme = page.getByRole('banner').getByRole('button', { name: `${t('settings.theme')}: ` })
  if (await theme.isVisible())
    for (const name of ['settings.light', 'settings.dark', 'settings.auto'] as const) {
      await theme.click()
      await expect(theme).toHaveAccessibleName(`${t('settings.theme')}: ${t(name)}`)
      await check('theme')
    }
  await press(walk, t('save.onDevice'))
  await check('save-status')
  await closeDialog(walk)
  await page.locator('a[href$="#/imprint"]').first().click()
  await expect(page.getByRole('heading', { name: t('imprint.title'), level: 1 })).toBeVisible()
  const size = page.viewportSize()
  if (!size) throw new Error('the page has no size')
  await page.setViewportSize({ width: 320, height: size.height })
  await check('imprint')
  await page.setViewportSize(size)
  await place(walk, 'nav.settings')
  await page.locator('a[href$="#/privacy"]').first().click()
  await expect(page.getByRole('heading', { name: privacyPolicies[t.language].title, level: 1 })).toBeVisible()
  await page.setViewportSize({ width: 320, height: size.height })
  await check('privacy')
  await page.setViewportSize(size)
  await place(walk, 'nav.guide')
  await expect(page.getByRole('heading', { name: t('guide.title'), level: 1 })).toBeVisible()
  await check('guide')
  for (const key of ['nav.library', 'nav.stats', 'nav.sessions'] as const) {
    await place(walk, key)
    await expect(page.getByRole('heading', { name: t(key), level: 1 })).toBeVisible()
    await check(key)
  }
}

/** Opens what is folded away in the sheet. */
async function unfold(page: Page): Promise<void> {
  const folded = page.getByRole('dialog').locator('.fold-head[aria-expanded="false"]')
  await expect(folded.first()).toBeVisible()
  while ((await folded.count()) > 0) await folded.first().click()
}

/** The weapons: the list of guns, a page of one, the form for one of the user's own, one, its page and the question before it goes. */
async function weapon({ page, t, check }: Walk): Promise<void> {
  await page.goto('./#/library?kind=weapons')
  const add = page.getByRole('button', { name: t('weapon.add') })
  await expect(add).toBeVisible()
  await expect(page.getByRole('main').getByRole('listitem').last()).toBeVisible()
  await check('weapons-listed')
  await page.goto('./#/library/weapons/list:walther-ssp')
  await expect(page.getByRole('button', { name: t('weapon.copy') })).toBeVisible()
  await check('weapon-listed')
  await page.goto('./#/library?kind=weapons')
  await add.click()
  await page
    .getByRole('dialog')
    .getByRole('textbox', { name: t('session.name') })
    .fill('1')
  await unfold(page)
  await check('weapon-form')
  await page.getByRole('button', { name: t('weapon.save') }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '1', exact: true, level: 1 })).toBeVisible()
  await check('weapon')
  await page.getByRole('button', { name: t('change.add') }).click()
  await check('change-form')
  await page
    .getByRole('dialog')
    .getByRole('textbox', { name: t('weapon.notes') })
    .fill('1')
  await page.getByRole('button', { name: t('change.save') }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await check('weapon-changes')
  await page.locator('a[href*="/changes/"]').first().click()
  await expect(page.getByRole('button', { name: t('change.edit') })).toBeVisible()
  await check('change')
  await page.goBack()
  await page.getByRole('button', { name: t('delete'), exact: true }).click()
  await check('weapon-delete')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t('delete'), exact: true })
    .click()
  await expect(page.getByText(t('weapon.deleted'))).toBeVisible()
  await check('weapon-deleted')
}

/** The ammunition: the list, a page of one, the form for one of the user's own with a load, its page and the question before it goes. */
async function ammunition({ page, t, check }: Walk): Promise<void> {
  await page.goto('./#/library?kind=ammunition')
  const add = page.getByRole('button', { name: t('ammunition.add') })
  await expect(add).toBeVisible()
  await expect(page.getByRole('main').getByRole('listitem').last()).toBeVisible()
  await check('ammunition-listed')
  await page.goto('./#/library/ammunition/list:eley-tenex-air-4-5-mm-diabolo-531mg-4490um')
  await expect(page.getByRole('button', { name: t('ammunition.copy') })).toBeVisible()
  await check('ammunition-of-list')
  await page.goto('./#/library?kind=ammunition')
  await add.click()
  const form = page.getByRole('dialog')
  await form.getByRole('textbox', { name: t('session.name') }).fill('1')
  await form.getByRole('combobox', { name: t('ammunition.kind') }).selectOption('pellet')
  await check('ammunition-form-pellet')
  await form.getByRole('combobox', { name: t('ammunition.kind') }).selectOption('load')
  await form.getByRole('textbox', { name: t('ammunition.charge') }).fill('42')
  await unfold(page)
  await check('ammunition-form-load')
  await page.getByRole('button', { name: t('ammunition.save') }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '1', exact: true, level: 1 })).toBeVisible()
  await check('ammunition')
  await page.getByRole('button', { name: t('batch.add') }).click()
  await unfold(page)
  await check('batch-form')
  await page.getByRole('button', { name: t('batch.save') }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await check('batches')
  await page.getByRole('button', { name: t('delete'), exact: true }).click()
  await check('ammunition-delete')
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t('delete'), exact: true })
    .click()
  await expect(page.getByText(t('ammunition.deleted'))).toBeVisible()
  await check('ammunition-deleted')
}

/** A discipline of the user's own: the empty form with what is missing, a copy with all it can have, its page and the question before it goes. */
async function ownDiscipline({ page, t, check }: Walk): Promise<void> {
  const save = page.getByRole('button', { name: t('discipline.save') })
  await page.goto('./#/library/design')
  await page.getByRole('button', { name: t('discipline.more') }).click()
  await save.click()
  await expect(page.getByText(t('field.missing')).first()).toBeVisible()
  await check('design')
  await page.goto('./#/library/disciplines/bds-1101')
  await page.getByRole('link', { name: t('discipline.template') }).click()
  await expect(page.getByRole('heading', { name: t('discipline.add'), level: 1 })).toBeVisible()
  await check('design-copy')
  await save.click()
  await expect(page.getByText(t('discipline.kept'))).toBeVisible()
  await check('own-discipline')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => false })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } })
  })
  await page.getByRole('button', { name: t('link.share'), exact: true }).click()
  const link = page.getByRole('textbox', { name: t('link.byHand') })
  await expect(link).toBeVisible()
  const own = page.url()
  await page.goto(await link.inputValue())
  await expect(page.getByText(t('link.here'))).toBeVisible()
  await check('link')
  await page.goto('./#/library/link?code=5.damaged')
  await expect(page.getByText(t('link.broken'))).toBeVisible()
  await check('link-broken')
  await page.goto(own)
  await page.getByRole('button', { name: t('delete'), exact: true }).click()
  await check('own-discipline-delete')
  await readQuestion(page)
  await page
    .getByRole('dialog')
    .getByRole('button', { name: t('delete'), exact: true })
    .click()
  await expect(page.getByText(t('discipline.deleted'))).toBeVisible()
  await check('own-discipline-deleted')
}

/** Every kind of list with its filters, and a page of each. */
async function library(walk: Walk): Promise<void> {
  const { page, t, check } = walk
  for (const kind of ['faces', 'disciplines', 'federations'] as const) {
    await page.goto(`./#/library?kind=${kind}`)
    await expect(page.getByRole('list').getByRole('link').last()).toBeVisible()
    await check(kind)
    const filters = page.getByRole('button', { name: t('library.filters'), exact: true })
    if (await filters.isVisible()) {
      await filters.click()
      // all open, so that every option is read
      for (const filter of await page.getByRole('dialog').locator('summary').all()) await filter.click()
      await check(`${kind}-filters`)
      await closeDialog(walk)
    }
  }
  for (const path of ['faces/bdmp-1500-reduced', 'disciplines/bdmp-1500-carbine', 'federations/bdmp']) {
    await page.goto(`./#/library/${path}`)
    await expect(page.getByRole('main').getByRole('table').first()).toBeVisible()
    await check(path.replace('/', '-'))
  }
  await weapon(walk)
  await ammunition(walk)
  await ownDiscipline(walk)
  await page.goto('./#/library?kind=disciplines&cartridge=9-mm-luger&rules=check')
  await expect(page.getByRole('list').getByRole('link').last()).toBeVisible()
  await check('disciplines-of-cartridge')
  // a drawing with a belt, one with notes, a shotshell in several lengths, a simple outline, a cartridge without dimensions and a pellet
  for (const id of ['300-win-mag', '454-casull', '12', '7-x-67-r-luyven', '50-gi', '4-5-mm-diabolo', '10']) {
    await page.goto(`./#/library/cartridges/${id}`)
    await expect(page.getByRole('heading', { name: t('library.disciplines') })).toBeVisible()
    await expect(page.getByText(t('cartridge.notJudged'))).toBeVisible()
    await check(`cartridge-${id}`)
  }
  await page.goto('./#/library/disciplines/dsu-dlg-1')
  await expect(page.getByRole('heading', { name: t('discipline.pellets') })).toBeVisible()
  await check('discipline-pellets')
}

/** A file with three groups named by number, the second faster, the third at another distance. */
function threeGroups(info: TestInfo): string {
  const path = info.outputPath('1.json')
  const groups = [100, 100, 50].map((distance, i) => ({
    id: `g${i}`,
    name: String(i + 1),
    faceId: 'issf-50m-rifle',
    aim: { x: 0, y: 0 },
    distance,
    shots: [0, 1, 2, 3, 4].map((n) => ({ x: n / 100, y: (n % 2) / 100 })),
    velocities: [0, 1, 2, 3, 4].map((n) => ({ velocity: 800 + 3 * n + (i === 1 ? 90 : 0) })),
  }))
  const sessions = [{ id: 's', date: '2026-11-14', distance: 100, groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  return path
}

/** Looks at a screen in `language` for other text and for text cut off `within` a part. */
function checksOf(page: Page, language: keyof typeof languages, within = 'body'): Walk['check'] {
  const isKnown = checkerOf(languages[language], language)
  return async (name, area = within) => {
    // let transitions settle before the scan
    await page.waitForTimeout(300)
    const screen = `${name}-${language}`
    expect
      .soft(
        (await textsOn(page)).filter((text) => !isKnown(text)),
        `${screen}: other text`,
      )
      .toEqual([])
    expect.soft(await cutOff(page, language, area), `${screen}: cut off`).toEqual([])
  }
}

/** The app in `language`, at its first place. `setupOnly`: looks for text cut off in the setup bar and the dialogs only. */
async function open(page: Page, language: keyof typeof languages, setupOnly = false): Promise<Walk> {
  const t = await loadTranslate(language)
  const within = setupOnly ? `:is([role="group"][aria-label="${t('setup.label')}"], [role="dialog"])` : 'body'
  await withoutPickers(page)
  await page.goto('./')
  await expect(page.getByRole('heading', { name: t('nav.sessions'), level: 1 })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.lang)).toBe(language)
  return { page, t, check: checksOf(page, language, within) }
}

/** On the list: the actions of a session, and its file opened while the session is there. */
async function oneSessionFile({ page, t, check }: Walk, path: string): Promise<void> {
  const item = async (key: 'session.saveFile' | 'session.duplicate' | 'delete') => {
    const name = t('session.actions', { session: '' }).trim()
    // not the menu of the list itself
    await page.getByRole('listitem').getByRole('button', { name }).first().click()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    if (key === 'session.saveFile') await check('session-actions')
    await sheet.getByRole('button', { name: t(key), exact: true }).click()
    await expect(sheet.getByText(t('session.duplicate'), { exact: true })).toHaveCount(0)
  }
  const download = page.waitForEvent('download')
  await item('session.saveFile')
  await (await download).saveAs(path)
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, t('file.open'), t('session.actions', { session: t('nav.sessions') }))
  await (await chooser).setFiles(path)
  await expect(page.getByRole('dialog', { name: t('file.same.title') })).toBeVisible()
  await check('same-session')
  await page.getByRole('button', { name: t('file.same.replace'), exact: true }).click()
  await expect(page.getByText(t('file.replaced'))).toBeVisible()
  await check('session-replaced')
  await item('session.duplicate')
  await expect(page.getByText(t('session.duplicated'))).toBeVisible()
  await check('session-duplicated')
  await item('delete')
  await check('session-delete')
}

for (const language of ['cs', 'de', 'es', 'fr', 'it', 'pl', 'sv'] as const)
  test.describe(`in ${language}`, () => {
    // the app that can share photos has every text
    test.use({ locale: language, baseURL: shareUrl })

    const begin = async (page: Page, info: TestInfo): Promise<Walk> => {
      test.skip(info.project.name === 'desktop' && language !== 'de', 'the phone has the least room')
      test.setTimeout(120_000)
      await page.addInitScript(() => {
        window.turnstile = {
          render: (_, options) => {
            setTimeout(() => options.callback('token'))
            return 'widget'
          },
          remove: () => undefined,
        }
      })
      return open(page, language)
    }

    test('the main flows show no English and cut nothing off', async ({ page }, info) => {
      const walk = await begin(page, info)
      await newGroup(walk)
      await editShots(walk)
      await showTarget(walk)
      await enterPhoto(walk)
      await otherPlaces(walk)
      await suggestions(walk)
      await oneSessionFile(walk, info.outputPath('one.shotbook.json'))
    })

    test('the setup cuts nothing off at 320 px', async ({ page }, info) => {
      test.skip(info.project.name === 'desktop', 'a phone is as narrow')
      test.setTimeout(90_000)
      await page.setViewportSize({ width: 320, height: 640 })
      // shortcut: the setup only, the rest of the group has older texts cut at 320 px; the whole page once they fit
      const walk = await open(page, language, true)
      await newGroup(walk)
      await pickDiscipline(walk)
    })

    test('the library shows no English and cuts nothing off', async ({ page }, info) => {
      await library(await begin(page, info))
    })

    test('Compare shows no English and cuts nothing off', async ({ page }, info) => {
      test.skip(info.project.name === 'desktop' && language !== 'de', 'the phone has the least room')
      test.setTimeout(90_000)
      const { t, check } = await open(page, language)
      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: t('file.open') }).click()
      await (await chooser).setFiles(threeGroups(info))
      await expect(page.getByRole('link', { name: /2026/ })).toBeVisible()
      for (const [name, search] of [
        ['none', ''],
        ['one-session', '?kind=sessions'],
        ['gone', '?pick=["s/g0","s/x"]'],
        ['two', '?pick=["s/g0","s/g1"]'],
        ['three', '?pick=["s/g0","s/g1","s/g2"]'],
      ] as const) {
        await page.goto(`./#/compare${search}`)
        await expect(page.getByRole('heading', { name: t('nav.compare'), level: 1 })).toBeVisible()
        if (name === 'two') await page.getByText(t('compare.how')).click()
        await check(`compare-${name}`)
      }
      // the values of three groups fit without scrolling sideways
      const table = page.getByRole('region', { name: t('compare.compared') })
      expect.soft(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
      await page.getByRole('button', { name: t('compare.change') }).click()
      await check('compare-list')
    })
  })

test('the settings change the language at once and keep it; the device language is the way back', async ({ page }) => {
  await page.goto('./#/settings')
  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible()
  await page.getByRole('combobox', { name: 'Sprache' }).click()
  await page.getByRole('option').first().click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
})

test.describe('a device in a language the app does not have', () => {
  test.use({ locale: 'nl-NL' })
  test('gets English', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  })
})
