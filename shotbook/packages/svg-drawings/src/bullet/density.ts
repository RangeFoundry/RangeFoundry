import { type MaterialClass, materialDensityBound, materialOf } from './material.ts'
import { bulletOutline } from './outline.ts'
import { type BulletValues, bulletDimensions } from './profile.ts'

/** The density a bullet's mass and outline imply, against the bound of its material class. */
export interface OutlineDensity {
  /** Mass over the outline volume, g/cm³. */
  density: number
  material: MaterialClass
  /** {@link materialDensityBound} of the class, g/cm³. */
  bound: number
  /** The density lies above the bound: the outline is too small for the mass, or the record is wrong. */
  exceeds: boolean
}

/**
 * The density a bullet record's mass and default outline imply (mass over the volume of
 * `bulletOutline`, a cavity taken off), against the highest density of its material class.
 * Undefined without a length, a diameter, an outline or a material class. A density above the bound
 * means the outline undercounts the volume (a round or flat nose drawn too slim) or a record value
 * is wrong.
 */
export function outlineDensity(r: BulletValues & { mass: { value: number } }): OutlineDensity | undefined {
  const material = materialOf(r)
  const shape = bulletDimensions(r)
  if (!material || !shape) return
  const o = bulletOutline(shape)
  if ('reason' in o || !(o.volume > 0)) return
  // g over mm³ to g/cm³
  const density = (r.mass.value / o.volume) * 1000
  const bound = materialDensityBound[material]
  return { density, material, bound, exceeds: density > bound }
}
