/** How large the holes on a photo are, and which bullet made them: the stated one, or the one the model's own finds speak for. */
import type { Proposals } from './inference-port.ts'
import { clamp } from './raster-ops.ts'
import type { PrintedFace } from './target-face.ts'

/** Common bullet diameters, m: 4.5 mm air gun, .22, .30, 9 mm and, between .40 and .45, 10.9 mm. */
const COMMON: readonly number[] = [0.0045, 0.0057, 0.00782, 0.00903, 0.0109]

// Own rules, measured together.
/** Two sizes nearer than this are not told apart. */
const SAME = 1.12
/** A place the model is less confident of speaks against a size, a clearer one for it. */
const EVEN = 0.42
/** Another size needs this much support of its own, this much more than the stated one, and this many times as much. */
const LEAD = 0.2
const LEAD_FACTOR = 1.2
/** The other size is clear enough to tell the user with this much more support, about three clear holes: with the right size stated a photo seldom reaches it. */
const CLEAR_LEAD = 1.6
/** With this many clear holes, and no more marks that are not clear, the stated size needs no comparison. */
const CLEAR_HOLES = 3
const CLEAR = 0.625

/** A bullet that may have made the holes: its diameter (m), the other face the photo would then show, the size of its holes in m of the face at hand, and whether they speak clearly for it. */
export type HoleSize<F extends PrintedFace = PrintedFace> = {
  bullet: number
  face?: F
  diameter: number
  clear?: boolean
}

/** A bullet can leave holes this many times smaller than itself in paper, so a size nearer to the stated one says nothing against it. */
const ANOTHER = 1.25

/** Sizes of holes this many times apart, or more, are far from each other. */
const FAR = 1.6

const ratio = (a: number, b: number) => Math.max(a / b, b / a)

/** Whether two bullet diameters are too near each other for their holes to be told apart. */
export const isNear = (a: number, b: number): boolean => ratio(a, b) < SAME

/** Whether holes of a `bullet` (m) speak against the stated one, not only for paper that closed behind it. */
export const isAnother = (bullet: number, stated: number): boolean => ratio(bullet, stated) >= ANOTHER

/** The sizes to compare with the `stated` one, the likeliest first: that bullet on another face of the same rings, then the common ones on the face at hand and on the others. None is on a face kept out of the automatic search. */
function othersThan<F extends PrintedFace>(
  stated: number,
  face: F | undefined,
  alternatives: readonly F[],
): HoleSize<F>[] {
  const open = onOthers(face, alternatives)
  const all = [...open([stated]), ...COMMON.map((bullet) => ({ bullet, diameter: bullet })), ...open(COMMON)]
  const kept: HoleSize<F>[] = []
  for (const s of all)
    if (!isNear(s.diameter, stated) && !kept.some((k) => isNear(s.diameter, k.diameter))) kept.push(s)
  return kept
}

/** Gives the size of the holes of `bullets` were the photo to show one of the `alternatives` to `face`. */
const onOthers =
  <F extends PrintedFace>(face: F | undefined, alternatives: readonly F[]) =>
  (bullets: readonly number[]): HoleSize<F>[] =>
    alternatives
      .filter((f) => f.photoSearch !== false)
      .flatMap((other) =>
        // the photo gives one black area: on a larger face its px per m are fewer
        bullets.flatMap((bullet) =>
          face
            ? [{ bullet, face: other, diameter: (bullet * face.blackDiameter.value) / other.blackDiameter.value }]
            : [],
        ),
      )

const support = ({ proposals, weak = [] }: Proposals): number =>
  [...proposals, ...weak].reduce((sum, p) => sum + p.confidence - EVEN, 0)

/** A search that could not run supports nothing. */
const supportOf = (found: Proposals | undefined): number => (found ? support(found) : 0)

export const clearlyWorks = (found: Proposals | undefined): boolean => {
  const proposals = found?.proposals ?? []
  const clear = proposals.filter((p) => p.confidence >= CLEAR).length
  return clear >= CLEAR_HOLES && clear >= proposals.length / 2
}

