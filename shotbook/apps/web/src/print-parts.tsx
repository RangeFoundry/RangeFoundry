/** What the printed pages of a session and of a group have in common. */
import { Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { hasBulls, useText } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  type Group,
  type Load,
  type OwnAmmunition,
  type Session,
  setupKeys,
  shotFaceId,
  withField,
} from '@rangefoundry/session-model'
import { type LoadKey, loadOf } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { useAmmunitionLine } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { useCartridges, useTargetFaces } from './catalog.ts'
import type { GroupResult } from './group-result.ts'
import { useGroupResult, useWeather } from './print.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { type SetupWord, useSetupValues } from './setup-text.ts'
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

/** The height of the paper with the least room, that of a phone, mm; and about that of a heading and of a line under it. */
export const [leastPage, heading, row] = [236, 10, 4.3]

/** About how high the note of `session` is, mm. */
export const noteHeight = ({ notes }: Session): number =>
  notes ? heading + notes.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / 110)), 0) * row : 0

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
  weaponId: 'setup.weapon',
  ammunitionId: 'setup.ammunition',
  position: 'setup.position',
} as const satisfies Record<SetupWord, string>

/** What a page says of a setup, in this order. */
export const printKeys = [...setupKeys, 'position'] as const satisfies readonly SetupWord[]

export type SetupValues = Record<SetupWord, string | undefined>

/** `name`, or a sign for it while the records with the names are not there: until then it is an id. */
const nameOf = (records: unknown, name: string | undefined) => (records ? name : name && '…')

/** Gives the bullet, the load and the lot of `group` in one line, with what it changed of them, but for the `varied` one. */
export function useLoadLine(): (group: Group, varied?: LoadKey) => string {
  const { file } = useBook()
  const lineOf = useAmmunitionLine()
  return (group, varied) => {
    const { cartridgeId: _, ...own }: Omit<OwnAmmunition, 'id'> = ammunitionOf(file, group) ?? {
      name: '',
      kind: 'load',
    }
    const keys = ['charge', 'overallLength', 'baseToOgive'] as const
    const load = keys.reduce<Load>(
      (l, key) => withField(l, key, key === varied ? undefined : loadOf(file, group, key)),
      own.load ?? {},
    )
    return lineOf({ ...own, load, ...(group.lot !== undefined && { lot: group.lot }) })
  }
}

/** Gives what `group` was shot with in words, undefined where it is not given; `withLoad` with its load and its lot, else without them, as paper is handed on. */
export function useGroupValues(withLoad = false, varied?: LoadKey): (session: Session, group: Group) => SetupValues {
  const [valuesOf, noSingle, loadLine] = [useSetupValues(), useNoSingleText(), useLoadLine()]
  const { cartridges, faces, disciplines } = useScoring()
  return (session, group) => {
    const { loadChange: _, lot: __, ...set } = group
    const values = valuesOf(set)
    return {
      cartridgeId: nameOf(cartridges, values.cartridgeId),
      faceId: nameOf(faces, values.faceId),
      distance: noSingle(session, group) ?? values.distance,
      disciplineId: nameOf(disciplines, values.disciplineId),
      weaponId: values.weaponId,
      ammunitionId: onlyTexts([values.ammunitionId, withLoad && loadLine(group, varied)]).join(' · ') || undefined,
      position: values.position,
    }
  }
}

/** The values that all of `groups` have in common, also that it is not given. */
export const commonKeys = (groups: readonly SetupValues[]): SetupWord[] =>
  printKeys.filter((key) => groups.every((g) => g[key] === groups[0]?.[key]))

/** Whether a page has something to say of `key`: a value that is not given is missing there, but not every one has weapons or ammunition, or says the position. */
const isTold = (of: SetupValues) => (key: SetupWord) =>
  !['weaponId', 'ammunitionId', 'position'].includes(key) || of[key] !== undefined

/** What it was shot with, each value under its name; one that is not given says so. */
export function Setup({ of, keys = printKeys }: { of: SetupValues; keys?: readonly SetupWord[] }): ReactElement {
  const t = useText()
  return (
    <dl className="print-setup">
      {keys.filter(isTold(of)).map((key) => (
        <div key={key}>
          <dt>{t(setupLabels[key])}</dt>
          <dd>{of[key] ?? <i>{t('setup.notGiven')}</i>}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Gives the values of `keys` in one line, for a group that differs from the others in them. */
export function useDifference(): (of: SetupValues, keys: readonly SetupWord[]) => string {
  const t = useText()
  return (of, keys) => {
    const missing = keys.filter((key) => of[key] === undefined && isTold(of)(key)).map((key) => t(setupLabels[key]))
    return onlyTexts([
      ...keys.map((key) => of[key]),
      missing.length > 0 && `${missing.join(', ')} ${t('setup.notGiven')}`,
    ]).join(' · ')
  }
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
