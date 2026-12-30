import {
  ActionIcon,
  Box,
  Button,
  Chip,
  Group,
  Stack,
  Text,
  TextInput,
  UnstyledButton,
  VisuallyHidden,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { type Searchable, search } from '@rangefoundry/range-catalog'
import type { Translate } from '@rangefoundry/shotbook-texts'
import {
  type ComponentProps,
  Fragment,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from 'react'
import { unbroken, unbrokenName } from './format.ts'
import { useMoreRows } from './more-rows.tsx'
import { Sheet } from './Sheet.tsx'
import { dropSecond, tapOf } from './second-tap.ts'
import { useText } from './text.ts'
import { ValueButton, type ValueButtonProps } from './ValueButton.tsx'

/** A catalogue record to pick. */
export interface Choice extends Searchable {
  id: string
  /** What tells it from others of the same name, such as its federation and distance. */
  detail?: string | undefined
  /** What the row above the list narrows it by, such as the short name of its federation. Records with one come in their order for the user: it also decides among equal matches of a search in one section. */
  group?: string
  /** How near its group is to the user, 0 the nearest: among equal matches of a search the nearer ones come first, and whole words decide only among those as near. */
  near?: number
  /** To pick it opens a form or a question, which gives the focus back to the button of the list. */
  opensForm?: true
}

/** Choices listed before all others, by id; an unknown id is left out. */
export interface ChoiceSection {
  title: string
  ids: readonly string[]
  /** A line below the title. */
  note?: string | undefined
}

export interface CatalogPickerProps extends Pick<ValueButtonProps, 'mark' | 'id' | 'empty'> {
  label: string
  /** The records to pick from; undefined while they load. */
  records: readonly Choice[] | undefined
  /** The records did not load. */
  failed?: boolean
  value: string | undefined
  onChange: (id: string | undefined) => void
  /** There is something to clear also without one `value`: several stand for it. */
  clears?: boolean | undefined
  /** The id of a record to offer on the button while there is no value; the list does not prefer it. */
  suggestion?: string | undefined
  /** The user confirms the suggestion; `onChange` when absent. */
  onConfirm?: ((id: string) => void) | undefined
  /** The starred records, listed first. */
  favourites?: readonly string[]
  /** Without it no record has a star. */
  onToggleFavourite?: (id: string) => void
  /** Records without a star that stand under `title` above everything else, which has the title `rest`; a search finds them as the others. */
  above?: { title: string; ids: readonly string[]; rest: string } | undefined
  /** A section above the favourites. */
  top?: ChoiceSection | undefined
  /** Sections after the favourites, such as recent choices; a record is listed once, in the first section that has it, but for the section of the group chosen. Among equal matches of a search their records are as near as the nearest, and their order decides after whole words. */
  first?: readonly ChoiceSection[]
  /** A row of the `names` of groups to tap: the records of the one chosen stand above the sections in place of the list of all, and come first among equal matches of a search. The empty `value` is all. */
  groups?: { label: string; names: readonly string[]; value: string; onChange: (group: string) => void }
  /** What stands above the list. */
  note?: ReactNode
  /** The list opens: its records may load only now. */
  onOpen?: () => void
  /** A button for a record the list lacks, above it, or where it `isLast` below it, in view however long the list is; the list closes first. `run` gets what was searched for, which `takesName` offers as the name where nothing was found. */
  add?: { text: string; run: (query: string) => void; isLast?: boolean; takesName?: true } | undefined
  /** The text of a button that opens the list, in place of the chosen record. */
  action?: string | undefined
  /** The list alone, without a button that opens it: a pick leaves it open, for the next thing to pick for, which has another `label`; `foot` goes on without one. */
  list?: { opened: boolean; onClose: () => void; foot: { text: string; onClick: () => void } } | undefined
}

/** The height of the head of a sheet, which grows with large text, and under which the search field stays in view. */
const sheetHead = 'calc(max(44px, var(--mantine-font-size-md) * var(--mantine-line-height)) + 8px)'
/** Keeps a row that gets the focus clear of both. */
const clearOfSearch = { scrollMarginTop: `calc(${sheetHead} + 60px)` }

const star = (filled: boolean) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9L3.5 9.7l5.9-.8z" />
  </svg>
)

/** The sections with their records, none twice, and the rest under `all`. */
function sectionsOf(records: readonly Choice[], sections: readonly ChoiceSection[], all: string) {
  const left = new Map(records.map((r) => [r.id, r]))
  const first = sections.map(({ title, ids, note }) => ({
    title,
    note,
    choices: ids.flatMap((id) => {
      const record = left.get(id)
      left.delete(id)
      return record ? [record] : []
    }),
  }))
  return [...first, { title: all, note: undefined, choices: [...left.values()] }]
}

/** What a search finds; equal matches of `group` first, then by nearness, those of a section before the last among the nearest, then whole words, then in the order of the sections, in a section in that of the `records` where they have groups; `undefined` without a query. */
function foundIn(
  sections: ReturnType<typeof sectionsOf>,
  records: readonly Choice[],
  query: string,
  group: string,
): Choice[] | undefined {
  if (query.trim() === '') return undefined
  const place = new Map(records.map((r, i) => [r.id, r.group === undefined ? 0 : i]))
  const placeOf = ({ id }: Choice) => place.get(id) ?? 0
  const choices = sections.flatMap((s) => s.choices.toSorted((a, b) => placeOf(a) - placeOf(b)))
  const listed = new Set(sections.slice(0, -1).flatMap((s) => s.choices))
  const nearOf = (c: Choice) => (listed.has(c) ? 0 : (c.near ?? 0))
  return search(choices, query, (c) => (c.group === group ? -1 : nearOf(c)))
}

function ChoiceRow(props: {
  choice: Choice
  current: boolean
  favourite: boolean
  /** The sections it belongs to besides the one it is listed in. */
  reasons: readonly string[]
  onPick: () => void
  onToggleFavourite: (() => void) | undefined
}): ReactElement {
  const { choice, current, favourite, reasons } = props
  const t = useText()
  return (
    <Group component="li" wrap="nowrap" gap={4}>
      <UnstyledButton
        onClick={props.onPick}
        aria-current={current || undefined}
        flex={1}
        miw={0}
        mih={48}
        px="xs"
        py={4}
        bdrs="sm"
        bg={current ? 'var(--mantine-color-default-hover)' : 'transparent'}
        // a list of numbers such as 1.40/1.41/1.42 has no place to break
        style={{ ...clearOfSearch, overflowWrap: 'anywhere' }}
      >
        <Text component="span" display="block" fw={current ? 700 : 500} lh={1.3}>
          {unbrokenName(choice.name)}
        </Text>{' '}
        {[choice.detail, ...reasons].filter(Boolean).map((line, i) => (
          <Fragment key={line}>
            {i > 0 && ' '}
            <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
              {unbroken(line ?? '')}
            </Text>
          </Fragment>
        ))}
      </UnstyledButton>
      {props.onToggleFavourite && (
        <ActionIcon
          variant="subtle"
          color={favourite ? 'blue' : 'gray'}
          aria-pressed={favourite}
          style={clearOfSearch}
          aria-label={t('picker.favourite', { name: [choice.name, choice.detail].filter(Boolean).join(', ') })}
          onClick={props.onToggleFavourite}
        >
          {star(favourite)}
        </ActionIcon>
      )}
    </Group>
  )
}

/** The choices of a section, more of them once the user scrolls to the end. */
function Rows({
  choices,
  renderRow,
}: {
  choices: readonly Choice[]
  renderRow: (c: Choice) => ReactNode
}): ReactElement {
  const [shown, end] = useMoreRows(choices.length)
  return (
    <>
      <Stack component="ul" gap={2} p={0} m={0} style={{ listStyle: 'none' }}>
        {choices.slice(0, shown).map(renderRow)}
      </Stack>
      {end}
    </>
  )
}

/** Opens the form for a record the list lacks, once the list is closed. */
function AddButton(props: {
  add: CatalogPickerProps['add']
  /** It stands below the list. */
  isLast?: boolean
  query: string
  /** Closes the list. */
  onDone: () => void
}): ReactElement | null {
  const { add, isLast = false, query, onDone } = props
  if (!add || (add.isLast ?? false) !== isLast) return null
  const button = (
    <Button
      className="words-wrap"
      variant="default"
      onClick={() => {
        onDone()
        add.run(query.trim())
      }}
    >
      {add.text}
    </Button>
  )
  return isLast ? (
    <Group className="sheet-foot" grow>
      {button}
    </Group>
  ) : (
    button
  )
}

function SectionHead(props: { title: string; note?: string | undefined; action?: ReactNode }): ReactElement {
  const { title, note, action } = props
  return (
    <>
      <Group justify="space-between" gap={0}>
        {/* a long title takes a second line beside the action; with large text the action goes below */}
        <Text size="sm" fw={700} c="dimmed" px="xs" flex="1 1 7rem">
          {unbrokenName(title)}
        </Text>
        {action}
      </Group>
      {note && (
        <Text size="sm" c="dimmed" px="xs">
          {note}
        </Text>
      )}
    </>
  )
}

/** The room for the ring of the focus around a chip, in px. */
const ringRoom = 4

/** The groups in one row, all first, then the one chosen when the list opened, then the others in their order. */
function GroupRow({ label, names, value, onChange }: NonNullable<CatalogPickerProps['groups']>): ReactElement {
  const t = useText()
  const name = useId()
  // a tapped one does not move under the finger
  const [first] = useState(value)
  const groups = new Set(['', first, ...names])
  const row = useRef<HTMLDivElement>(null)
  // the browser may leave the end of the one chosen by an arrow key cut off
  useEffect(() => {
    const chip = [...(row.current?.querySelectorAll('input') ?? [])].find((i) => i.value === value)?.parentElement
    if (!row.current || !chip) return
    const start = chip.offsetLeft - ringRoom
    const end = chip.offsetLeft + chip.offsetWidth + ringRoom
    row.current.scrollLeft = Math.min(Math.max(row.current.scrollLeft, end - row.current.clientWidth), start)
  }, [value])
  return (
    <Box ref={row} role="radiogroup" aria-label={label} className="picker-groups">
      <Chip.Group value={value} onChange={onChange}>
        {[...groups].map((g) => (
          <Chip key={g} size="md" name={name} value={g}>
            {g || t('picker.all')}
          </Chip>
        ))}
      </Chip.Group>
    </Box>
  )
}

/** `groups` without the names that no record has. One kept from before that is not in the row any more counts as none. */
function groupsIn(records: readonly Choice[], groups: NonNullable<CatalogPickerProps['groups']>) {
  const names = groups.names.filter((n) => records.some((r) => r.group === n))
  return { ...groups, names, value: names.includes(groups.value) ? groups.value : '' }
}

type ListedProps = CatalogPickerProps & { records: readonly Choice[] }

/** The sections to show, or the one of what `query` finds, and the row of groups above them. */
function listedIn(props: ListedProps, starred: readonly string[], query: string, t: Translate) {
  const { records, above, top, first = [] } = props
  const isAbove = (r: Choice) => above?.ids.includes(r.id) ?? false
  const groups = props.groups && groupsIn(records, props.groups)
  const group = groups?.value ?? ''
  const favourite = { title: t('picker.favourites'), ids: starred }
  const all = sectionsOf(records, [...(top ? [top] : []), favourite, ...first], t('picker.all'))
  const found = foundIn(all, records, query, group)
  const answer = t(found?.length === 0 ? 'picker.nothingFound' : 'picker.found')
  const chosen = { title: group, note: undefined, choices: records.filter((r) => r.group === group) }
  const listed = (group ? [chosen, ...all.slice(0, -1)] : all)
    .map((s) => ({ ...s, choices: s.choices.filter((c) => !isAbove(c)) }))
    .filter((s) => s.choices.length > 0)
  const sections = found ? [{ title: answer, note: undefined, choices: found }] : listed
  return { groups, found, answer, sections, above: found ? [] : records.filter(isAbove) }
}

/** Goes on without a pick. */
const Foot = ({ text, onClick }: NonNullable<CatalogPickerProps['list']>['foot']): ReactElement => (
  <Group className="sheet-foot" grow>
    <Button
      className="words-wrap"
      variant="default"
      onClick={(e) => {
        dropSecond(tapOf(e))
        onClick()
      }}
    >
      {text}
    </Button>
  </Group>
)

interface ChoicesProps extends ListedProps {
  onDone: () => void
  /** Closes the list for a form. */
  onForm: () => void
}

/** The search field, which stays in view under the head of the sheet. */
function SearchField(props: {
  ref: Ref<HTMLInputElement>
  label: string
  query: string
  onChange: (query: string) => void
  onEnter: () => void
}): ReactElement {
  const t = useText()
  // on a phone the keyboard would cover the recent choices
  const touch = useMediaQuery('(pointer: coarse)', false, { getInitialValueInEffect: false })
  return (
    <Box pos="sticky" top={sheetHead} pb="xs" bg="var(--mantine-color-body)" style={{ zIndex: 1 }}>
      <TextInput
        ref={props.ref}
        type="search"
        aria-label={t('picker.searchIn', { what: props.label })}
        placeholder={t('picker.search')}
        autoComplete="off"
        value={props.query}
        data-autofocus={!touch || undefined}
        onChange={(e) => props.onChange(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          // the same press would go on to the button that has the focus then, and open the list again
          e.preventDefault()
          props.onEnter()
        }}
      />
    </Box>
  )
}

/** The way on where nothing was found: a new record of that name where the form takes one, then a new search. */
function NothingFound(props: {
  add: CatalogPickerProps['add']
  query: string
  onForm: () => void
  onClear: () => void
}) {
  const { add, query, onForm, onClear } = props
  const t = useText()
  return (
    <>
      {add?.takesName && (
        <Button
          className="words-wrap"
          onClick={() => {
            onForm()
            add.run(query.trim())
          }}
        >
          {t('picker.create', { name: query.trim() })}
        </Button>
      )}
      <Button
        className="words-wrap"
        variant={add?.takesName ? 'default' : 'filled'}
        onClick={(e) => {
          dropSecond(tapOf(e))
          onClear()
        }}
      >
        {t('picker.clearSearch')}
      </Button>
      {!add?.takesName && <AddButton {...{ add, query }} onDone={onForm} isLast />}
    </>
  )
}

/** What stands above everything else, and the title of the rest; nothing while a search finds them. */
function Above(props: { of: CatalogPickerProps['above'] } & ComponentProps<typeof Rows>): ReactElement | null {
  const { of, ...rows } = props
  if (!of || rows.choices.length === 0) return null
  return (
    <>
      <Box component="section" aria-label={of.title}>
        <SectionHead title={of.title} />
        <Rows {...rows} />
      </Box>
      <SectionHead title={of.rest} />
    </>
  )
}

/** The search field and the list in the sheet. */
function Choices(props: ChoicesProps): ReactElement {
  const { label, value, favourites = [], onToggleFavourite, top, first = [], note, add } = props
  const t = useText()
  const [query, setQuery] = useState('')
  const field = useRef<HTMLInputElement>(null)
  // the order at opening: a tapped star moves no row under the finger
  const [starred] = useState(favourites)
  const { groups, found, answer, sections, above } = listedIn(props, starred, query, t)
  // its row names the other section it belongs to
  const reasonsOf = (id: string, listedUnder: string) =>
    [top, first.find((s) => s.ids.includes(id))]
      .filter((s) => s?.ids.includes(id))
      .flatMap((s) => (s && s.title !== listedUnder ? [s.title] : []))
  const pick = (choice?: Choice) => {
    props.onChange(choice?.id)
    if (choice?.opensForm) props.onForm()
    else props.onDone()
  }
  const rowOf = (listedUnder: string) => (c: Choice) => (
    <ChoiceRow
      key={c.id}
      choice={c}
      current={c.id === value}
      favourite={favourites.includes(c.id)}
      reasons={reasonsOf(c.id, listedUnder)}
      onPick={() => pick(c)}
      onToggleFavourite={
        onToggleFavourite && !props.above?.ids.includes(c.id) ? () => onToggleFavourite(c.id) : undefined
      }
    />
  )
  // in the row of the first title, to leave the room to the list
  const remove = (value !== undefined || props.clears) && (
    <Button className="words-wrap" variant="subtle" size="sm" px="xs" onClick={() => pick()}>
      {t('picker.remove')}
    </Button>
  )
  const ofAdd = { add, query, onDone: props.onForm }
  return (
    <Stack gap="xs" pb="md">
      <SearchField
        ref={field}
        label={label}
        query={query}
        onChange={setQuery}
        onEnter={() => found?.[0] && pick(found[0])}
      />
      {/* there before its text, else a screen reader does not say it */}
      <VisuallyHidden role="status">
        {/* a new one for each search: the same text again would not be said */}
        {found && <span key={query}>{found.length > 0 ? `${answer}: ${found.length}` : answer}</span>}
      </VisuallyHidden>
      <Above of={props.above} choices={above} renderRow={rowOf('')} />
      {groups && <GroupRow {...groups} />}
      {note && <Text size="sm">{note}</Text>}
      <AddButton {...ofAdd} />
      {sections.length === 0 && remove}
      {sections.map(({ title, note: below, choices }, i) => (
        <Box key={title} component="section" aria-label={title}>
          <SectionHead title={title} note={below} action={i === 0 && remove} />
          {/* a new search starts at the top of its list */}
          <Rows key={query} choices={choices} renderRow={rowOf(title)} />
        </Box>
      ))}
      {found?.length === 0 ? (
        <NothingFound
          {...{ add, query }}
          onForm={props.onForm}
          onClear={() => {
            setQuery('')
            field.current?.focus()
          }}
        />
      ) : (
        <AddButton {...ofAdd} isLast />
      )}
      {props.list && <Foot {...props.list.foot} />}
    </Stack>
  )
}

/** Shows the chosen catalogue record (cartridge, target face, discipline); a tap opens a sheet to pick another: favourites and recent ones first, or by a search for its name, alias, abbreviation or number, best match first. */
export function CatalogPicker(props: CatalogPickerProps): ReactElement {
  const { label, records, value, suggestion, action, list, onConfirm = props.onChange } = props
  const t = useText()
  const [isOpen, setOpen] = useState(false)
  const open = list?.opened ?? isOpen
  const opener = useRef<HTMLButtonElement>(null)
  // no button tells of a list that is opened from outside
  const onOpened = useEffectEvent(() => props.onOpen?.())
  useEffect(() => {
    if (list?.opened) onOpened()
  }, [list?.opened])
  const show = (e: MouseEvent<HTMLButtonElement>) => {
    opener.current = e.currentTarget
    props.onOpen?.()
    setOpen(true)
  }
  const close = () => (list ? list.onClose() : setOpen(false))
  const nameOf = (id: string | undefined) =>
    id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)
  const button = action ? (
    <Button
      variant="default"
      h="auto"
      mih="var(--button-height)"
      py={8}
      styles={{ label: { whiteSpace: 'normal' } }}
      disabled={!records}
      onClick={show}
    >
      {action}
    </Button>
  ) : (
    <ValueButton
      label={label}
      value={records ? nameOf(value) : t(props.failed ? 'loading.failed' : 'loading.shown')}
      suggestion={nameOf(suggestion)}
      mark={props.mark}
      id={props.id}
      empty={props.empty}
      // a long name of a target face is told from the next one by its end
      twoLines
      onConfirm={() => suggestion !== undefined && onConfirm(suggestion)}
      disabled={!records}
      onClick={show}
    />
  )
  return (
    <>
      {!list && button}
      <Sheet title={label} opened={open} onClose={close} size="85dvh">
        {records && (
          <Choices
            // a new search for the next one
            key={list && label}
            {...props}
            records={records}
            onDone={list ? () => undefined : close}
            onForm={() => {
              // the form gives the focus back to what has it now, and the list is gone by then
              opener.current?.focus({ preventScroll: true })
              close()
            }}
          />
        )}
      </Sheet>
    </>
  )
}
