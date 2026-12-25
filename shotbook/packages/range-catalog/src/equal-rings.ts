/** The rings from `lowest` to the ten, outermost first: each is wider by `step` than the one inside it. */
export const equalRings = (ten: number, step: number, lowest: number): { value: number; diameter: number }[] =>
  Array.from({ length: 11 - lowest }, (_, i) => ({ value: lowest + i, diameter: ten + (10 - lowest - i) * step }))
