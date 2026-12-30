/** A stored file whose results an earlier app worked out: those with rings stay as they were, and those without get rings that say what they assume. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { parseShotbook, serialiseShotbook } from '@rangefoundry/session-file'
import { scoreOf } from '@rangefoundry/session-stats'
import { expect, it } from 'vitest'

const text = readFileSync(join(import.meta.dirname, 'fixtures/stored-results.shotbook.json'), 'utf8')
const records = {
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  cartridges: await loadCartridges(),
}

const resultsIn = (stored: string) =>
  new Map(
    parseShotbook(stored).sessions[0]?.groups.map((g) => {
      const score = scoreOf(g, records)
      if (!score || 'issue' in score) throw new Error(`${g.id} has no score`)
      const hole = Math.round(score.hole * 1e5) / 100
      return [g.id, { rings: score.score.total, tenths: score.score.decimalTotal, hole, assumed: score.assumed }]
    }),
  )

it.each([
  ['rifle at 50 m', 37, 39, 5.6],
  ['rifle, .22', 37, 39, 5.72],
  ['pistol at 25 m', 36, 38.9, 5.6],
  ['pistol, 9 mm at 25 m', 37, 39.1, 9.03],
  ['pistol, discipline', 36, 38.9, 5.6],
  ['air rifle at 10 m', 36, 38.2, 4.5],
  ['air rifle, discipline in tenths', 36, 38.2, 4.5],
  ['sheet with one rule', 36, undefined, 9.03],
])('keeps the rings of "%s"', (id, rings, tenths, hole) => {
  expect(resultsIn(text).get(id)).toMatchObject({ rings, tenths, hole })
})

it('gives rings to those that had none, with what they assume', () => {
  const all = resultsIn(text)
  expect(all.get('rifle, bare')).toMatchObject({ rings: 37, assumed: { hole: 0.0056 } })
  expect(all.get('pistol, bare')).toMatchObject({ rings: 36, assumed: { hole: 0.0056 } })
  expect(all.get('pistol, 9 mm')).toMatchObject({ rings: 37, assumed: { byEdge: true } })
  // no other hole is shot on it
  expect(all.get('air rifle, bare')).toMatchObject({ rings: 36, assumed: undefined })
})

it('writes nothing of it into the file, and gives the same once that is opened again', () => {
  const again = serialiseShotbook(parseShotbook(text))
  expect(JSON.parse(again)).toEqual(JSON.parse(text))
  expect(resultsIn(again)).toEqual(resultsIn(text))
})
