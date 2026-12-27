/** What the printed pages of a session and of a group have in common. */
import { Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { hasBulls, useText } from '@rangefoundry/range-ui'
import { type Group, type Session, type SetupKey, setupKeys, shotFaceId } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useCartridges, useTargetFaces } from './catalog.ts'
import type { GroupResult } from './group-result.ts'
import { useGroupResult, useWeather } from './print.tsx'
import { useSettings } from './settings.tsx'
import { useSetupValues } from './setup-text.ts'
import { useNoSingleText } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import { faceOf } from './TargetPanel.tsx'

export const onlyTexts = (all: readonly (string | false | undefined)[]): string[] =>
  all.filter((x): x is string => typeof x === 'string' && x !== '')

/** The result that a page is about, large at the right of its head. */
export interface MainValue {
  value: string
  /** What it is, and what else to say of it. */
  of: readonly (string | false | undefined)[]
}

/** What the page is about, when and where it was, and its result. `title` is the name of the group or the session; the date and the name of the session follow where they are not the title. */
export function Head(props: { session: Session; title: string; name?: string; main?: MainValue | undefined }) {
  const { session, title, name, main } = props
  const { language } = useSettings().display
  const day = dayText(session.date, language)
  const about = onlyTexts([title !== day && day, name !== day && name, session.place, useWeather(session)])
  return (
    <header className="print-head">
      <div>
        <Title order={1}>{title}</Title>
        {about.length > 0 && <Text>{about.join(' · ')}</Text>}
      </div>
      {main && (
        <div className="print-main">
          <b>{main.value}</b>
          <Text size="xs">{onlyTexts(main.of).join(' · ')}</Text>
        </div>
      )}
    </header>
  )
}

/** The note of the session, under its heading. */
export function Note({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  if (!session.notes) return null
  return (
    <section>
      <Title order={2}>{t('session.notes')}</Title>
      <Text className="print-note">{session.notes}</Text>
    </section>
  )
}

const setupLabels = {
  cartridgeId: 'setup.cartridge',
  faceId: 'setup.face',
  distance: 'setup.distance',
  disciplineId: 'setup.discipline',
} as const satisfies Record<SetupKey, string>

export type SetupValues = Record<SetupKey, string | undefined>

/** Gives what `group` was shot with in words, undefined where it is not given. */
export function useGroupValues(): (session: Session, group: Group) => SetupValues {
  const [valuesOf, noSingle] = [useSetupValues(), useNoSingleText()]
  return (session, group) => {
    const values = valuesOf(group)
    return { ...values, distance: noSingle(session, group) ?? values.distance }
  }
}

/** The values that all of `groups` have in common, also that it is not given. */
export const commonKeys = (groups: readonly SetupValues[]): SetupKey[] =>
  setupKeys.filter((key) => groups.every((g) => g[key] === groups[0]?.[key]))

/** What it was shot with, each value under its name; one that is not given says so. */
export function Setup({ of, keys = setupKeys }: { of: SetupValues; keys?: readonly SetupKey[] }): ReactElement {
  const t = useText()
  return (
    <dl className="print-setup">
      {keys.map((key) => (
        <div key={key}>
          <dt>{t(setupLabels[key])}</dt>
          <dd>{of[key] ?? <i>{t('setup.notGiven')}</i>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Gives the values of `keys` in one line, for a group that differs from the others in them. */
export function useDifference(): (of: SetupValues, keys: readonly SetupKey[]) => string {
  const t = useText()
  return (of, keys) => keys.map((key) => of[key] ?? `${t(setupLabels[key])} ${t('setup.notGiven')}`).join(' · ')
}

/** The results of `groups`, as their screens have them. */
export function useResults(session: Session, groups: readonly Group[]): GroupResult[] {
  const [resultOf, suggestions] = [useGroupResult(), useSuggestions()]
  return groups.map((group) => resultOf(session, group, suggestions(session, group).suggested))
}

/** Gives what the target of a group is drawn with: its face, and the hole that its score or its cartridge gives. */
export function useDrawnWith() {
  const [faces, cartridges] = [useTargetFaces(), useCartridges()]
  return (group: Group, { score }: GroupResult) => {
    const recognised = faceOf(shotFaceId(group), faces)
    const bullet = findById(cartridges ?? [], group.cartridgeId ?? '')?.bulletDiameter
    return {
      // a face to confirm is drawn only where the sizes rest on it, which the words say
      face: group.faceId !== undefined || hasBulls(recognised) ? recognised : undefined,
      hole: (score && !('issue' in score) && score.hole) || (bullet && bullet.value / 1000),
    }
  }
}
