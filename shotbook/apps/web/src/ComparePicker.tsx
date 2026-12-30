import { Box, Button, Checkbox, Group, Paper, SegmentedControl, Text, TextInput } from '@mantine/core'
import { dayText, dayWords, formatNumber } from '@rangefoundry/locale-format'
import { type Cartridge, findById, type TargetFace } from '@rangefoundry/range-catalog'
import {
  aboutText,
  colon,
  type Display,
  dropSecond,
  forSizes,
  rounded,
  Sheet,
  shown,
  TargetThumb,
  tapOf,
  unbroken,
  useMoreRows,
  useText,
} from '@rangefoundry/range-ui'
import {
  type CompareItem,
  type CompareKind,
  chosenOf,
  finder,
  groupStatsOf,
  type ItemText,
  type LoadDifference,
  letters,
  loadDifferences,
  sectionsOf,
} from '@rangefoundry/session-compare'
import { shotsFired, shownName } from '@rangefoundry/session-model'
import { countedShots, type Faces, spread } from '@rangefoundry/session-stats'
import {
  addEnglish,
  enAmmunition,
  enProgress,
  type Message,
  message,
  type TextKey,
  type Translate,
} from '@rangefoundry/shotbook-texts'
import { memo, type ReactElement, useDeferredValue, useMemo, useRef, useState } from 'react'
import type { AmountUnit } from './amounts.ts'
import { useBook } from './book.tsx'
import { useAmmunitionUnits } from './load-text.ts'
import { useSettings } from './settings.tsx'
import { usePlaceWord, useSetupText } from './setup-text.ts'

addEnglish(enAmmunition)
// how the results call a session that is not complete
addEnglish(enProgress)

export const joined = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ')

/** The day of an item, "25 December 2026", with a number where another session would read the same: "25 December 2026 (2)". */
export const itemDay = ({ session, nth }: CompareItem, t: Translate): string =>
  `${dayText(session.date, t.language)}${nth === undefined ? '' : ` (${nth})`}`

/** The name of an item and what tells it from others, for the picks and the list. */
export function itemText(item: CompareItem, t: Translate): ItemText {
  const { session, group } = item
  const day = itemDay(item, t)
  const words = dayWords(session.date, t.language)
  const title = shownName(session)
  return group
    ? { name: group.name || t('group.unnamed'), where: joined(title, day, session.place), day: words }
    : { name: title ?? day, where: joined(title && day, session.place), day: words }
}

/** Whether `name` has `text` as words of its own: "Series 125 m" does not say 25 m. */
const says = (name: string, text: string): boolean =>
  name.split(text).some((before, i, parts) => {
    const after = parts[i + 1]
    return after !== undefined && !/[\p{L}\p{N}][.,]?$/u.test(before) && !/^[\p{L}\p{N}]/u.test(after)
  })

/** Gives what an item was shot with, each value once: cartridge, distance, weapon, ammunition and target face, without those its name says; `differs` where `among` do not have it alike, and `same`. */
export function useItemSetup(): (
  item: CompareItem,
  among?: readonly CompareItem[],
) => { differs: string; same: string } {
  const t = useText()
  const textOf = useSetupText()
  return (item, among = []) => {
    const { name } = itemText(item, t)
    const values = (['cartridgeId', 'distance', 'weaponId', 'ammunitionId', 'faceId'] as const).map((key) => {
      const of = ({ groups }: CompareItem) =>
        [
          ...new Set(
            groups.map((g) =>
              textOf({
                [key]: g[key],
                ...(key === 'ammunitionId' && g.lot && { lot: g.lot }),
                ...(key === 'ammunitionId' && g.loadChange && { loadChange: g.loadChange }),
              }),
            ),
          ),
        ]
          .filter(Boolean)
          .join(', ')
      const text = of(item)
      return { text: says(name, text) ? undefined : text, differs: new Set(among.map(of)).size > 1 }
    })
    const [differs, same] = [true, false].map((x) =>
      joined(...values.filter((v) => v.differs === x).map((v) => v.text)),
    )
    return { differs: differs ?? '', same: same ?? '' }
  }
}

