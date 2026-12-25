/** With 2 and `m` degrees of freedom, in closed form: the distribution function is 1 - I_k(m/2, 1) with k = m / (m + 2x) (NIST/SEMATECH 1.3.6.6.5), and I_k(a, 1) = k^a (DLMF 8.17.1 and 8.17.2 at b = 1). */
import { lnGammaPlusOne } from './chi-square.ts'
import { need } from './issue.ts'

/** The `x` at which the distribution function of F(2, m) is `p`; p in (0, 1), m above 0. */
export function fQuantileTwoNumeratorDegrees(p: number, m: number): number {
  need(p > 0 && p < 1, { code: 'probabilityOutsideUnit', params: {} })
  need(m > 0, { code: 'degreesOfFreedomNotPositive', params: {} })
  // expm1 keeps precision for large m, where (1 - p)^(-2/m) is close to 1
  return (m / 2) * Math.expm1((-2 / m) * Math.log1p(-p))
}

/** The continued fraction of I_x(a, b) (DLMF 8.17.22, https://dlmf.nist.gov/8.17#E22) by the modified Lentz method; it converges fast for x below (a + 1) / (a + b + 2). */
export function betaFraction(x: number, a: number, b: number): number {
  const tiny = 1e-300
  const guard = (v: number) => (Math.abs(v) < tiny ? tiny : v)
  let c = 1
  let d = 1 / guard(1 - ((a + b) * x) / (a + 1))
  let h = d
  for (let m = 1; m < 10000; m++) {
    const even = (m * (b - m) * x) / ((a + 2 * m - 1) * (a + 2 * m))
    d = 1 / guard(1 + even * d)
    c = guard(1 + even / c)
    h *= d * c
    const odd = (-(a + m) * (a + b + m) * x) / ((a + 2 * m) * (a + 2 * m + 1))
    d = 1 / guard(1 + odd * d)
    c = guard(1 + odd / c)
    const delta = d * c
    h *= delta
    if (Math.abs(delta - 1) < 1e-16) break
  }
  return h
}

/** I_x(a, b) by its fraction, for whole or half-whole a and b, with `y` = 1 - x given apart to keep its digits. */
function betaTail(x: number, y: number, a: number, b: number): number {
  // 1 / (a B(a, b)) = Gamma(a + b) / (Gamma(a + 1) Gamma(b))
  const lnFactor = lnGammaPlusOne(a + b) - Math.log(a + b) - lnGammaPlusOne(a) - lnGammaPlusOne(b) + Math.log(b)
  return Math.exp(a * Math.log(x) + b * Math.log(y) + lnFactor) * betaFraction(x, a, b)
}

/** P(F > `x`) for `n` and `m` degrees of freedom, positive whole numbers: I_k(m/2, n/2) with k = m / (m + n x) (NIST/SEMATECH 1.3.6.6.5). With n = 1 and x = t^2 it is P(|T| > t) of Student's t with m. */
export function fSurvival(x: number, n: number, m: number): number {
  need(
    [n, m].every((df) => Number.isInteger(df) && df > 0),
    { code: 'degreesOfFreedomNotPositiveWhole', params: {} },
  )
  if (!(x > 0)) return 1
  if (x === Number.POSITIVE_INFINITY) return 0
  const sum = m + n * x
  const [k, rest, a, b] = [m / sum, (n * x) / sum, m / 2, n / 2]
  // the other tail (DLMF 8.17.4) where the fraction of this one converges slowly
  return k < (a + 1) / (a + b + 2) ? betaTail(k, rest, a, b) : 1 - betaTail(rest, k, b, a)
}
