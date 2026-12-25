/** The `tel:` address of a phone number as people write it; undefined for a text that starts with none. An extension is left out: phones do not agree on how to dial it. */
export function telOf(phone: string): string | undefined {
  const number = /^[+(\d][\d\s()./\p{Pd}]*/u.exec(phone)?.[0]
  if (number === undefined) return undefined
  // "+49 (0)30": the 0 is only dialled inside the country
  const dialled = /^(\+|00)/.test(number) ? number.replaceAll(/\(0+\)/g, '') : number
  return `tel:${dialled.replaceAll(/[^+\d]/g, '')}`
}
