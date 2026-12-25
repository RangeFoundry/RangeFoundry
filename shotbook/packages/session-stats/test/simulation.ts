/** Comparisons of groups drawn at random from normal scatter, by the package's own functions: how often compare shows a difference. */
import type { Group, Session } from '@rangefoundry/session-model'
import { normalsFrom, seededUniforms } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import {
  type Compared,
  compare,
  groupStats,
  groupSummary,
  sessionStats,
  sessionSummary,
  strayShots,
} from '../src/index.ts'

const tested: readonly ('cep' | 'velocityMean' | 'velocitySd')[] = ['cep', 'velocityMean', 'velocitySd']
const [slow, fast, spreadOut] = [800, 5, 0.01]

/** One setup: its shots, how much more it scatters than the others, how many velocity SDs it is faster, how long its groups are for their width, the shots that miss by 5 SD to one side, whether 1 shot and 1 velocity in 20 have three times the spread, and whether it has velocities only. */
export interface Setup {
  shots: number
  ratio?: number
  shift?: number
  long?: number
  flyers?: number
  wild?: boolean
  velocitiesOnly?: boolean
}

function groupOf(
  normal: () => number,
  { shots, ratio = 1, shift = 0, long = 1, flyers = 0, wild = false, velocitiesOnly }: Setup,
): Group {
  const indexes = Array.from({ length: shots }, (_, i) => i)
  const off = (i: number) => (i < flyers ? 5 : 0)
  // a normal number above 1.645 is 1 in 20
  const times = () => (wild && normal() > 1.645 ? 3 * ratio : ratio)
  return {
    id: 'g',
    name: 'g',
    cartridgeId: 'c',
    distance: si(100),
    aim: { x: si(0), y: si(0) },
    shots: (velocitiesOnly ? [] : indexes).map((i) => {
      const spread = spreadOut * times()
      return { x: si(spread * (normal() + off(i))), y: si(spread * long * normal()) }
    }),
    velocities: indexes.map((i) => ({ velocity: si(slow + fast * (shift + times() * (normal() + off(i)))) })),
  }
}

/** A group, or with `pooled` a session of groups of 5. */
function comparedOf(normal: () => number, setup: Setup, pooled: boolean): Compared {
  if (!pooled) {
    const group = groupOf(normal, setup)
    return { summary: groupSummary(groupStats(group)), groups: [group] }
  }
  // a flyer is in the first group only
  const groups = Array.from({ length: setup.shots / 5 }, (_, i) =>
    groupOf(normal, { ...setup, shots: 5, flyers: i === 0 ? (setup.flyers ?? 0) : 0 }),
  )
  const session: Session = { id: 's', date: '2026-12-20', groups }
  return { summary: sessionSummary(sessionStats(session)), groups }
}

/** `any` and each tested metric: the share of comparisons that show a difference. `stray`: of those, the share that names a single shot one of them rests on; `flyer`: that names the first shot of B, where a flyer is. `larger`: of all, the share that names a shot which only makes a value much larger. */
export type Shares = Record<'any' | (typeof tested)[number] | 'stray' | 'flyer' | 'larger', number>

/** How often `runs` comparisons of the setups show a difference, in any setup. */
export function shares(setups: readonly Setup[], pooled = false, runs = 1000, seed = 1): Shares {
  const normal = normalsFrom(seededUniforms(seed))
  const counts: Shares = { any: 0, cep: 0, velocityMean: 0, velocitySd: 0, stray: 0, flyer: 0, larger: 0 }
  for (let run = 0; run < runs; run++) {
    const compared = setups.map((s) => comparedOf(normal, s, pooled))
    const rows = compare(compared.map((c) => c.summary))
    const shown = tested.filter((m) => rows.some((r) => r.metric === m && r.cells.some((c) => c.meaningful)))
    const named = strayShots(compared)
    if (named.some((s) => s.subject === undefined)) counts.larger++
    if (shown.length === 0) continue
    counts.any++
    for (const m of shown) counts[m]++
    const strays = named.filter((s) => s.subject !== undefined)
    if (strays.length > 0) counts.stray++
    if (strays.some((s) => s.of === 1 && s.number === 1 && s.group === compared[1]?.groups[0])) counts.flyer++
  }
  const { any, cep, velocityMean, velocitySd, stray, flyer, larger } = counts
  return {
    any: any / runs,
    cep: cep / runs,
    velocityMean: velocityMean / runs,
    velocitySd: velocitySd / runs,
    stray: stray / Math.max(any, 1),
    flyer: flyer / Math.max(any, 1),
    larger: larger / runs,
  }
}
