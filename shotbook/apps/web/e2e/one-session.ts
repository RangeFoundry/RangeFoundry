/** A session of a file on the screen, for the tests of what its targets have in common. */
import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'
import { openFile, start } from './app.ts'

const shots = Array.from({ length: 5 }, (_, i) => ({ x: i / 100, y: 0 }))
export const group = (n: number, distance: number | undefined, own: object = {}) => ({
  id: `g${n}`,
  name: `Group ${n}`,
  aim: { x: 0, y: 0 },
  shots,
  ...(distance !== undefined && { distance }),
  ...own,
})

/** Opens a file with the sessions `before` and one with `groups` and the `rest`, which is on the screen then. */
export async function openSession(
  page: Page,
  info: TestInfo,
  groups: object[],
  rest: { before?: object[]; version?: number; [key: string]: unknown } = {},
) {
  const { before = [], version = 5, ...own } = rest
  const session = { id: 's', date: '2026-12-26', name: 'Range day', ...own, groups }
  const path = info.outputPath('one.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version, sessions: [...before, session] }))
  await start(page)
  await openFile(page, path)
  await page.goto('./#/sessions/s')
  await expect(page.getByRole('heading', { name: 'Range day', level: 1 })).toBeVisible()
}

export async function expectAxe(page: Page): Promise<void> {
  // the sheet slides in for 250 ms
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}
