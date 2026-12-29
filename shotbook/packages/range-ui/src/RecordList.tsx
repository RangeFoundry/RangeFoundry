import { Box, Button, Checkbox, Group, Pagination, Radio, Stack, Text, TextInput, Title } from '@mantine/core'
import {
  type Facet,
  type FacetOption,
  type FacetSelection,
  facetOptions,
  facetRows,
  findById,
  type Searchable,
  search,
} from '@rangefoundry/range-catalog'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { colon } from './format.ts'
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
  /** The ids of those the user has entered or shot: they come first while nothing is searched, filtered or ordered. */
  yours?: readonly string[]
  /** How near a record is to the user, as `search` takes it. */
  nearOf?: (record: T) => number
  facets: readonly Facet<T>[]
  sorts: readonly { value: string; text: string; compare: (a: T, b: T) => number }[]
  /** The line under the name. */
  facts: (record: T) => string
  /** How much the user has used one of `yours`: a line of its own below that one. */
  use?: (record: T) => string | undefined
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

const foundIn = <T extends Listed>({ records, nearOf }: ListKind<T>, query: string) =>
  query.trim() === '' ? records : search(records, query, nearOf)

/** The rows among `found` in the order of the list, and how many of the first are the user's. */
function rowsOf<T extends Listed>(kind: ListKind<T>, found: readonly T[], { query, sort, chosen }: ListState) {
  const { records, facets, sorts, yours = [] } = kind
  const rows = facetRows(found, facets, chosen)
  const compare = sorts.find((s) => s.value === sort)?.compare
  if (compare) return { rows: rows.toSorted(compare), mine: 0 }
  if (query.trim() !== '' || countChosen(facets, chosen) > 0) return { rows, mine: 0 }
  const first = new Set(yours.flatMap((id) => findById(records, id) ?? []))
  return { rows: [...first, ...rows.filter((r) => !first.has(r))], mine: first.size }
}

/** The rows of a list in its order, and the options of its filters. */
function useRows<T extends Listed>(kind: ListKind<T>, { query, sort, chosen }: ListState) {
  const { records, facets } = kind
  const found = useMemo(() => foundIn(kind, query), [kind, query])
  return useMemo(
    () => ({
      ...rowsOf(kind, found, { query, sort, page: 1, chosen }),
      options: facetOptions(records, found, facets, chosen),
    }),
    [kind, records, found, facets, query, sort, chosen],
  )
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
  const { rows, mine } = rowsOf(kind, foundIn(kind, query), state)
  const order = kind.sorts.find((s) => s.value === sort)
  const words = kind.facets.map(({ key, label, text }) => {
    const on = chosen[key] ?? []
    return on.length > 0 && `${label}: ${on.map((v) => text?.(v) ?? v).join(', ')}`
  })
  return {
    rows: rows.map((r, i) => ({
      id: r.id,
      name: r.name,
      cells: kind.columns?.of(r) ?? [[kind.facts(r), i < mine && kind.use?.(r)].filter(Boolean).join(' · ')],
    })),
    heads: kind.columns?.heads ?? [],
    words: [
      query.trim() !== '' && `${t('picker.searchIn', { what: kind.label })}: ${query.trim()}`,
      ...words,
      mine > 0 && `${t('library.yours')}${colon(t)}${mine}`,
      order !== undefined && `${t('library.sort')}: ${order.text}`,
    ].filter((line) => line !== false),
  }
}

/** A part of the filters, folded until it is opened or something in it is `chosen`. */
function Fold(props: {
  label: string
  chosen: string | undefined
  children: (opened: boolean) => ReactNode
}): ReactElement {
  const { label, chosen, children } = props
  const [opened, setOpened] = useState(chosen !== undefined)
  return (
    <details open={opened} onToggle={(e) => setOpened(e.currentTarget.open)}>
      <Text component="summary" fw={600} py={10} style={{ cursor: 'pointer' }}>
        {label}
        {chosen !== undefined && (
          <Text component="span" display="block" size="sm" c="dimmed">
            {chosen}
          </Text>
        )}
      </Text>
      {children(opened)}
    </details>
  )
}

/** One filter: its options with the rows each would leave. */
function Filter(props: {
  label: string
  options: readonly FacetOption[]
  on: readonly string[]
  onChange: (on: string[]) => void
}): ReactElement {
  const { label, options, on, onChange } = props
  const chosen = options
    .filter((o) => on.includes(o.value))
    .map((o) => o.text)
    .join(', ')
  return (
    <Fold label={on.length > 0 ? `${label} (${on.length})` : label} chosen={on.length > 0 ? chosen : undefined}>
      {(opened) => (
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
      )}
    </Fold>
  )
}

/** The order of the list, folded like the filters it stands under. */
function Order(props: {
  sorts: readonly { value: string; text: string }[]
  sort: string
  onChange: (sort: string) => void
}): ReactElement {
  const t = useText()
  const { sorts, sort, onChange } = props
  // an address may name one there is not
  const chosen = sorts.find((s) => s.value === sort)
  return (
    <Fold label={t('library.sort')} chosen={chosen?.text}>
      {() => (
        <Radio.Group aria-label={t('library.sort')} value={chosen?.value ?? ''} onChange={onChange}>
          {[{ value: '', text: t('library.sort.usual') }, ...sorts].map((s) => (
            <Radio key={s.value} value={s.value} label={s.text} py={12} />
          ))}
        </Radio.Group>
      )}
    </Fold>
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
      aria-label={label}
      placeholder={label}
      flex="1 1 10rem"
      value={text}
      onChange={(e) => {
        const next = e.currentTarget.value
        sent.current.push(next)
        setText(next)
        onChange(next)
      }}
    />
  )
}

