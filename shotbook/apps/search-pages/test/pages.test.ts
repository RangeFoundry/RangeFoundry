import { faceIn, loadDisciplines, loadFederations, loadTargetFaces } from '@rangefoundry/range-catalog'
import { expect, it } from 'vitest'
import { disciplines, faces, guidePages, languages } from '../src/content.ts'
import { build } from '../src/pages.ts'

/** Words of what is shot with, in both languages, also as a part of a longer one. */
const shotWith =
  /\b(?:guns?|rifles?|pistols?|revolvers?|firearms?|weapons?|cartridges?|ammunition|ammo|bullets?|powders?|pellets?|calib\w*|primers?|loads?)\b|gewehr|pistole|revolver|waffe|patrone|munition|geschoss|pulver|diabolo|kaliber|ladung|büchse/i

it('every page is there in both languages, with sentences of its own and no word on what is shot with', async () => {
  // an id that is not in the catalogue, a value it does not have or a part a guide no longer has stops this
  const { files, addresses } = await build()
  const own = [
    ...Object.values(faces),
    ...Object.values(disciplines),
    ...Object.values(guidePages).map((g) => g.opening),
  ].flatMap((sentences) => languages.map((l) => sentences[l]))
  expect(own).toHaveLength(2 * 22)
  expect(new Set(own).size).toBe(own.length)
  for (const text of own) {
    expect(text.split(/[.?] /).length, text).toBeGreaterThan(1)
    // a number comes from the catalogue
    expect(text).not.toMatch(/\d/)
  }
  // the lists too
  expect(addresses).toHaveLength(2 * (22 + 3))
  expect(new Set(addresses).size).toBe(addresses.length)

  const records = [...(await loadDisciplines()), ...(await loadTargetFaces())]
  const ids = new Set([...Object.keys(disciplines), ...Object.keys(faces), 'dsb-nr2-15m-rifle'])
  const names = [
    ...records
      .filter((r) => ids.has(r.id))
      .flatMap((r) => ('rings' in r ? [r.name, faceIn(r, 'de').name, ...(r.aliases ?? [])] : [r.name])),
    ...(await loadFederations()).map((f) => f.name),
  ].toSorted((a, b) => b.length - a.length)
  const links = new Set<string>()
  for (const [path, html] of files) {
    if (!path.endsWith('.html')) continue
    for (const [, href = ''] of html.matchAll(/href="(\/[^"]*)"/g)) links.add(href)
    // "session" is a word of the app: a guide says it where a page has to leave something out
    expect(html, path).not.toMatch(/<script|undefined|NaN|\{\w+\}|\bsessions?\b|Sitzung/)
    // the words alone, with those a reader hears
    const said = html.replaceAll(/<[^>]*?(?:aria-label|content)="([^"]*)"[^>]*>/g, ' $1 ').replaceAll(/<[^>]+>/g, ' ')
    const rest = names.reduce((text, name) => text.replaceAll(name, ''), said.replaceAll(/https?:\S+/g, ''))
    expect(rest.match(shotWith)?.[0], path).toBeUndefined()
  }
  const pages = [...links].filter((l) => !/^\/(?:shotbook\/|de\/$|$|\w+\.(?:css|png)$)/.test(l))
  expect(pages.filter((l) => !files.has(`${l.slice(1)}index.html`))).toEqual([])
})