/** A size with the support of its search, whether that could run, and whether it found any hole. */
type Tried<F extends PrintedFace> = { size: HoleSize<F>; its: number; ran: boolean; any: boolean }

const triedAt = <F extends PrintedFace>(size: HoleSize<F>, found: Proposals | undefined): Tried<F> => ({
  size,
  its: supportOf(found),
  ran: found !== undefined,
  any: !!found?.proposals.length,
})

/** The size searched for, `first`, unless the model cannot see holes of it: then the best of those at which it finds anything, of the `stated` bullet on another face, which comes before the simpler search. */
function withoutLead<F extends PrintedFace>(first: Tried<F>, others: readonly Tried<F>[], stated: number): Tried<F> {
  if (first.ran) return first
  const able = others.filter((t) => t.any && t.size.bullet === stated)
  return able.toSorted((a, b) => b.its - a.its)[0] ?? first
}

/**
 * The size of the holes: `stated` (m), unless `search` (which gets a diameter in m of the face at hand) supports another
 * one clearly better. `found` is what the search at the stated size gave, undefined when it could not run.
 */
export async function holeSizeOf<F extends PrintedFace>(
  stated: number,
  found: Proposals | undefined,
  { face, alternatives = [] }: { face?: F | undefined; alternatives?: readonly F[] | undefined },
  search: (diameter: number) => Promise<Proposals | undefined>,
): Promise<HoleSize<F>> {
  if (clearlyWorks(found)) return { bullet: stated, diameter: stated }
  let best = triedAt<F>({ bullet: stated, diameter: stated }, found)
  const own = best.its
  const tried: Tried<F>[] = [best]
  let most = Math.max(LEAD, own + LEAD, own * LEAD_FACTOR)
  for (const size of othersThan(stated, face, alternatives)) {
    const one = triedAt(size, await search(size.diameter))
    tried.push(one)
    if (one.its > most) [best, most] = [one, one.its]
  }
  if (best === tried[0]) best = withoutLead(best, tried, stated)
  return best === tried[0] ? best.size : { ...best.size, clear: best.its - Math.max(0, own) >= CLEAR_LEAD }
}

// The model's own response to the size of the holes measures them: it works at one size, and what it finds fades within
// a quarter of it. Own rules, measured together; only whether a size is clear also rests on CLEAR_LEAD, and on FAR, set by hand.
/** The smallest size tried, as a share of the photo's longer side, and how many, each half an octave above the one before: from about 1/108 to 1/7 of the photo. */
const SMALLEST = 2 ** 0.25 / 128
const SIZES = 9
/** No bullet leaves holes this small on a fitted face, m: smaller sizes find dots and digits. */
const LEAST_HOLE = 0.003
/** Without one, px: on a small picture smaller sizes find noise and thin lines. */
const LEAST_PX = 9
/** Nor this large on a fitted face, m, even one taken for another of three times its size: larger sizes find its black area. */
const MOST_HOLE = 0.04
/** As `EVEN`, for one size against the next. */
const EVEN_ALONE = 0.4
/** The least support, with a quarter of that at the sizes beside it, that says anything about the size. */
const SEEN = 0.1
/** The smallest size that does this much as well as the best is taken: larger ones find the digits and the centre of the face. */
const AS_WELL = 0.4

const supportAlone = (found: Proposals | undefined): number =>
  [...(found?.proposals ?? []), ...(found?.weak ?? [])].reduce((sum, p) => sum + p.confidence - EVEN_ALONE, 0)

/** Where the highest of three values one apart lies, -1 to 1, between them by a parabola. */
export function peakOf([a, b, c]: readonly [number, number, number]): number {
  if (b < a || b < c) return a >= c ? -1 : 1
  const bend = a - 2 * b + c
  return bend < 0 ? (0.5 * (a - c)) / bend : 0
}