/** `sizes` in one unit, which stands once at the end, with the same decimals: "42.0 / 42.3 gr". */
function amountsText(sizes: readonly number[], units: readonly AmountUnit[], language: string): string {
  const texts = (unit: AmountUnit) => sizes.map((si) => String(rounded(si / unit.factor, 4)))
  const decimals = (unit: AmountUnit) => Math.max(...texts(unit).map((x) => x.split('.')[1]?.length ?? 0))
  const [unit] = units.toSorted((a, b) => decimals(a) - decimals(b))
  if (!unit) return ''
  const all = sizes.map((si) => formatNumber(si / unit.factor, decimals(unit), language))
  return `${all.join(' / ')} ${unit.name}`
}

/** The words for each value that ammunition may differ in. */
const differenceTexts = {
  charge: 'ammunition.charge',
  overallLength: 'ammunition.overallLength',
  baseToOgive: 'ammunition.baseToOgive',
  bulletWeight: 'ammunition.bulletWeight',
  bulletDiameter: 'ammunition.bulletDiameter',
  headSize: 'ammunition.headSize',
  caseLength: 'ammunition.caseLength',
  powder: 'ammunition.powder',
  bullet: 'ammunition.bullet',
  bulletForm: 'ammunition.bulletForm',
  primer: 'ammunition.primer',
  case: 'ammunition.case',
  crimp: 'ammunition.crimp',
  neckTension: 'ammunition.neckTension',
  lot: 'ammunition.lot',
  powderLot: 'batch.powder',
  bulletLot: 'batch.bullet',
  primerLot: 'batch.primer',
  caseFirings: 'batch.cases',
  annealed: 'batch.annealed',
  position: 'setup.position',
  rest: 'setup.position',
} as const satisfies Record<LoadDifference['key'], TextKey>

/** More of them than this are no longer one load and what was tried with it. */
const mostDifferences = 3

/** Gives in what alone the ammunition of compared items differs, of what was entered: "Of what you entered, only the powder charge differs: 42.0 / 42.3 gr"; on paper without the values, which stay with the user. */
export function useLoadDifferenceText(onPaper = false): (items: readonly CompareItem[]) => string {
  const t = useText()
  const { file } = useBook()
  const { language } = useSettings().display
  const units = useAmmunitionUnits()
  const placeWord = usePlaceWord()
  const valuesOf = (found: LoadDifference) => {
    if ('texts' in found) return found.texts.map((text) => placeWord(text)).join(' / ')
    if (found.key === 'caseFirings') return found.sizes.map((n) => t('batch.firings', { n })).join(' / ')
    return unbroken(amountsText(found.sizes, units[found.key], language))
  }
  return (items) => {
    const all = loadDifferences(items, file)
    const [found] = all
    if (!found || all.length > mostDifferences) return ''
    if (all.length > 1) {
      const what = all.map((d) =>
        onPaper ? t(differenceTexts[d.key]) : `${t(differenceTexts[d.key])} (${valuesOf(d)})`,
      )
      return t('compare.onlyThese', { what: [...new Set(what)].join(', ') })
    }
    const isCharge = found.key === 'charge'
    const text = isCharge ? t('compare.onlyCharge') : t('compare.onlyOther', { what: t(differenceTexts[found.key]) })
    if (onPaper) return text
    return isCharge ? `${text}${colon(t)}${valuesOf(found)}` : `${text} (${valuesOf(found)})`
  }
}

