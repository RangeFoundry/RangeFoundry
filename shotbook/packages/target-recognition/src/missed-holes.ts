/** Where a model that found too few holes most likely missed one: its own weak peaks. */
import type { Point } from '@rangefoundry/shot-groups'
import type { HoleProposal } from './hole-detection.ts'
import type { Proposals } from './inference-port.ts'

// Lengths in hole diameters. Chosen on 193 labelled photos, where values near these score within 0.01 F1.
/** A weak peak this near a mark is more often a hole (6 of 10) than one farther off (4 of 10), so it comes first. */
const NEAR = 3
/** Two holes with centres closer than this cannot be told apart. */
const APART = 0.5

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** The places of likely missed holes, the likeliest first; `holePx` is the hole diameter in image px. */
export function missedHoles({ proposals, weak = [] }: Proposals, holePx: number): HoleProposal[] {
  const ranked = weak.toSorted((a, b) => b.confidence - a.confidence)
  const isNear = (p: Point) => proposals.some((q) => far(p, q) < NEAR * holePx)
  const out: HoleProposal[] = []
  for (const p of [...ranked.filter(isNear), ...ranked.filter((q) => !isNear(q))])
    if ([...proposals, ...out].every((q) => far(p, q) >= APART * holePx)) out.push(p)
  return out
}
