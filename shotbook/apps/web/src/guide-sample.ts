/** The one range session that all pictures of the guides show, so that a hole, a line and a number belong together. */
import { type Group, type Session, today } from '@rangefoundry/session-model'
import { type GroupStats, groupStats } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'

/** Where the shots are, mm from the middle of a 50 m rifle target. */
const placed = [
  { x: -7.5, y: 13 },
  { x: 10, y: 5 },
  { x: -4, y: -10.5 },
  { x: 24, y: 19.5 },
  { x: -27, y: -13 },
] as const

/** A point of the target on the drawn sheet, whose middle is 50, 50 and where one unit is 2 mm. */
const onSheet = ({ x, y }: { x: number; y: number }) => ({ x: 50 + x / 2, y: 50 - y / 2 })
export const holes = placed.map(onSheet)
/** The two farthest apart. */
export const farthest = [onSheet(placed[3]), onSheet(placed[4])] as const

/** Their sum on that target: rings of 8 mm around a 10 of 10.4 mm, each hole a gauge of 5.6 mm that touches. */
export const score = placed.reduce(
  (sum, { x, y }) => sum + 10 - Math.max(0, Math.ceil((Math.hypot(x, y) - 2.8 - 5.2) / 8)),
  0,
)

export const speeds = [812, 815, 809, 818, 811] as const

const mean = (values: readonly number[]) => values.reduce((a, x) => a + x, 0) / values.length

const aim = { x: si<'length'>(0), y: si<'length'>(0) }
const inMetres = (mm: { x: number; y: number }) => ({ x: si<'length'>(mm.x / 1000), y: si<'length'>(mm.y / 1000) })

const group: Group = {
  id: 'guide',
  name: '',
  aim,
  shots: placed.map(inMetres),
  velocities: speeds.map((v) => ({ velocity: si<'velocity'>(v) })),
}
/** Shown as the app shows shots of a photo, though these lie on whole steps. */
export const stats: GroupStats = { ...groupStats(group), measured: true }

/** The middle of the holes on the sheet, and their mean distance from it. */
export const centre = onSheet({ x: mean(placed.map((p) => p.x)), y: mean(placed.map((p) => p.y)) })
export const meanRadius = 500 * (stats.meanRadius?.length ?? 0)

export const session: Session = { id: 'guide', date: today(), groups: [group] }

/** Twenty shots that scatter as shots do, by `sigma` mm to each side, but evenly around the middle: half of them lie inside the CEP. */
const twenty = (sigma: number, turn: number) =>
  Array.from({ length: 20 }, (_, i) => {
    const r = sigma * Math.sqrt(-2 * Math.log((((i * 7) % 20) + 0.5) / 20))
    return { x: r * Math.cos(turn + i * 2.4), y: r * Math.sin(turn + i * 2.4) }
  })

/** Two setups of which the second spreads clearly more; the app shades their CEP. */
const setup = (shots: { x: number; y: number }[]) => ({
  shots,
  stats: groupStats({ ...group, distance: si<'length'>(100), shots: shots.map(inMetres) }),
})
export const setups = [setup(twenty(4, 1)), setup(twenty(8.5, 2))] as const
