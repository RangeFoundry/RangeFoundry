/** `values` without those that are empty, its texts without spaces around them: the file holds no empty fields. */
export function filled<T extends object>(values: { [K in keyof T]: T[K] | undefined }): T {
  const all = Object.entries(values).map(([key, x]) => [key, typeof x === 'string' ? x.trim() : x])
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only optional fields may be empty: the name is checked before
  return Object.fromEntries(all.filter(([, x]) => x !== undefined && x !== '')) as T
}
