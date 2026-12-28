/** Copying what a list says of a product into a form of the user's own. */
import { Button, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { Question, wrapping } from './ui.tsx'

addEnglish(enWeapon)

/** What the list said last; a key without a value is the user's own. */
type Said<T> = { [K in keyof T]?: T[K] | undefined }

const without = (keys: readonly PropertyKey[]) => Object.fromEntries(keys.map((key) => [key, undefined]))

/** Which of the keys of `next` hold in `now` what the user entered: something else than the list said `last`. */
const enteredIn = <T extends object>(now: T, last: Said<T>, next: Partial<T>): (keyof T)[] =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of a part of T
  (Object.keys(next) as (keyof T)[]).filter(
    (key) => now[key] !== undefined && now[key] !== '' && now[key] !== last[key],
  )

/**
 * `copy` hands the values of a product to `set`; one that is there and undefined empties what an earlier product filled
 * in. What the user entered stays where the list says nothing, and where it says something else the form draws a
 * `question`. `now` is what the form holds, `first` what of it came with it and not from the user. `typed` tells which
 * keys the user has just entered: they are theirs also where the list says the same.
 */
export function useCopying<T extends object>(
  now: T,
  first: Partial<T>,
  set: (values: Partial<T>) => void,
): { copy: (next: Partial<T>) => void; typed: (...keys: (keyof T)[]) => void; question: ReactElement } {
  const t = useText()
  const [last, setLast] = useState<Said<T>>(first)
  const [asked, setAsked] = useState<Partial<T>>()
  const write = (next: Partial<T>, keepsMine: boolean) => {
    const entered = enteredIn(now, last, next)
    const kept = new Set<PropertyKey>(entered.filter((k) => keepsMine || next[k] === undefined))
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a part of a part of T
    set(Object.fromEntries(Object.entries(next).filter(([k]) => !kept.has(k))) as Partial<T>)
    setLast((l) => ({ ...l, ...next, ...without(entered.filter((k) => kept.has(k) || now[k] === next[k])) }))
    setAsked(undefined)
  }
  return {
    copy: (next) => {
      const isOther = enteredIn(now, last, next).some((k) => next[k] !== undefined && next[k] !== now[k])
      if (isOther) setAsked(next)
      else write(next, false)
    },
    typed: (...keys) => setLast((l) => ({ ...l, ...without(keys) })),
    question: (
      <Question
        opened={asked !== undefined}
        onClose={() => setAsked(undefined)}
        title={t('list.clash.title')}
        closeButtonProps={{ 'aria-label': t('close') }}
        text={<Text>{t('list.clash', { keep: t('setup.keepMine') })}</Text>}
      >
        <Button {...wrapping} variant="default" onClick={() => asked && write(asked, false)}>
          {t('file.same.replace')}
        </Button>
        <Button {...wrapping} onClick={() => asked && write(asked, true)}>
          {t('setup.keepMine')}
        </Button>
      </Question>
    ),
  }
}
