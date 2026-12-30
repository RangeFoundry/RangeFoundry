/** A discipline of the user's own: made in the Library, then chosen, scored and carried along like one of the catalogue. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { goTo, openFile, readQuestion, saveFile, sideways, start } from './app.ts'
import { expectAxe } from './photo-screen.ts'

/** A file of one session with three shots of 9 mm at 25 m on a face with rings: 0, 40 and 65 mm from the centre. */
function threeShots(path: string): string {
  const shots = [0, 0.04, 0.065].map((x) => ({ x, y: 0 }))
  const faceId = 'issf-25m-precision-50m-pistol'
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots, faceId, cartridgeId: '9-mm-luger' }
  const session = { id: 's', date: '2026-11-14', groups: [{ ...group, distance: 25 }] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] }))
  return path
}

const pick = async (page: Page, button: RegExp, query: string, choice: RegExp) => {
  await page.getByRole('main').getByRole('button', { name: button }).first().click()
  const sheet = page.getByRole('dialog')
  await readQuestion(page)
  await sheet.getByRole('searchbox').fill(query)
  await sheet.getByRole('listitem').getByRole('button', { name: choice }).first().click()
  await expect(sheet).toHaveCount(0)
}

const save = (page: Page) => page.getByRole('button', { name: 'Save discipline' }).click()
const title = (page: Page, name: string) => page.getByRole('heading', { name, level: 1, exact: true })
const session = (page: Page) => page.goto('./#/sessions/s')

test('an own discipline is made, chosen and scored, and its sessions follow a change and outlive its delete', async ({
  page,
}, info) => {
  await start(page)
  await openFile(page, threeShots(info.outputPath('three.shotbook.json')))
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await page.goto('./#/library?kind=disciplines')
  await page.getByRole('link', { name: /^(New discipline|Add your own)$/ }).click()
  await expect(title(page, 'New discipline')).toBeVisible()
  await save(page)
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused()
  await page.getByRole('textbox', { name: 'Name' }).fill('Club evening')
  await pick(page, /^Target face/, 'issf 25 m precision', /Precision/i)
  await page.getByRole('button', { name: /^Distance/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: '25 m', exact: true }).first().click()
  await page.getByRole('textbox', { name: 'Number of shots' }).fill('4')
  await expect(page.getByRole('status').filter({ hasText: '4 shots, at most 40 points' })).toBeVisible()
  await expectAxe(page, 'designer')
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  await save(page)
  await expect(title(page, 'Club evening')).toBeVisible()

  await session(page)
  await pick(page, /^Discipline/, 'club', /Club evening/)
  await expect(page.getByRole('main')).toContainText('27 of 40')
  await expect(page.getByRole('main')).toContainText('3 of 4')

  // the session follows a change, and its Undo
  await page.goto('./#/library?kind=disciplines&q=club')
  await page.getByRole('link', { name: 'Club evening' }).click()
  await page.getByRole('link', { name: 'Edit discipline' }).click()
  await expect(page.getByText('1 session has this discipline.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Number of shots' }).fill('3')
  await save(page)
  await expect(page.getByText('Discipline changed.')).toBeVisible()
  await session(page)
  await expect(page.getByRole('main')).toContainText('27 of 30')

  // deleted, it is no longer offered, and the session keeps it
  await page.goto('./#/library?kind=disciplines&q=club')
  await page.getByRole('link', { name: 'Club evening' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('Discipline deleted.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Club evening' })).toHaveCount(0)
  await session(page)
  await expect(page.getByRole('main')).toContainText('Club evening')
  await expect(page.getByRole('main')).toContainText('27 of 30')
  await page.getByRole('main').getByRole('link', { name: 'Club evening' }).click()
  await expect(title(page, 'Club evening')).toBeVisible()
  await expect(page.locator('.results-tiles')).toContainText('27 of 30')
  await expect(page.getByRole('heading', { name: 'Details' })).toHaveCount(0)

  await goTo(page, 'Sessions')
  const saved = JSON.parse(await saveFile(page))
  expect(saved.version).toBe(7)
  expect(saved.disciplines).toMatchObject([{ name: 'Club evening', stages: [{ shots: 3 }], retired: true }])
  expect(saved.sessions[0].groups).toMatchObject([{ distance: 25, shots: [{}, {}, {}] }])
})

