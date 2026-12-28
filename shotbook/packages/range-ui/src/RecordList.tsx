import { Box, Button, Checkbox, Group, NativeSelect, Pagination, Stack, Text, TextInput } from '@mantine/core'
import {
  type Facet,
  type FacetOption,
  type FacetSelection,
  facetOptions,
  facetRows,
  type Searchable,
  search,
} from '@rangefoundry/range-catalog'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { RecordRows } from './RecordParts.tsx'
import { Sheet } from './Sheet.tsx'
import { dropSecond, tapOf } from './second-tap.ts'
import { useText } from './text.ts'

export type Listed = Searchable & { id: string }

/** One kind of record with what its list filters, sorts and says of each. */
export interface ListKind<T extends Listed> {
  /** What is listed, such as "Cartridges". */
  label: string
  /** In their usual order. */
  records: readonly T[]
  /** The same in the order for equal matches of a search; as `records` where unset. */
  searched?: readonly T[]
  /** How near a record is to the user, as `search` takes it. */
  nearOf?: (record: T) => number
  facets: readonly Facet<T>[]
  sorts: readonly { value: string; text: string; compare: (a: T, b: T) => number }[]
  /** The line under the name. */
  facts: (record: T) => string
  /** On paper, columns in place of that line: their heads, and what `of` a record stands in them. */
  columns?: { heads: string[]; of: (record: T) => string[] }
}

/** What is typed and chosen in a list. */
export interface ListState {
  query: string
  /** One of the kind's sorts, or empty for the usual order; that of a search is the best match first. */
  sort: string
  /** From 1. */
  page: number
  chosen: FacetSelection
}

export const pageSize = 50

const foundIn = <T extends Listed>({ records, searched = records, nearOf }: ListKind<T>, query: string) =>
  query.trim() === '' ? records : search(searched, query, nearOf)

/** The rows of a list in its order, and the options of its filters. */
function useRows<T extends Listed>(kind: ListKind<T>, { query, sort, chosen }: ListState) {
  const { records, facets, sorts } = kind
  const found = useMemo(() => foundIn(kind, query), [kind, query])
  return useMemo(() => {
    const rows = facetRows(found, facets, chosen)
    const compare = sorts.find((s) => s.value === sort)?.compare
    return { rows: compare ? rows.toSorted(compare) : rows, options: facetOptions(records, found, facets, chosen) }
  }, [records, found, facets, sorts, sort, chosen])
}

/** All rows of a list as it stands, not only a page of them, and in words what it is searched, filtered and ordered by: for paper. */
export interface FoundRows {
  rows: { id: string; name: string; cells: string[] }[]
  /** The heads of the cells, where they have some. */
  heads: string[]
  words: string[]
}

export function foundRows<T extends Listed>(kind: ListKind<T>, state: ListState, t: Translate): FoundRows {
  const { query, sort, chosen } = state
  const rows = facetRows(foundIn(kind, query), kind.facets, chosen)
  const order = kind.sorts.find((s) => s.value === sort)
  const words = kind.facets.map(({ key, label, text }) => {
    const on = chosen[key] ?? []
    return on.length > 0 && `${label}: ${on.map((v) => text?.(v) ?? v).join(', ')}`
  })
  return {
    rows: (order ? rows.toSorted(order.compare) : rows).map((r) => ({
      id: r.id,
      name: r.name,
      cells: kind.columns?.of(r) ?? [kind.facts(r)],
    })),
    heads: kind.columns?.heads ?? [],
    words: [
      query.trim() !== '' && `${t('picker.searchIn', { what: kind.label })}: ${query.trim()}`,
      ...words,
      order !== undefined && `${t('library.sort')}: ${order.text}`,
    ].filter((line) => line !== false),
  }
}

