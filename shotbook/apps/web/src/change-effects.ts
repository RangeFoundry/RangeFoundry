/** All changes of a weapon, and what its results say of each. */
import { changesOf, type OwnWeapon } from '@rangefoundry/session-model'
import { effectOf, type KindEffect, type Looked, setupRuns, weaponDays } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useMemo } from 'react'
import { useBook } from './book.tsx'
import { useChangeText, useRunText } from './change-text.ts'
import { useIdNow } from './listed-ammunition.ts'
import { type Results, useResults } from './Results.tsx'

/** A change as the list has it. */
export type ChangeRow = { id: string; date: string } & Looked

const isLot = ({ run }: ChangeRow) => run?.kind === 'lot'

/** All changes of `weapon`, the last first, but those of new lots after all others: there may be many; of one day those the user entered first. `effectsOf` is undefined while the catalogue loads. */
export function useChanges(weapon: OwnWeapon): {
  rows: ChangeRow[]
  results: Results | null
  effectsOf: ((row: ChangeRow) => KindEffect[]) | undefined
} {
  const { file } = useBook()
  const idNow = useIdNow()
  const results = useResults()
  return useMemo(() => {
    const changes = changesOf(weapon)
    const names = { idNow, ammunition: file.ammunition ?? [] }
    const runs = setupRuns(file.sessions, weapon.id, names)
    const rows: ChangeRow[] = [
      ...changes.toReversed().map((change) => ({ id: change.id, date: change.date, change })),
      ...runs.map((run) => ({ id: run.id, date: run.first.date, run })),
    ].toSorted((a, b) => Number(isLot(a)) - Number(isLot(b)) || b.date.localeCompare(a.date))
    if (!results || rows.length === 0) return { rows, results, effectsOf: undefined }
    const r = results.records
    const days = weaponDays(file, weapon.id, r, names)
    return { rows, results, effectsOf: (row) => effectOf(days, row, { changes, runs, r }) }
  }, [file, idNow, results, weapon])
}

/** Gives the title of a change, and what is known of it. */
export function useRowText(): (weapon: OwnWeapon, row: Looked) => { title: string; facts: string[] } {
  const changeText = useChangeText()
  const runText = useRunText()
  return (weapon, { change, run }) => (run ? runText(run) : changeText(weapon, change))
}

/** The answer in a few words; without a session that counts none is possible. */
export const answerText = (effect: KindEffect | undefined, t: Translate): string =>
  t(`effect.${effect?.answer ?? 'never'}`)

/** Gives what else changed with it: "New trigger", with `hasFacts` "Other ammunition (B instead of A)". */
export function useAlsoText(): (weapon: OwnWeapon, effect: KindEffect | undefined, hasFacts?: boolean) => string {
  const changeText = useChangeText()
  const runText = useRunText()
  return (weapon, effect, hasFacts = false) =>
    [
      ...(effect?.also.changes ?? []).map((change) => changeText(weapon, change)),
      ...(effect?.also.setup ?? []).map(runText),
    ]
      .map(({ title, facts }) => (hasFacts && facts.length > 0 ? `${title} (${facts.join(', ')})` : title))
      .join(', ')
}
