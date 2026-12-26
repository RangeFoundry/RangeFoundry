import type { Cartridge } from '@rangefoundry/range-catalog'
import type { ShoulderCurve, SpecValue } from '@rangefoundry/svg-drawings/cartridge'

/** What the drawing reads of a cartridge (`recordFigures`): the values of its sheet, each by its symbol. */
export function drawable(c: Cartridge): {
  id: string
  standard: string
  table?: string | undefined
  values: SpecValue[]
  shoulder?: Record<'cartridge' | 'chamber', ShoulderCurve> | undefined
} {
  const { table, values = {}, lengths = {}, shoulder } = c.sheet ?? {}
  const own =
    table === 'VII'
      ? { l: c.caseLength?.value }
      : { L3: c.caseLength?.value, L6: c.overallLength?.value, G1: c.bulletDiameter?.value }
  return {
    id: c.id,
    // the symbols and tables are those of C.I.P., also where the values are not
    standard: 'CIP',
    table,
    shoulder,
    values: [
      ...Object.entries({ ...values, ...own }).flatMap(([symbol, value]) =>
        value === undefined ? [] : [{ side: 'cartridge', symbol, value }],
      ),
      ...Object.entries(lengths).map(([variant, value]) => ({ side: 'cartridge', symbol: 'l', value, variant })),
    ],
  }
}