/** One filter: its options with the rows each would leave, folded until it is opened or set. */
function Filter(props: {
  label: string
  options: readonly FacetOption[]
  on: readonly string[]
  onChange: (on: string[]) => void
}): ReactElement {
  const { label, options, on, onChange } = props
  const [opened, setOpened] = useState(on.length > 0)
  return (
    <details open={opened} onToggle={(e) => setOpened(e.currentTarget.open)}>
      <Text component="summary" fw={600} py={10} style={{ cursor: 'pointer' }}>
        {on.length > 0 ? `${label} (${on.length})` : label}
        {on.length > 0 && (
          <Text component="span" display="block" size="sm" c="dimmed">
            {options
              .filter((o) => on.includes(o.value))
              .map((o) => o.text)
              .join(', ')}
          </Text>
        )}
      </Text>
      <Stack role="group" aria-label={label} gap={0} mah={300} style={{ overflowY: 'auto' }}>
        {/* a filter by face has some 200 options: drawn only when it is open */}
        {(opened ? options : []).map((o) => {
          const checked = on.includes(o.value)
          return (
            <Checkbox
              key={o.value}
              checked={checked}
              disabled={!checked && o.count === 0}
              label={`${o.text} (${o.count})`}
              py={8}
              onChange={() => onChange(checked ? on.filter((v) => v !== o.value) : [...on, o.value])}
            />
          )
        })}
      </Stack>
    </details>
  )
}

/** The search field: it keeps what is typed, as the owner's `query` comes back later; one from elsewhere, such as Back, replaces it. */
function SearchField(props: { label: string; query: string; onChange: (query: string) => void }): ReactElement {
  const { label, query, onChange } = props
  const [text, setText] = useState(query)
  const sent = useRef<string[]>([])
  useEffect(() => {
    const at = sent.current.indexOf(query)
    if (at < 0) setText(query)
    else sent.current = sent.current.slice(at + 1)
  }, [query])
  return (
    <TextInput
      label={label}
      value={text}
      onChange={(e) => {
        const next = e.currentTarget.value
        sent.current.push(next)
        setText(next)
        onChange(next)
      }}
      mb="xs"
    />
  )
}

/** Every filter of a list. */
function Filters<T>(props: {
  facets: readonly Facet<T>[]
  options: ReadonlyMap<string, FacetOption[]>
  chosen: FacetSelection
  onChange: (chosen: FacetSelection) => void
}): ReactElement {
  const { facets, options, chosen, onChange } = props
  return (
    <Stack gap="xs">
      {facets.map((f) => {
        const own = options.get(f.key)
        return (
          own && (
            <Filter
              key={f.key}
              label={f.label}
              options={own}
              on={chosen[f.key] ?? []}
              onChange={(on) => onChange({ ...chosen, [f.key]: on })}
            />
          )
        )
      })}
    </Stack>
  )
}

/** The chosen values of the filters there are: an address may name others. */
const countChosen = (facets: readonly { key: string }[], chosen: FacetSelection) =>
  facets.reduce((n, { key }) => n + (chosen[key]?.length ?? 0), 0)

/** The page numbers with previous and next; nothing for one page. */
function Pages(props: { page: number; pages: number; onChange: (page: number) => void }): ReactElement {
  const t = useText()
  const { page, pages, onChange } = props
  const steps: Record<string, string> = { previous: t('library.page.previous'), next: t('library.page.next') }
  return (
    <Pagination
      component="nav"
      aria-label={t('library.pages')}
      total={pages}
      value={page}
      onChange={onChange}
      hideWithOnePage
      siblings={0}
      size="calc(44px)"
      styles={{ control: { fontSize: 'var(--mantine-font-size-md)' } }}
      className="record-pages"
      mt="md"
      getItemProps={(n) => ({ 'aria-label': t('library.page', { n }) })}
      getControlProps={(control) => ({ 'aria-label': steps[control] })}
    />
  )
}

/** A list without a row, and the way back to all of them. */
function Nothing({ onReset }: { onReset: () => void }): ReactElement {
  const t = useText()
  return (
    <>
      <Text mb="sm">{t('library.none')}</Text>
      <Button
        className="words-wrap"
        onClick={(e) => {
          // this button goes with the filters: the focus goes to the count above it
          e.currentTarget.parentElement?.querySelector<HTMLElement>('[aria-live]')?.focus()
          dropSecond(tapOf(e))
          onReset()
        }}
      >
        {t('library.reset')}
      </Button>
    </>
  )
}

