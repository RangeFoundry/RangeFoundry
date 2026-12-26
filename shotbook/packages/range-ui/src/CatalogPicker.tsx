import { ActionIcon, Box, Button, Group, Stack, Text, TextInput, UnstyledButton, VisuallyHidden } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { type Searchable, search } from '@rangefoundry/range-catalog'
import { Fragment, type ReactElement, type ReactNode, useState } from 'react'
import { Sheet } from './Sheet.tsx'
import { useText } from './text.ts'
import { ValueButton, type ValueButtonProps } from './ValueButton.tsx'

/** A catalogue record to pick. */
export interface Choice extends Searchable {
  id: string
  /** What tells it from others of the same name, such as its federation and distance. */
  detail?: string | undefined
}

/** Choices listed before all others, by id; an unknown id is left out. */
export interface ChoiceSection {
  title: string
  ids: readonly string[]
  /** A line below the title. */
  note?: string | undefined
}

export interface CatalogPickerProps extends Pick<ValueButtonProps, 'mark' | 'id'> {
  label: string
  /** The records to pick from; undefined while they load. */
  records: readonly Choice[] | undefined
  /** The records did not load. */
  failed?: boolean
  value: string | undefined
  onChange: (id: string | undefined) => void
  /** The id of a record to offer on the button while there is no value; the list does not prefer it. */
  suggestion?: string | undefined
  /** The user confirms the suggestion; `onChange` when absent. */
  onConfirm?: ((id: string) => void) | undefined
  /** The starred records, listed first. */
  favourites: readonly string[]
  onToggleFavourite: (id: string) => void
  /** A section above the favourites. */
  top?: ChoiceSection | undefined
  /** Sections after the favourites, such as recent choices; a record is listed once, in the first section that has it. Among equal matches of a search their order decides. */
  first?: readonly ChoiceSection[]
  /** What stands above the list. */
  note?: ReactNode
  /** A button above the list for a record it lacks; the list closes first. */
  add?: { text: string; run: () => void } | undefined
  /** The text of a button that opens the list, in place of the chosen record. */
  action?: string | undefined
}

/** Choices a section lists at first, and adds when the user scrolls to its end. */
const listed = 50

/** The height of the head of a sheet, under which the search field stays in view, in px. */
const sheetHead = 52
/** Keeps a row that gets the focus clear of both. */
const clearOfSearch = { scrollMarginTop: sheetHead + 60 }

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
  return [...first, { title: all, note: undefined, choices: [...left.values()] }].filter((s) => s.choices.length > 0)
}

/** What a search finds, equal matches in the order of the sections; `undefined` without a query. */
function foundIn(sections: ReturnType<typeof sectionsOf>, query: string): Choice[] | undefined {
  if (query.trim() === '') return undefined
  const choices = sections.flatMap((s) => s.choices)
  return search(choices, query)
}

