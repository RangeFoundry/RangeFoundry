import { describe, expect, it } from 'vitest'
import { holeSizeOf, holeSizeOn, isAnother } from '../src/hole-size.ts'
import type { Proposals } from '../src/inference-port.ts'
import { defined } from './defined.ts'
import { faceById } from './face-render.ts'

/** What a search gives that finds holes with these confidences; below 0.375 they are weak. */
const found = (...confidences: number[]): Proposals => {
  const all = confidences.map((confidence, i) => ({
    x: 100 * i,
    y: 0,
    confidence,
    clusterSize: 1,
    clusterId: i,
    diameter: 20,
  }))
  return {
    proposals: all.filter((p) => p.confidence >= 0.375),
    weak: all.filter((p) => p.confidence < 0.375),
    flagged: [],
  }
}

/** A search that finds four clear holes at the true diameter (m), fewer the farther off it is, and keeps what it was asked. */
function photoOf(truth: number) {
  const asked: number[] = []
  const at = (diameter: number) => {
    const off = Math.abs(Math.log(diameter / truth))
    return found(...[0.95, 0.9, 0.85, 0.8].map((c) => c - off))
  }
  const search = async (diameter: number) => {
    asked.push(diameter)
    return at(diameter)
  }
  return { asked, at, search }
}

describe('holeSizeOf', () => {
  it('takes the common bullet the photo supports best', async () => {
    const { at, search } = photoOf(0.0045)
    expect(await holeSizeOf(0.00903, at(0.00903), {}, search)).toMatchObject({ bullet: 0.0045, diameter: 0.0045 })
  })

  it('takes a size with a small lead, and calls it clear only with a larger one', async () => {
    const nothing = found(0.38, 0.38)
    const small = async (d: number) => (d === 0.0045 ? found(0.9, 0.9, 0.9) : nothing)
    expect(await holeSizeOf(0.00903, nothing, {}, small)).toEqual({ bullet: 0.0045, diameter: 0.0045, clear: false })
    const large = async (d: number) => (d === 0.0045 ? found(0.9, 0.9, 0.9, 0.9) : nothing)
    expect(await holeSizeOf(0.00903, nothing, {}, large)).toEqual({ bullet: 0.0045, diameter: 0.0045, clear: true })
    // the same four holes, but the stated size sees something too
    expect((await holeSizeOf(0.00903, found(0.6, 0.6, 0.6), {}, large)).clear).toBe(false)
  })

  it('searches no other size when the stated one clearly works', async () => {
    const { asked, at, search } = photoOf(0.00903)
    expect((await holeSizeOf(0.00903, at(0.00903), {}, search)).bullet).toBe(0.00903)
    expect(asked).toEqual([])
  })

  it('stays with the stated size when another one does about as well, or none works', async () => {
    const same = async () => found(0.6, 0.55)
    expect((await holeSizeOf(0.00903, found(0.58, 0.55), {}, same)).bullet).toBe(0.00903)
    const poor = async () => found(0.5, 0.45, 0.3, 0.3)
    expect((await holeSizeOf(0.00903, found(0.4, 0.3, 0.3, 0.3, 0.3), {}, poor)).bullet).toBe(0.00903)
  })

  it('looks at the common sizes when the holes are too small for the model at the stated one', async () => {
    const { search } = photoOf(0.00903)
    const big = async (diameter: number) => (diameter < 0.007 ? undefined : search(diameter))
    expect((await holeSizeOf(0.0045, undefined, {}, big)).bullet).toBe(0.00903)
  })

  it('tells the face by the stated bullet when that fits one of the same rings at another size', async () => {
    // the photo shows the 50 m face, taken for the 25 m one of half its size: a 7.82 mm hole looks 3.91 mm wide
    const [face, other] = [faceById('bdmp-nr1-25m'), faceById('bdmp-nr1-50m')]
    const looks = (0.00782 * face.blackDiameter.value) / other.blackDiameter.value
    const { at, search } = photoOf(looks)
    const size = await holeSizeOf(0.00782, at(0.00782), { face, alternatives: [other] }, search)
    expect(size).toMatchObject({ bullet: 0.00782, face: other, diameter: looks })
  })

  it('never speaks for a face kept out of the automatic search', async () => {
    const face = faceById('issf-25m-precision-50m-pistol')
    const alternatives = [faceById('nsra-pistol-pl12'), faceById('dfs-100m')]
    expect(alternatives.map((f) => f.photoSearch)).toEqual([false, false])
    // what a 9 mm bullet leaves in paper, which is what a 5.33 mm one on the PL12 looks like
    const { at, search } = photoOf(0.0074)
    const size = await holeSizeOf(0.00903, at(0.00903), { face, alternatives }, search)
    expect(size.face).toBeUndefined()
  })
})