/** Every filter of a list, and `children` below them. */
function Filters<T>(props: {
  facets: readonly Facet<T>[]
  options: ReadonlyMap<string, FacetOption[]>
  chosen: FacetSelection
  onChange: (chosen: FacetSelection) => void
  children: ReactNode
}): ReactElement {
  const { facets, options, chosen, onChange, children } = props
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
      {children}
    </Stack>
  )
}

/** The chosen values of the filters there are: an address may name others. */
const countChosen = (facets: readonly { key: string }[], chosen: FacetSelection) =>
  facets.reduce((n, { key }) => n + (chosen[key]?.length ?? 0), 0)

/** The order chosen, where it is not in view: on a phone, whose filters are in a sheet. */
function ChosenOrder({ sorts, sort }: { sorts: ListKind<never>['sorts']; sort: string }): ReactElement | undefined {
  const t = useText()
  const chosen = sorts.find((s) => s.value === sort)
  return (
    chosen && (
      <Text hiddenFrom="md" size="sm" c="dimmed">
        {`${t('library.sort')}${colon(t)}${chosen.text}`}
      </Text>
    )
  )
}

/** How many there are, or of a search and on a later page which of them. */
function countText(t: Translate, of: { from: number; to: number; n: number; isStart: boolean }): string {
  const { from, to, n, isStart } = of
  if (isStart) return t('library.all', { n })
  return n > pageSize ? t('library.shown', { from: from + 1, to, n }) : t('library.found', { n })
}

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

/** The filters beside the list on a desktop. */
function FilterPanel(props: {
  /** Unset while no filter is on. The button goes with the filters: the owner moves the focus. */
  onClear: (() => void) | undefined
  children: ReactNode
}): ReactElement {
  const t = useText()
  return (
    <Box component="aside" aria-label={t('library.filters')} visibleFrom="md" w={260} style={{ flexShrink: 0 }}>
      {props.children}
      {props.onClear && (
        <Button variant="default" fullWidth mt="xs" onClick={props.onClear}>
          {t('library.clear')}
        </Button>
      )}
    </Box>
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

/** What the list shows of `record`; of one of the user's also how much they used it. */
const rowOf = <T extends Listed>(kind: ListKind<T>, record: T, link: (record: T) => ReactNode, isTheirs: boolean) => ({
  id: record.id,
  name: link(record),
  facts: kind.facts(record),
  use: isTheirs ? kind.use?.(record) : undefined,
})

/** A searchable, filtered and sorted list of records, 50 to a page: the filters and the order beside it on a desktop, in a sheet on a phone. */
export function RecordList<T extends Listed>(props: {
  kind: ListKind<T>
  state: ListState
  /** `typing` marks a step of a search text, which needs no way back. */
  onChange: (state: ListState, typing: boolean) => void
  /** The name of a record as a link to its page. */
  link: (record: T) => ReactNode
  /** Stands at the end of the list, unless it has no rows. */
  action?: ReactNode
}): ReactElement {
  const t = useText()
  const { kind, state, onChange, link, action } = props
  const [filtering, setFiltering] = useState(false)
  const count = useRef<HTMLHeadingElement>(null)
  const { rows, mine, options } = useRows(kind, state)
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(state.page, pages)
  const from = (page - 1) * pageSize
  const shown = rows.slice(from, from + pageSize).map((r, i) => rowOf(kind, r, link, from + i < mine))
  const yours = shown.slice(0, Math.max(0, mine - from))
  const isStart = yours.length > 0 || (page === 1 && rows.length === kind.records.length)
  const set = (change: Partial<ListState>, typing = false) => onChange({ ...state, page: 1, ...change }, typing)
  const n = countChosen(kind.facets, state.chosen)
  const filters = (
    <Filters facets={kind.facets} options={options} chosen={state.chosen} onChange={(chosen) => set({ chosen })}>
      <Order sorts={kind.sorts} sort={state.sort} onChange={(sort) => set({ sort })} />
    </Filters>
  )
  return (
    <Group align="flex-start" wrap="nowrap" gap="xl">
      <FilterPanel
        onClear={
          n > 0
            ? () => {
                count.current?.focus()
                set({ chosen: {} })
              }
            : undefined
        }
      >
        {filters}
      </FilterPanel>
      <Box flex={1} miw={0}>
        <Group gap="xs" mb="sm">
          <SearchField
            label={t('picker.searchIn', { what: kind.label })}
            query={state.query}
            onChange={(query) => set({ query }, true)}
          />
          <Button hiddenFrom="md" variant="default" onClick={() => setFiltering(true)}>
            {n > 0 ? t('library.filtersSet', { n }) : t('library.filters')}
          </Button>
        </Group>
        {yours.length > 0 && (
          <Box mb="md">
            <Title order={2} size="h4" mb={4}>
              {t('library.yours')}
            </Title>
            <RecordRows label={t('library.yours')} rows={yours} />
          </Box>
        )}
        <Title order={2} size="h4" mb={4} ref={count} tabIndex={-1} aria-live="polite">
          {countText(t, { from, to: from + shown.length, n: rows.length, isStart })}
        </Title>
        <ChosenOrder sorts={kind.sorts} sort={state.sort} />
        {rows.length === 0 && <Nothing onReset={() => set({ query: '', chosen: {} })} />}
        <RecordRows label={t('library.foundIn', { what: kind.label })} rows={shown.slice(yours.length)} />
        <Pages page={page} pages={pages} onChange={(p) => set({ page: p })} />
        {rows.length > 0 && action && <Box mt="md">{action}</Box>}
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
