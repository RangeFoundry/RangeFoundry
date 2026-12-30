/** The names that the app gives groups, in every language: one stays such a name when the user changes the language. */

/** 'group.defaultName' of each language, without the number: only the texts of one language are loaded. */
const words = ['Group', 'Gruppe', 'Groupement', 'Agrupación', 'Rosata', 'Grupa', 'Skupina', 'Träffbild']
const byDefault = new RegExp(`^(?:${words.join('|')}) (\\d+)$`)

/** The number in a name that the app gave a group; undefined for one of the user. */
export function defaultNumber(name: string): number | undefined {
  const n = byDefault.exec(name)?.[1]
  return n === undefined ? undefined : Number(n)
}