test('an own discipline shot only as a stage of a match has the session of the match on its page', async ({
  page,
}, info) => {
  const path = info.outputPath('match.shotbook.json')
  const faceId = 'issf-25m-precision-50m-pistol'
  const stage = { faceId, distance: 25, shots: 3 }
  const { sessions } = JSON.parse(readFileSync(threeShots(path), 'utf8'))
  const [{ groups }] = sessions
  const match = { ...sessions[0], groups: [{ ...groups[0], disciplineId: 'match' }] }
  const disciplines = [
    { id: 'evening', name: 'Club evening', stages: [stage] },
    { id: 'match', name: 'Club match', stages: [{ ...stage, alsoScoredAs: 'evening' }] },
  ]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 7, disciplines, sessions: [match] }))
  await start(page)
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await page.goto('./#/library/disciplines/evening')
  const rows = page.getByRole('region', { name: 'Sessions', exact: true }).getByRole('row')
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('From Club match')
  await expect(rows).toContainText('27 of 30')
})

test.describe('without the worker, which would have the records', () => {
  test.use({ serviceWorkers: 'block' })

  test('two copies of a match give the stage two results in a session, and it stays the filter while the records load', async ({
    page,
  }, info) => {
    const path = info.outputPath('copies.shotbook.json')
    const stage = { faceId: 'issf-25m-precision-50m-pistol', distance: 25, shots: 3 }
    const { sessions } = JSON.parse(readFileSync(threeShots(path), 'utf8'))
    const [{ groups }] = sessions
    const copies = ['one', 'two']
    const matches = {
      ...sessions[0],
      date: new Date().toISOString().slice(0, 10),
      groups: copies.map((id) => ({ ...groups[0], id, name: id, disciplineId: id, weaponId: 'w' })),
    }
    // another period to choose
    const older = { ...matches, id: 'older', date: '2020-01-05', groups: matches.groups.slice(0, 1) }
    const disciplines = [
      { id: 'evening', name: 'Club evening', stages: [stage] },
      ...copies.map((id) => ({ id, name: `Match ${id}`, stages: [{ ...stage, alsoScoredAs: 'evening' }] })),
    ]
    const weapons = [{ id: 'w', name: 'Old pistol' }]
    writeFileSync(
      path,
      JSON.stringify({ format: 'shotbook', version: 7, disciplines, weapons, sessions: [matches, older] }),
    )
    await start(page)
    await openFile(page, path)
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
    await page.goto('./#/library/disciplines/evening')
    const rows = page.getByRole('region', { name: 'Sessions', exact: true }).getByRole('row')
    await expect(rows).toHaveCount(3)
    await expect(rows.filter({ hasText: 'From Match one' })).toHaveCount(2)
    await expect(rows.filter({ hasText: 'From Match two' })).toHaveCount(1)

    const { promise: waits, resolve: load } = Promise.withResolvers<undefined>()
    await page.route('**/assets/target-faces-*.js', async (route) => {
      await waits
      await route.continue()
    })
    await page.goto('./#/library/weapons/w?discipline=evening')
    await page.reload()
    await page.getByRole('combobox', { name: 'Period' }).selectOption('Week')
    await expect(page).toHaveURL(/period=week/)
    load(undefined)
    await expect(page).toHaveURL(/discipline=evening/)
    await expect(page.getByRole('main')).toContainText(/Sessions1Shots6Last/)
  })
})

test('a form with input asks before it is left, and the arrows change the order of the stages', async ({ page }) => {
  await start(page)
  await page.goto('./#/library/design?from=dsb-25m-grosskaliber-38')
  const names = page.getByRole('group', { name: /^Stage \d/ }).getByRole('textbox', { name: 'Name' })
  await expect(names).toHaveCount(2)
  const [first, second] = [await names.nth(0).inputValue(), await names.nth(1).inputValue()]
  await page.getByRole('button', { name: 'Move stage 2 up' }).click()
  await expect(names.nth(0)).toHaveValue(second)
  await expect(names.nth(1)).toHaveValue(first)
  await expect(page.getByRole('group', { name: 'Stage 1' })).toBeFocused()
  await page.getByRole('button', { name: 'Remove stage 1' }).click()
  await expect(page.getByRole('group', { name: /^Stage \d/ })).toHaveCount(0)
  await page
    .getByRole('navigation', { name: 'Places' })
    .filter({ visible: true })
    .getByRole('link', { name: 'Sessions' })
    .click()
  const question = page.getByRole('dialog', { name: 'Discard your changes?' })
  await readQuestion(page)
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(title(page, 'New discipline')).toBeVisible()
})
