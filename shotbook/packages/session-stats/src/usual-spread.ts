/** How much groups of one and the same load differ in size by chance. */
import type { GroupStats } from './stats.ts'

const groupCounts = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20]
/** By the shots of each group, for each of `groupCounts`: how many times the smallest extreme spread the largest is in half of all cases, for round groups; long ones differ more. `test/usual-spread.test.ts` draws some again. */
const ratios: readonly (readonly [shots: number, row: readonly number[]])[] = [
  [2, [1.73, 2.52, 3.18, 3.79, 4.34, 4.84, 5.33, 5.78, 6.21, 7.06, 8.17, 9.87]],
  [3, [1.45, 1.86, 2.17, 2.42, 2.65, 2.84, 3.01, 3.18, 3.33, 3.59, 3.93, 4.4]],
  [4, [1.35, 1.65, 1.87, 2.05, 2.2, 2.33, 2.44, 2.54, 2.63, 2.8, 3.01, 3.29]],
  [5, [1.3, 1.55, 1.73, 1.87, 1.98, 2.08, 2.17, 2.25, 2.32, 2.44, 2.6, 2.81]],
  [6, [1.27, 1.49, 1.64, 1.76, 1.86, 1.94, 2.01, 2.08, 2.14, 2.24, 2.37, 2.54]],
  [7, [1.25, 1.44, 1.58, 1.68, 1.77, 1.84, 1.91, 1.96, 2.02, 2.11, 2.22, 2.36]],
  [8, [1.23, 1.41, 1.53, 1.63, 1.71, 1.78, 1.83, 1.88, 1.93, 2.01, 2.1, 2.23]],
  [10, [1.21, 1.36, 1.47, 1.56, 1.62, 1.68, 1.73, 1.77, 1.81, 1.88, 1.96, 2.06]],
  [12, [1.19, 1.33, 1.43, 1.51, 1.57, 1.62, 1.66, 1.7, 1.73, 1.79, 1.86, 1.95]],
  [15, [1.17, 1.3, 1.39, 1.45, 1.51, 1.55, 1.59, 1.62, 1.65, 1.71, 1.77, 1.85]],
  [20, [1.15, 1.27, 1.34, 1.4, 1.45, 1.49, 1.52, 1.55, 1.57, 1.62, 1.67, 1.74]],
  [30, [1.13, 1.23, 1.3, 1.34, 1.38, 1.42, 1.44, 1.47, 1.49, 1.52, 1.57, 1.62]],
  [50, [1.11, 1.2, 1.25, 1.29, 1.32, 1.35, 1.37, 1.39, 1.41, 1.44, 1.48, 1.52]],
  [100, [1.09, 1.16, 1.21, 1.24, 1.27, 1.29, 1.31, 1.32, 1.33, 1.36, 1.39, 1.42]],
]

/** How many times the smallest of `groups` groups of `shots` the largest is at least in half of all cases with one load; between two numbers of the table the lower value, beyond its shots none. */
export function usualRatio(groups: number, shots: number): number | undefined {
  const [, row] = ratios.find(([n]) => n >= shots) ?? []
  return row?.[groupCounts.findLastIndex((n) => n <= groups)]
}

/** The `groups` that have a size, from two on; `shots` and the usual `ratio` where all have as many shots at one distance and none missed: without its worst shot a group is no random one. */
export function usualSpread(
  groups: readonly GroupStats[],
): { groups: number; shots?: number; ratio?: number } | undefined {
  const sized = groups.filter((g) => g.extremeSpread)
  const [first] = sized
  if (!first || sized.length < 2) return undefined
  const { shotCount: shots, distance } = first
  const ratio = usualRatio(sized.length, shots)
  const isAlike = sized.every((g) => g.shotCount === shots && g.distance === distance && g.missCount === 0)
  return { groups: sized.length, ...(isAlike && ratio !== undefined && { shots, ratio }) }
}
