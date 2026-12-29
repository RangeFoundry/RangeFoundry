/** Where the plates with the values or the numbers of the shots stand: each over its own hole, or on a photo beside it. All in px of the screen, y down. */

interface Spot {
  x: number
  y: number
}

/** A hole of radius `r`. */
export type Hole = Spot & { r: number }

/** The middle and radius of the plates, one for each hole; none for one without room. */
export interface Plates {
  r: number
  at: readonly (Spot | undefined)[]
}

/** The radius of a plate, the largest first; on the smallest the digits are 12 px high, the least that can be read. */
const sizes = [11, 9.25, 7.75]
const smallest = 7.75

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y)

/** The least part of the plates that shows; with fewer none does. */
export const leastOf = (n: number): number => Math.ceil((n * 2) / 3)

interface Moved extends Spot {
  hole: Hole
  /** How far it may stand from the middle of its hole. */
  reach: number
}

/** Parts two plates that are nearer than `least`; whether they were. */
function push(a: Moved, b: Moved, least: number): boolean {
  const d = far(a, b)
  if (d >= least) return false
  // two on one place part sideways
  const [x, y] = d > 0.01 ? [(b.x - a.x) / d, (b.y - a.y) / d] : [1, 0]
  const by = (least - d) / 2 + 0.02
  a.x -= x * by
  a.y -= y * by
  b.x += x * by
  b.y += y * by
  return true
}

/** Plates of radius `r` over `holes`, moved apart until no digit is covered; each stays over its own hole. */
function apart(holes: readonly Hole[], r: number): Moved[] {
  const least = r * 1.62
  const all = holes.map((hole): Moved => ({ x: hole.x, y: hole.y, hole, reach: Math.max(r * 0.8, hole.r - r * 0.6) }))
  // the others never meet
  const pairs = all.flatMap((a, i) =>
    all.slice(i + 1).flatMap((b) => (far(a, b) < least + a.reach + b.reach ? [[a, b] as const] : [])),
  )
  for (let step = 0; step < 240; step++) {
    let pushed = false
    for (const [a, b] of pairs) pushed = push(a, b, least) || pushed
    if (!pushed && step === 0) break
    // back to the hole, as far as the others let it
    for (const p of all) {
      const d = far(p, p.hole)
      const k = d > p.reach ? p.reach / d : 0.985
      p.x = p.hole.x + (p.x - p.hole.x) * k
      p.y = p.hole.y + (p.y - p.hole.y) * k
    }
  }
  return all
}

/** How many digits lie under or over that of the plate `p`, and how many holes of others are nearer to it than its own. */
const faultsOf = (p: Moved, all: readonly Moved[], holes: readonly Hole[], r: number) =>
  all.filter((q) => q !== p && far(p, q) < r * 1.45).length +
  holes.filter((h) => h !== p.hole && far(h, p) < far(p.hole, p)).length

/** Plates over `holes`, of the largest size at which all have room, else of that at which the most do; undefined when under two thirds do. */
export function platesOver(holes: readonly Hole[]): Plates | undefined {
  let best: Moved[] = []
  let size = smallest
  for (const r of sizes) {
    let on = holes
    while (on.length >= leastOf(holes.length) && on.length > best.length) {
      const all = apart(on, r)
      const faults = all.map((p) => ({ hole: p.hole, n: faultsOf(p, all, holes, r) })).filter((f) => f.n > 0)
      if (faults.length === 0) {
        best = all
        size = r
        break
      }
      // the worst go, one at a time up to 60; of more many at once, as each round takes long
      const worst = faults.toSorted((a, b) => b.n - a.n).slice(0, Math.ceil((on.length / 60) ** 3))
      on = on.filter((h) => !worst.some((w) => w.hole === h))
    }
    if (best.length === holes.length) break
  }
  const at = new Map(best.map(({ hole, x, y }) => [hole, { x, y }]))
  return best.length > 0 ? { r: size, at: holes.map((h) => at.get(h)) } : undefined
}

/** The directions from a hole to the plate beside it: up right first. */
const turns = Array.from({ length: 24 }, (_, k) => ((k * 15 - 45) * Math.PI) / 180)

/** A plate beside each of `holes`, touching it, on no other hole and no other plate, within `area`: for a photo, on which the hole stays in view. Undefined when under two thirds have room. */
export function platesBeside(
  holes: readonly Hole[],
  area: { left: number; right: number; top: number; bottom: number },
): Plates | undefined {
  const r = smallest
  const isFree = (p: Spot, own: Hole) =>
    p.x > area.left + r &&
    p.x < area.right - r &&
    p.y > area.top + r &&
    p.y < area.bottom - r &&
    holes.every((o) => o === own || (far(o, p) > o.r + r - 1.5 && far(o, p) > far(own, p)))
  const touch = (p: Spot, q: Spot) => far(p, q) <= 2 * r - 1.5
  let left = holes.map((hole) => {
    const spots = turns.map((t) => ({ x: hole.x + Math.cos(t) * (hole.r + r), y: hole.y + Math.sin(t) * (hole.r + r) }))
    return { hole, free: spots.filter((p) => isFree(p, hole)) }
  })
  const at = new Map<Hole, Spot>()
  while (left.length > 0) {
    // the one with the fewest places goes first, to the place that takes the least from the others
    const next = left.reduce((a, b) => (b.free.length < a.free.length ? b : a))
    left = left.filter((o) => o !== next)
    const costs = next.free.map((p) => ({
      p,
      cost: left.reduce((n, o) => n + o.free.filter((q) => touch(p, q)).length / (o.free.length || 1), 0),
    }))
    const [first, ...others] = costs
    if (!first) continue
    const { p } = others.reduce((a, b) => (b.cost < a.cost ? b : a), first)
    at.set(next.hole, p)
    left = left.map((o) => ({ ...o, free: o.free.filter((q) => !touch(p, q)) }))
  }
  return at.size > 0 && at.size >= leastOf(holes.length) ? { r, at: holes.map((h) => at.get(h)) } : undefined
}