/** A search that sees only holes that look large on the face at hand, and those faintly. */
const weak = async (diameter: number) => (diameter < 0.0115 ? undefined : found(0.5, 0.4))

it('takes another face before no search at all, when the model sees no holes of the size on the first one', async () => {
  const [face, other] = [faceById('bdmp-nr5'), faceById('issf-25m-precision-50m-pistol')]
  expect(await holeSizeOf(0.00903, undefined, { face, alternatives: [other] }, weak)).toMatchObject({
    face: other,
    clear: false,
  })
  // the bullet stated is no other one for that
  expect(await holeSizeOf(0.00903, undefined, {}, weak)).toEqual({ bullet: 0.00903, diameter: 0.00903 })
})

describe('holeSizeOn', () => {
  const long = 2000
  /** The size on a photo at this scale by a search that finds four holes best at each of these sizes, px. */
  const sizeOn = (pxPerM: number, holes: readonly number[], target = {}, stated?: number) => {
    const asked: number[] = []
    const search = async (diameter: number) => {
      const px = diameter * pxPerM
      asked.push(px)
      return found(
        ...holes.flatMap((size) => [0.95, 0.9, 0.85, 0.8].map((c) => Math.max(0.3, c - Math.abs(Math.log(px / size))))),
      )
    }
    return { asked, size: holeSizeOn(long, { pxPerM, ...target }, search, stated).then(defined) }
  }

  it.each([25, 40, 70, 130, 220])('measures holes of %d px whatever the scale of the photo', async (px) => {
    for (const pxPerM of [1000, 3000, 6000]) {
      const { asked, size } = sizeOn(pxPerM, [px])
      const { diameter } = await size
      expect(Math.abs(Math.log((diameter * pxPerM) / px))).toBeLessThan(0.1)
      expect(asked.length).toBeLessThanOrEqual(11)
    }
  })

  it('names the common bullet nearest to the holes, clear when no far size does nearly as well', async () => {
    expect(await sizeOn(6000, [0.0092 * 6000]).size).toMatchObject({ bullet: 0.00903, clear: true })
    expect((await sizeOn(6000, [0.0092 * 6000, 0.03 * 6000]).size).clear).toBe(false)
  })

  it('takes the smaller of two sizes that do about as well: the larger one is print', async () => {
    const { diameter } = await sizeOn(6000, [40, 160]).size
    expect(Math.abs(Math.log((diameter * 6000) / 40))).toBeLessThan(0.1)
  })

  it('names the face on which a common bullet leaves such holes, else their own size, never as clear', async () => {
    const [face, other] = [faceById('bdmp-nr5'), faceById('issf-25m-precision-50m-pistol')]
    const looks = (0.00903 * face.blackDiameter.value) / other.blackDiameter.value
    const seen = await sizeOn(3000, [looks * 3000], { face, alternatives: [other] }).size
    expect(seen).toMatchObject({ bullet: 0.00903, face: other })
    const alone = await sizeOn(3000, [looks * 3000], { face }).size
    expect(alone).toEqual({ bullet: alone.diameter, diameter: alone.diameter, clear: false })
  })

  it('names the stated bullet where the holes look like it, on the face at hand first, then on another', async () => {
    const [face, other] = [faceById('bdmp-nr1-25m'), faceById('bdmp-nr1-50m')]
    // nearer to 7.82 mm, but well within what a 9 mm bullet leaves
    const near = await sizeOn(6000, [0.0079 * 6000], { face, alternatives: [other] }, 0.00903).size
    expect([near.bullet, near.face]).toEqual([0.00903, undefined])
    const looks = (0.00903 * face.blackDiameter.value) / other.blackDiameter.value
    const twin = await sizeOn(6000, [looks * 6000], { face, alternatives: [other] }, 0.00903).size
    expect(twin).toMatchObject({ bullet: 0.00903, face: other })
    expect((await sizeOn(6000, [0.0057 * 6000], { face }, 0.00903).size).bullet).toBe(0.0057)
  })

  it('measures nothing when the model finds too little at any size', async () => {
    expect(await holeSizeOn(long, { pxPerM: 3000 }, async () => undefined)).toBeUndefined()
  })
})

it('neither tries nor gives a size under 9 px without a fitted face, where noise looks like holes', async () => {
  const { asked, search } = photoOf(8)
  const size = await holeSizeOn(1000, { pxPerM: 1 }, search)
  expect(Math.min(...asked)).toBeGreaterThanOrEqual(9)
  expect(defined(size).diameter).toBeGreaterThanOrEqual(9)
})

it('takes holes a little smaller than the bullet for its own, as paper closes behind it', () => {
  expect([isAnother(0.00782, 0.00903), isAnother(0.0057, 0.00903), isAnother(0.00903, 0.0045)]).toEqual([
    false,
    true,
    true,
  ])
})
