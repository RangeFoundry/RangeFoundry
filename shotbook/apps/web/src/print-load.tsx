/** The load on paper: it is handed on, so a page has a load only where the user has ticked it for this one print. */
import { Button, Checkbox, Stack, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import type { CompareItem } from '@rangefoundry/session-compare'
import {
  ammunitionOf,
  type Group,
  placeKeys,
  positions,
  rests,
  type Session,
  type ShotbookFile,
  testOf,
  withField,
} from '@rangefoundry/session-model'
import { testOrder } from '@rangefoundry/session-stats'
import { addEnglish, enTest, type Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { printPage, Question } from './ui.tsx'

addEnglish(enTest)

/** Whether there is a load, a length, a powder or a lot of `groups` to print. */
export const hasLoad = (file: ShotbookFile, groups: readonly Group[]): boolean =>
  groups.some((g) => {
    const { lot, load = {} } = ammunitionOf(file, g) ?? {}
    return [g.loadChange, g.lot, lot, load.charge, load.powder, load.overallLength, load.baseToOgive].some(Boolean)
  })

/** The next pages have the load. */
let isAsked = false

const forget = () => {
  isAsked = false
}

/** Whether the pages that are made now have the load: said once, for the print window it was asked for. */
export function takesLoad(): boolean {
  const was = isAsked
  forget()
  return was
}

/** Prints with the load. Until the window opens a touch or a key takes that back: the print command of the browser never has it. */
function printWithLoad(): void {
  isAsked = true
  for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, forget, { once: true, capture: true })
  void printPage()
}

const plain = (g: Group): Group => withField(withField(g, 'loadChange', undefined), 'lot', undefined)

const listed: readonly string[] = [...positions, ...rests]

/** `of` without a position or a rest in the user's own words. */
const withoutOwnPlace = <T extends Group | Session>(of: T): T =>
  placeKeys.reduce((all, key) => (listed.includes(all[key] ?? '') ? all : withField(all, key, undefined)), of)

/** `session` as every paper without its loads shows it. In a ladder everything may tell them: its groups are numbered in the order of the table, and its name, its note, its ammunition and a position in own words are left out. */
export function withoutLoads(file: ShotbookFile, session: Session, t: Translate): Session {
  if (testOf(session) !== 'ladder') return { ...session, groups: session.groups.map(plain) }
  const { name: _, notes: __, ammunitionId: ___, lot: ____, ...rest } = withoutOwnPlace(session)
  const groups = testOrder(file, session).map(
    ({ group }, i): Group => ({
      ...withField(plain(withoutOwnPlace(group)), 'ammunitionId', undefined),
      name: t('group.defaultName', { n: i + 1 }),
    }),
  )
  return { ...rest, name: t('sheet.ladder'), groups }
}

/** `item` of a comparison, with its session as {@link withoutLoads} has it. */
export function itemWithoutLoads(file: ShotbookFile, item: CompareItem, t: Translate): CompareItem {
  const session = withoutLoads(file, item.session, t)
  const ofPaper = (all: readonly Group[]) => all.flatMap((g) => session.groups.find((own) => own.id === g.id) ?? [])
  const [group] = ofPaper(item.group ? [item.group] : [])
  return { ...item, session, ...(group && { group }), groups: ofPaper(item.groups) }
}

/** Asks before printing whether the load goes on paper too; not at first. */
export function PrintQuestion(props: { isLadder: boolean; opened: boolean; onClose: () => void }): ReactElement {
  const { isLadder, opened } = props
  const t = useText()
  const [isOn, setOn] = useState(false)
  const close = () => {
    setOn(false)
    props.onClose()
  }
  return (
    <Question
      opened={opened}
      onClose={close}
      title={t('print')}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <Stack gap="xs">
          <Checkbox
            label={t('print.withLoad')}
            checked={isOn}
            onChange={(e) => setOn(e.currentTarget.checked)}
            styles={{ body: { alignItems: 'center', minHeight: 44 } }}
          />
          {isLadder && (
            <Text size="sm" c="dimmed">
              {t('print.withoutLoad')}
            </Text>
          )}
        </Stack>
      }
    >
      <Button variant="default" onClick={close}>
        {t('cancel')}
      </Button>
      <Button
        onClick={() => {
          close()
          if (isOn) printWithLoad()
          else void printPage()
        }}
      >
        {t('print')}
      </Button>
    </Question>
  )
}