/** The filters on a phone, with how many records they leave on the button that shows them. */
function FilterSheet(props: {
  opened: boolean
  onClose: () => void
  found: number
  /** Unset while no filter is on. */
  onClear: (() => void) | undefined
  children: ReactNode
}): ReactElement {
  const t = useText()
  const { opened, onClose, found: n, onClear, children } = props
  const show = useRef<HTMLButtonElement>(null)
  return (
    <Sheet title={t('library.filters')} opened={opened} onClose={onClose}>
      <Text size="sm" c="dimmed" aria-live="polite">
        {t('library.found', { n })}
      </Text>
      {children}
      <Group className="sheet-foot" grow>
        {onClear && (
          <Button
            className="words-wrap"
            variant="default"
            onClick={() => {
              // this button goes with the filters
              show.current?.focus()
              onClear()
            }}
          >
            {t('library.clear')}
          </Button>
        )}
        <Button className="words-wrap" ref={show} onClick={onClose}>
          {t('library.show', { n })}
        </Button>
      </Group>
    </Sheet>
  )
}

/** A searchable, filtered and sorted list of records, 50 to a page: the filters beside it on a desktop, in a sheet on a phone. */
export function RecordList<T extends Listed>(props: {
  kind: ListKind<T>
  state: ListState
  /** `typing` marks a step of a search text, which needs no way back. */
  onChange: (state: ListState, typing: boolean) => void
  /** The name of a record as a link to its page. */
  link: (record: T) => ReactNode
  /** Stands beside how many there are, unless there are none. */
  action?: ReactNode
}): ReactElement {
  const t = useText()
  const { kind, state, onChange, link, action } = props
  const [filtering, setFiltering] = useState(false)
  const { rows, options } = useRows(kind, state)
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(state.page, pages)
  const from = (page - 1) * pageSize
  const shown = rows.slice(from, from + pageSize)
  const set = (change: Partial<ListState>, typing = false) => onChange({ ...state, page: 1, ...change }, typing)
  const n = countChosen(kind.facets, state.chosen)
  const filters = (
    <Filters facets={kind.facets} options={options} chosen={state.chosen} onChange={(chosen) => set({ chosen })} />
  )
  return (
    <Group align="flex-start" wrap="nowrap" gap="xl">
      <Box component="aside" aria-label={t('library.filters')} visibleFrom="md" w={260} style={{ flexShrink: 0 }}>
        {filters}
        <Button variant="default" fullWidth mt="xs" onClick={() => set({ chosen: {} })} disabled={n === 0}>
          {t('library.clear')}
        </Button>
      </Box>
      <Box flex={1} miw={0}>
        <SearchField
          label={t('picker.searchIn', { what: kind.label })}
          query={state.query}
          onChange={(query) => set({ query }, true)}
        />
        <Group align="flex-end" gap="xs" mb="xs">
          <Button hiddenFrom="md" variant="default" onClick={() => setFiltering(true)}>
            {n > 0 ? t('library.filtersSet', { n }) : t('library.filters')}
          </Button>
          <NativeSelect
            flex={1}
            maw={300}
            label={t('library.sort')}
            value={state.sort}
            onChange={(e) => set({ sort: e.currentTarget.value })}
            data={[
              { value: '', label: t('library.sort.usual') },
              ...kind.sorts.map((s) => ({ value: s.value, label: s.text })),
            ]}
          />
        </Group>
        <Group justify="space-between" gap="xs" mb="xs">
          <Text tabIndex={-1} size="sm" c="dimmed" aria-live="polite">
            {rows.length > pageSize
              ? t('library.shown', { from: from + 1, to: from + shown.length, n: rows.length })
              : t('library.found', { n: rows.length })}
          </Text>
          {rows.length > 0 && action}
        </Group>
        {rows.length === 0 && <Nothing onReset={() => set({ query: '', chosen: {} })} />}
        <RecordRows
          label={t('library.foundIn', { what: kind.label })}
          rows={shown.map((r) => ({ id: r.id, name: link(r), facts: kind.facts(r) }))}
        />
        <Pages page={page} pages={pages} onChange={(p) => set({ page: p })} />
      </Box>
      <FilterSheet
        opened={filtering}
        onClose={() => setFiltering(false)}
        found={rows.length}
        onClear={n > 0 ? () => set({ chosen: {} }) : undefined}
      >
        {filters}
      </FilterSheet>
    </Group>
  )
}