/** The diameter of the holes in px of a photo `long` px on its longer side, and whether no size far from it does nearly as well; undefined when `search` (which gets a diameter in px) finds too little at any size. Only sizes from `least` to `most` px are tried and given. */
async function measured(
  long: number,
  [least, most]: readonly [number, number],
  search: (px: number) => Promise<Proposals | undefined>,
): Promise<{ px: number; clear: boolean } | undefined> {
  const isAllowed = (px: number) => px >= least && px <= most
  /** Nothing speaks for a size that is not allowed. */
  const itsOf = async (px: number) => (isAllowed(px) ? supportAlone(await search(px)) : 0)
  const tried: { px: number; its: number }[] = []
  for (let k = 0; k < SIZES; k++) {
    const px = long * SMALLEST * 2 ** (k / 2)
    if (isAllowed(px)) tried.push({ px, its: await itsOf(px) })
  }
  const itsAt = (k: number) => tried[k]?.its ?? 0
  const broad = tried.map(({ its }, k) => its + (itsAt(k - 1) + itsAt(k + 1)) / 4)
  const enough = Math.max(SEEN, AS_WELL * Math.max(...broad))
  const isTop = (v: number, k: number) => v >= Math.max(broad[k - 1] ?? v, broad[k + 1] ?? v)
  const best = broad.findIndex((v, k) => v >= enough && isTop(v, k))
  const at = tried[best]
  if (!at) return undefined
  // a quarter octave to each side
  const below = await itsOf(at.px * 2 ** -0.25)
  const above = await itsOf(at.px * 2 ** 0.25)
  const [first, last] = [itsAt(best - 1), itsAt(best + 1)]
  const off = peakOf([below + (first + at.its) / 2, at.its + (below + above) / 2, above + (at.its + last) / 2])
  const px = clamp(at.px * 2 ** (off / 4), least, most)
  const rivals = tried.filter((t) => ratio(t.px, px) >= FAR).map((t) => t.its)
  return { px, clear: Math.max(below, at.its, above) - Math.max(0, ...rivals) >= CLEAR_LEAD }
}

/** The bullet that leaves holes of about `diameter` (m of the face at hand): the `stated` one on that face, else on another one, then a common one likewise; without one the holes name their own size, which is not clear, as the scale is likely off. */
export function named<F extends PrintedFace>(
  { diameter, clear }: { diameter: number; clear: boolean },
  { face, alternatives = [] }: { face?: F | undefined; alternatives?: readonly F[] | undefined },
  stated: number | undefined,
): HoleSize<F> {
  const nearest = (sizes: readonly HoleSize<F>[]) =>
    sizes
      .filter((s) => !isAnother(s.diameter, diameter))
      .toSorted((a, b) => ratio(a.diameter, diameter) - ratio(b.diameter, diameter))[0]
  const likeOne = (bullets: readonly number[]) =>
    nearest(bullets.map((bullet) => ({ bullet, diameter: bullet }))) ?? nearest(onOthers(face, alternatives)(bullets))
  const like = (stated !== undefined && likeOne([stated])) || likeOne(COMMON)
  return like ? { ...like, diameter, clear } : { bullet: diameter, diameter, clear: false }
}

/**
 * The size of the holes on a photo `long` px on its longer side: the one at which `search`, which gets a diameter in m of the
 * face at hand, finds most. The scale and the `stated` bullet only name it. Undefined where it finds too little at any size.
 */
export async function holeSizeOn<F extends PrintedFace>(
  long: number,
  target: { pxPerM: number; face?: F | undefined; fit?: unknown; alternatives?: readonly F[] | undefined },
  search: (diameter: number) => Promise<Proposals | undefined>,
  stated?: number,
): Promise<HoleSize<F> | undefined> {
  const { pxPerM, fit } = target
  const most = fit ? MOST_HOLE * pxPerM : long
  // without a fitted face the scale can be far off, so it says nothing against a small size
  const least = fit ? LEAST_HOLE * pxPerM : LEAST_PX
  const size = await measured(long, [least, most], (px) => search(px / pxPerM))
  return size && named({ diameter: size.px / pxPerM, clear: size.clear }, target, stated)
}
