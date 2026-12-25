/** The default order of cartridges in every list. */
import { compareNames } from './competition-order.ts'

const leadingNumber = /^\s*(\d+(?:[.,]\d+)?)/

/** Orders cartridge names: a leading number by value (5,6 after 5,56), then the rest with numbers by value. */
export function compareCartridgeNames(a: string, b: string): number {
  const x = leadingNumber.exec(a)
  const y = leadingNumber.exec(b)
  if (x?.[1] && y?.[1])
    return (
      Number(x[1].replace(',', '.')) - Number(y[1].replace(',', '.')) ||
      compareNames(a.slice(x[0].length), b.slice(y[0].length))
    )
  if (x) return -1
  return y ? 1 : compareNames(a, b)
}