/** What an item holds: "5 shots · 25.70 mm" of a group, "3 groups · 15 shots" of a session. */
function contentText(item: CompareItem, faces: Faces | undefined, t: Translate, d: Display): string {
  const { group, groups } = item
  if (!group) {
    const n = groups.reduce((sum, g) => sum + shotsFired(g), 0)
    return [itemText(item, t).where, t('count.groups', { n: groups.length }), t('count.shots', { n })]
      .filter(Boolean)
      .join(' · ')
  }
  const stats = groupStatsOf(group, faces)
  const { extremeSpread, measured, velocity, estimated } = stats
  const n = countedShots(stats)
  if (n === 0 && velocity) return t('count.velocities', { n: velocity.count })
  return [
    t('count.shots', { n }),
    extremeSpread && aboutText(shown('length', forSizes(d, measured), extremeSpread.length), estimated),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Whether there is something to compare of `item`: a shot or a velocity. */
export const isComparable = ({ groups }: Pick<CompareItem, 'groups'>): boolean =>
  groups.some((g) => shotsFired(g) > 0 || (g.velocities ?? []).length > 0)

interface PickerProps {
  kind: CompareKind
  onKind: (kind: CompareKind) => void
  items: readonly CompareItem[]
  /** The ids of the picks, baseline first. */
  picked: readonly string[]
  onToggle: (id: string) => void
  onClear: () => void
  /** Closes the sheet. */
  onClose: () => void
  faces: readonly TargetFace[] | undefined
  cartridges: readonly Cartridge[] | undefined
}

interface RowProps {
  item: CompareItem
  faces: readonly TargetFace[] | undefined
  /** Its letter when it is picked. */
  letter: string | undefined
  disabled: boolean
  onToggle: (id: string) => void
}

/** One item to tick; kept as it is while another one is ticked, as there can be hundreds. */
const Row = memo(function Row({ item, faces, letter, disabled, onToggle }: RowProps): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { name } = itemText(item, t)
  const { same: setup } = useItemSetup()(item)
  const faceId = item.group?.faceId
  const face = faceId === undefined || !faces ? undefined : findById(faces, faceId)
  return (
    <Checkbox
      className="compare-row"
      checked={letter !== undefined}
      disabled={disabled}
      onChange={() => onToggle(item.id)}
      label={
        <Group gap="sm" wrap="nowrap">
          <TargetThumb face={face} shots={item.group?.shots.filter((s) => !s.excluded) ?? spread(item.groups, faces)} />
          <div style={{ minWidth: 0 }}>
            <Text component="span" display="block" fw={700} lh={1.3}>
              {letter ? `${letter}${colon(t)}${name}` : name}
            </Text>{' '}
            <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
              {contentText(item, faces, t, display)}
            </Text>{' '}
            <Text component="span" display="block" size="sm" c="dimmed" lh={1.3} className="compare-setup">
              {setup}
            </Text>
          </div>
        </Group>
      }
    />
  )
})

/** What is missing for a comparison, in one sentence. */
export function missing(items: readonly CompareItem[], picked: number): Message {
  const [only] = items
  // a lone session with groups to compare; with one group, that one lacks another
  if (items.length < 2) return message((only?.groups.length ?? 0) > 1 ? 'compare.oneSession' : 'compare.oneGroup')
  return message(picked === 1 ? 'compare.oneMore' : 'compare.pick')
}

/** The rows of what was `found`, more of them once the user scrolls to the end. */
function Found({
  found,
  picked,
  faces,
  onToggle,
  onClearSearch,
}: Pick<PickerProps, 'picked' | 'faces' | 'onToggle'> & {
  found: readonly CompareItem[]
  onClearSearch: () => void
}): ReactElement {
  const t = useText()
  const [shownRows, end] = useMoreRows(found.length)
  const sections = useMemo(
    () => sectionsOf(found.slice(0, shownRows), (item) => itemText(item, t)),
    [found, shownRows, t],
  )
  return (
    <div className="compare-list">
      {found.length === 0 && (
        <>
          <Text role="status">{t('picker.nothingFound')}</Text>
          <Button
            className="words-wrap"
            variant="default"
            mt="xs"
            onClick={(e) => {
              dropSecond(tapOf(e))
              onClearSearch()
            }}
          >
            {t('picker.clearSearch')}
          </Button>
        </>
      )}
      {sections.map((s) => (
        <div key={s.key} role="group" aria-label={s.title} className="compare-section">
          <Text size="sm" fw={700} c="dimmed" mb={4} aria-hidden="true">
            {s.title}
          </Text>
          <Paper withBorder radius="md">
            {s.items.map((item) => {
              const at = picked.indexOf(item.id)
              return (
                <Row
                  key={item.id}
                  item={item}
                  faces={faces}
                  letter={letters[at]}
                  disabled={at < 0 && picked.length >= letters.length}
                  onToggle={onToggle}
                />
              )
            })}
          </Paper>
        </div>
      ))}
      {end}
    </div>
  )
}

/** The groups or the sessions to tick, with a search and a bar that counts the picks. */
function PickList(props: PickerProps): ReactElement {
  const { kind, items, picked, faces, cartridges, onClose } = props
  const t = useText()
  const setupOf = useItemSetup()
  const [query, setQuery] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const typed = useDeferredValue(query)
  const find = useMemo(() => finder(items, (item) => itemText(item, t), cartridges), [items, cartridges, t])
  const found = useMemo(() => find(typed), [find, typed])
  // a tick may be on a row that is not listed yet; the page behind the sheet names it, the sheet covers that
  const chosen = chosenOf(items, picked)
  const names = chosen.map((item, i) => {
    const { differs, same } = setupOf(item, chosen)
    const setup = chosen.length > 1 ? differs : same
    return `${letters[i]}: ${joined(itemText(item, t).name, setup, item.group && itemDay(item, t))}`
  })
  return (
    <div className="compare-picker">
      <div className="compare-find">
        <SegmentedControl
          aria-label={t('nav.compare')}
          value={kind}
          onChange={(v) => props.onKind(v === 'sessions' ? v : 'groups')}
          data={[
            { value: 'groups', label: t('session.groups') },
            { value: 'sessions', label: t('nav.sessions') },
          ]}
        />
        <TextInput
          ref={field}
          type="search"
          aria-label={t('compare.search')}
          placeholder={t('compare.search')}
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.currentTarget.value)}
        />
      </div>
      <Text size="sm" c="dimmed" className="compare-more">
        {t.message(missing(items, picked.length))}
      </Text>
      {/* a new search starts at the top of its list */}
      <Found
        key={`${kind} ${typed}`}
        {...{ found, picked, faces }}
        onToggle={props.onToggle}
        onClearSearch={() => {
          setQuery('')
          field.current?.focus()
        }}
      />
      <Box className="compare-bar">
        {names.map((name) => (
          <Text key={name} size="sm" lh={1.3} truncate className="compare-more">
            {name}
          </Text>
        ))}
        <Group justify="space-between" gap="xs">
          <Text fw={700} role="status">
            {t('compare.picked', { n: picked.length })}
          </Text>
          <Group gap="xs" wrap="nowrap" ml="auto">
            <Button variant="subtle" px="xs" disabled={picked.length === 0} onClick={props.onClear}>
              {t('clear')}
            </Button>
            <Button disabled={picked.length < 2} onClick={onClose}>
              {t('compare.this')}
            </Button>
          </Group>
        </Group>
      </Box>
    </div>
  )
}

/** The sheet to pick 2 to 4 groups or sessions in; each tick counts at once, so closing it in any way keeps them. */
export function PickSheet({
  opened,
  onExitTransitionEnd,
  ...props
}: PickerProps & { opened: boolean; onExitTransitionEnd: () => void }): ReactElement {
  const t = useText()
  return (
    <Sheet title={t('compare.add')} {...{ opened, onExitTransitionEnd }} onClose={props.onClose} size="85dvh">
      <PickList {...props} />
    </Sheet>
  )
}
