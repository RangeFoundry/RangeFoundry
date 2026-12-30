import { expect, it } from 'vitest'
import { defaultNumber } from '../src/default-name.ts'

const texts = import.meta.glob<Record<string, Record<string, unknown>>>('../../../packages/texts/src/text-??.ts', {
  eager: true,
})

it('knows the default name of a group in every language, and takes no name of the user for one', () => {
  const names = Object.values(texts).flatMap((m) => Object.values(m).map((all) => all['group.defaultName']))
  const own = names.filter((name) => typeof name === 'string')
  expect(own.map((name) => defaultNumber(name.replace('{n}', '12')))).toEqual(Array.from({ length: 8 }, () => 12))
  expect(['Group', 'Group 1 again', 'My Group 1', '12'].map(defaultNumber)).toEqual(Array(4).fill(undefined))
})
