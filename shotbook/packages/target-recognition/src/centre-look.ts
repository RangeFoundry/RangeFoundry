/** A look at the centre of each target by a second model: the first one misses some light holes there. */
import type { Point } from '@rangefoundry/shot-groups'
import { UNSURE } from './confidence-tier.ts'
import type { HoleProposal, Region } from './hole-detection.ts'
import type { RgbaImage } from './image.ts'
import type { InferencePort, ProposalRequest, Proposals } from './inference-port.ts'

// Lengths in hole diameters, measured together.
/** Only what lies this near a centre counts. */
const NEAR = 0.5
/** The second model sees this much on each side of the centre. */
const AROUND = 5
/** Nothing is added nearer than this to a mark: there it is mostly the same hole. */
const APART = 1
// The printed centre of a sheet repeats, and the second model takes it for a hole at many bulls or at none. Measured on
// drawn sheets: up to 13 bulls it never did so at more than 4, and from 15 on at up to 28. Shots in a third of the bulls stay below
// this share, print begins just above it.
/** On a sheet of more bulls than this, what is seen at too many of them is no mark. */
const LARGE = 12
/** So many are too many, as a share of the centres looked at. */
const REPEATS = 0.37

/** The part of the photo round the centre `c` that the second model sees. */
function regionAt({ width, height }: RgbaImage, c: Point, reach: number): Region {
  const [x, y] = [Math.max(0, c.x - reach), Math.max(0, c.y - reach)]
  return { x, y, width: Math.min(width, c.x + reach) - x, height: Math.min(height, c.y + reach) - y }
}

/** `found` for `request`, with the hole that `port`, the second model, sees at each of the `centres` (image px) where `found` has none, never sure; on a large sheet where it sees one at many centres, as places of likely missed holes. Nothing where the look fails. */
export async function withCentreLook(
  port: InferencePort,
  request: ProposalRequest,
  found: Proposals,
  centres: readonly Point[],
): Promise<Proposals> {
  const { image } = request
  const holePx = request.expectedHoleDiameter * request.pxPerM
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) / holePx
  const isOnPhoto = (c: Point) => c.x >= 0 && c.y >= 0 && c.x < image.width && c.y < image.height
  const added: HoleProposal[] = []
  const seen = centres.filter(isOnPhoto)
  const free = seen.filter((c) => found.proposals.every((q) => far(c, q) >= NEAR))
  for (const c of free) {
    const region = regionAt(image, c, AROUND * holePx)
    const { proposals } = await port.propose({ ...request, region }).catch(() => ({ proposals: [] }))
    const isNew = (p: HoleProposal) =>
      far(p, c) < NEAR && [...found.proposals, ...added].every((q) => far(p, q) >= APART)
    const [best] = proposals.filter(isNew).toSorted((a, b) => b.confidence - a.confidence)
    if (best) added.push({ ...best, confidence: Math.min(best.confidence, UNSURE) })
  }
  if (added.length === 0) return found
  if (seen.length > LARGE && added.length > REPEATS * free.length)
    return { ...found, weak: [...(found.weak ?? []), ...added] }
  // the surest first, as the caller promises
  return { ...found, proposals: [...found.proposals, ...added].toSorted((a, b) => b.confidence - a.confidence) }
}
