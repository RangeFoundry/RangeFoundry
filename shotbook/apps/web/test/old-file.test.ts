/** A file of an earlier app, whose shots hold their velocities: nothing is lost, and the statistics stay the same. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { parseShotbook, serialiseShotbook } from '@rangefoundry/session-file'
import { groupStats, sessionResults, sessionStats } from '@rangefoundry/session-stats'
import { describe, expect, it } from 'vitest'

interface Entry {
  velocity?: number
  excluded?: boolean
  coldBore?: boolean
}
interface OldGroup {
  shots: Entry[]
  velocities?: Entry[]
}

const at = { x: 0, y: 0 }
const mixed = {
  id: 'mixed',
  name: 'Mixed',
  aim: at,
  shots: [
    { ...at, velocity: 790, coldBore: true },
    at,
    { ...at, velocity: 900, excluded: true },
    { ...at, velocity: 805 },
  ],
  velocities: [{ velocity: 811 }, { velocity: 808 }],
}
const fixture = JSON.parse(
  readFileSync(join(import.meta.dirname, '..', 'e2e', 'fixtures', 'two-sessions.shotbook.json'), 'utf8'),
)
const old = {
  ...fixture,
  version: 2,
  sessions: [...fixture.sessions, { id: 'm', date: '2026-12-01', distance: 100, groups: [mixed] }],
}

/** The velocities of an old group as the earlier app counted them: those of shots, then the list. */
const entriesOf = (g: OldGroup) => [...g.shots, ...(g.velocities ?? [])].filter((e) => e.velocity !== undefined)
const stringOf = (g: OldGroup) => entriesOf(g).flatMap((e) => (e.excluded || e.coldBore ? [] : [e.velocity ?? 0]))

const file = parseShotbook(JSON.stringify(old))
const pairs = file.sessions.flatMap((session, i) =>
  session.groups.map((group, j) => ({ group, before: old.sessions[i].groups[j] as OldGroup })),
)

describe('a file whose shots hold velocities', () => {
  it('has them all in the list of the group, in order and with their flags', () => {
    expect(pairs).toHaveLength(6)
    for (const { group, before } of pairs) {
      expect(group.velocities).toEqual(
        entriesOf(before).map(({ velocity, excluded, coldBore }) => ({
          velocity,
          ...(excluded && { excluded }),
          ...(coldBore && { coldBore }),
        })),
      )
      expect(group.shots).toHaveLength(before.shots.length)
    }
  })

  it('has the mean, SD and ES of the same velocities, each counted once', () => {
    for (const { group, before } of pairs) {
      const string = stringOf(before)
      const mean = string.reduce((a, v) => a + v, 0) / string.length
      const { velocity, coldBore } = groupStats(group)
      expect(velocity?.count).toBe(string.length)
      expect(velocity?.mean).toBeCloseTo(mean, 9)
      expect(velocity?.standardDeviation).toBeCloseTo(
        Math.sqrt(string.reduce((a, v) => a + (v - mean) ** 2, 0) / (string.length - 1)),
        9,
      )
      expect(velocity?.extremeSpread).toBeCloseTo(Math.max(...string) - Math.min(...string), 9)
      expect(coldBore).toEqual(entriesOf(before).flatMap((e) => (e.coldBore && !e.excluded ? [e.velocity] : [])))
    }
  })

  it('has the same list and statistics after it was saved and opened again', () => {
    const again = parseShotbook(serialiseShotbook(file))
    expect(again).toEqual(file)
    expect(again.sessions.map((s) => sessionStats(s))).toEqual(file.sessions.map((s) => sessionStats(s)))
  })
})

describe('a version 1 file whose groups take cartridge and distance from their session', () => {
  it('has the scores and statistics that the app before version 4 showed, also with another distance in a group', async () => {
    const data = structuredClone(fixture)
    for (const s of data.sessions) s.groups.push({ ...s.groups[0], id: 'near', distance: 50 })
    const first = parseShotbook(JSON.stringify(data))
    const records = {
      faces: await loadTargetFaces(),
      disciplines: await loadDisciplines(),
      cartridges: await loadCartridges(),
    }
    for (const opened of [first, parseShotbook(serialiseShotbook(first))]) {
      const { sessions } = opened
      expect(sessions.map((s) => sessionResults(opened, s, records).results)).toMatchObject([
        [{ score: { tenths: 206.3 } }],
        [{ score: { tenths: 143 } }],
      ])
      const stats = sessions.map((s) => sessionStats(s))
      expect(stats.map((s) => s.pooled.cep?.moa?.toFixed(6))).toEqual(['0.218541', '0.552640'])
      expect(stats.map((s) => s.groups.map((g) => g.extremeSpread?.moa?.toFixed(6)))).toEqual([
        ['0.415385', '0.384352', '0.440246', '0.830769'],
        ['0.893814', '0.913432', '1.787628'],
      ])
    }
  })
})

describe('a file saved before the catalogue corrected the target of its discipline', async () => {
  const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
  /** The total of a group with one shot, `x` mm off, saved and opened again. */
  const opened = (disciplineId: string, faceId: string, cartridgeId: string, x: number) => {
    const groups = [{ id: 'g', name: 'G', aim: at, faceId, disciplineId, cartridgeId, shots: [{ x: x / 1000, y: 0 }] }]
    const saved = JSON.stringify({
      format: 'shotbook',
      version: 4,
      sessions: [{ id: 's', date: '2026-12-01', groups }],
    })
    const again = parseShotbook(saved)
    const session = again.sessions[0]
    if (!session) throw new Error('no session')
    expect(session.groups[0]?.disciplineId).toBe(disciplineId)
    const { score } = sessionResults(again, session, { faces, disciplines, cartridges }).results[0] ?? {}
    return score?.tenths ?? score?.rings
  }
  const issf = 'issf-25m-precision-50m-pistol'
  const onIssf = new Set(faces.find((f) => f.id === issf)?.events.map((e) => e.id))
  const moved = disciplines.filter((d) =>
    d.targets.some((t) => t.faceId.startsWith('bds-z9') && onIssf.has(t.eventId ?? '')),
  )

  it('keeps the event and the score of the BDS and BKV ones that moved to the Z9', () => {
    expect(moved.filter((d) => d.federation === 'bds')).toHaveLength(21)
    // a 10 with the 9 mm bullet, a 9 with a smaller guess
    for (const d of moved) expect(opened(d.id, issf, '9-mm-luger', 28.5), d.id).toBe(10)
  })

  it.each([
    ['kyf-gk-l4-50m', issf, '308-win', 60, 8.7],
    ['dsu-dlrms', 'dsu-b4', '4-5-mm-diabolo', 0, 10],
    ['vdrbw-g-rm-1', 'vdrbw-bw-nr2', '308-win', 0, 10],
  ])('keeps the score of %s on the face it had, %s', (...[discipline, face, cartridge, x, score]) => {
    expect(opened(discipline, face, cartridge, x)).toBe(score)
  })
})