function ChoiceRow(props: {
  choice: Choice
  current: boolean
  favourite: boolean
  /** The sections it belongs to besides the one it is listed in. */
  reasons: readonly string[]
  onPick: () => void
  onToggleFavourite: () => void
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
          {choice.name}
        </Text>{' '}
        {[choice.detail, ...reasons].filter(Boolean).map((line, i) => (
          <Fragment key={line}>
            {i > 0 && ' '}
            <Text component="span" display="block" size="sm" c="dimmed" lh={1.3}>
              {line}
            </Text>
          </Fragment>
        ))}
      </UnstyledButton>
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
  const t = useText()
  const [shownRows, setShownRows] = useState(listed)
  // set anew at each render, so it also adds more when the end is still in view
  const addAtEnd = (end: HTMLElement | null) => {
    const observer = new IntersectionObserver((seen) => {
      if (seen.some((e) => e.isIntersecting)) setShownRows((n) => n + listed)
    })
    if (end) observer.observe(end)
    return () => observer.disconnect()
  }
  return (
    <>
      <Stack component="ul" gap={2} p={0} m={0} style={{ listStyle: 'none' }}>
        {choices.slice(0, shownRows).map(renderRow)}
      </Stack>
      {choices.length > shownRows && (
        <Text ref={addAtEnd} size="sm" c="dimmed" p="xs">
          {t('picker.more', { n: choices.length - shownRows })}
        </Text>
      )}
    </>
  )
}

/** Opens the form for a record the list lacks, once the list is closed. */
function AddButton({ add, onDone }: { add: NonNullable<CatalogPickerProps['add']>; onDone: () => void }): ReactElement {
  return (
    <Button
      className="words-wrap"
      variant="default"
      onClick={() => {
        onDone()
        add.run()
      }}
    >
      {add.text}
    </Button>
  )
}

function SectionHead({ title, note }: { title: string; note: string | undefined }): ReactElement {
  return (
    <>
      <Text size="sm" fw={700} c="dimmed" px="xs">
        {title}
      </Text>
      {note && (
        <Text size="sm" c="dimmed" px="xs">
          {note}
        </Text>
      )}
    </>
  )
}

/** The search field and the list in the sheet. */
function Choices(props: CatalogPickerProps & { records: readonly Choice[]; onDone: () => void }): ReactElement {
  const { label, records, value, favourites, top, first = [], note, add } = props
  const t = useText()
  const [query, setQuery] = useState('')
  // the order at opening: a tapped star moves no row under the finger
  const [starred] = useState(favourites)
  // on a phone the keyboard would cover the recent choices
  const touch = useMediaQuery('(pointer: coarse)', false, { getInitialValueInEffect: false })
  const favourite = { title: t('picker.favourites'), ids: starred }
  const all = sectionsOf(records, [...(top ? [top] : []), favourite, ...first], t('picker.all'))
  const found = foundIn(all, query)
  const answer = t(found?.length === 0 ? 'picker.nothingFound' : 'picker.found')
  const sections = found ? [{ title: answer, note: undefined, choices: found }] : all
  // a record is listed once: its row names the other section it belongs to
  const reasonsOf = (id: string, listedUnder: string) =>
    [top, first.find((s) => s.ids.includes(id))]
      .filter((s) => s?.ids.includes(id))
      .flatMap((s) => (s && s.title !== listedUnder ? [s.title] : []))
  const pick = (id: string | undefined) => {
    props.onChange(id)
    props.onDone()
  }
  return (
    <Stack gap="xs" pb="md">
      <Group
        gap="xs"
        wrap="nowrap"
        pos="sticky"
        top={sheetHead}
        pb="xs"
        bg="var(--mantine-color-body)"
        style={{ zIndex: 1 }}
      >
        <TextInput
          type="search"
          flex={1}
          aria-label={t('picker.searchIn', { what: label })}
          placeholder={t('picker.search')}
          autoComplete="off"
          value={query}
          data-autofocus={!touch || undefined}
          onChange={(e) => setQuery(e.currentTarget.value)}
          onKeyDown={(e) => e.key === 'Enter' && found?.[0] && pick(found[0].id)}
        />
        {value !== undefined && (
          <Button variant="default" onClick={() => pick(undefined)}>
            {t('clear')}
          </Button>
        )}
      </Group>
      {/* there before its text, else a screen reader does not say it */}
      <VisuallyHidden role="status">
        {found && (found.length > 0 ? `${answer}: ${found.length}` : answer)}
      </VisuallyHidden>
      {note && <Text size="sm">{note}</Text>}
      {add && <AddButton add={add} onDone={props.onDone} />}
      {sections.map(({ title, note: below, choices }) => (
        <Box key={title} component="section" aria-label={title}>
          <SectionHead title={title} note={below} />
          {/* a new search starts at the top of its list */}
          <Rows
            key={query}
            choices={choices}
            renderRow={(c) => (
              <ChoiceRow
                key={c.id}
                choice={c}
                current={c.id === value}
                favourite={favourites.includes(c.id)}
                reasons={reasonsOf(c.id, title)}
                onPick={() => pick(c.id)}
                onToggleFavourite={() => props.onToggleFavourite(c.id)}
              />
            )}
          />
        </Box>
      ))}
    </Stack>
  )
}

/** Shows the chosen catalogue record (cartridge, target face, discipline); a tap opens a sheet to pick another: favourites and recent ones first, or by a search for its name, alias, abbreviation or number, best match first. */
export function CatalogPicker(props: CatalogPickerProps): ReactElement {
  const { label, records, value, suggestion, action, onConfirm = props.onChange } = props
  const t = useText()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const nameOf = (id: string | undefined) =>
    id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)
  return (
    <>
      {action ? (
        <Button
          variant="default"
          h="auto"
          mih="var(--button-height)"
          py={8}
          styles={{ label: { whiteSpace: 'normal' } }}
          disabled={!records}
          onClick={() => setOpen(true)}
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
          // a long name of a target face is told from the next one by its end
          twoLines
          onConfirm={() => suggestion !== undefined && onConfirm(suggestion)}
          disabled={!records}
          onClick={() => setOpen(true)}
        />
      )}
      <Sheet title={label} opened={open} onClose={close} size="85dvh">
        {records && <Choices {...props} records={records} onDone={close} />}
      </Sheet>
    </>
  )
}
