/** The one filter of the statistics and of the pages behind them: a period, and a discipline, a weapon, an ammunition and a cartridge of those the user has shot. */
import { Box, Button, Group, NativeSelect, SimpleGrid, Stack, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { Sheet, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, type Group as ShotOnce, today, weaponOf } from '@rangefoundry/session-model'
import {
  type Chosen,
  cutTo,
  type FilterKind,
  filterKinds,
  type IdsOf,
  isOf,
  mixedKinds,
  optionsOf,
  type PastResult,
  usesOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enAmmunition, enProgress, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useMemo, useRef, useState } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { useCartridges, useDisciplines } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { useIdNow } from './listed-ammunition.ts'
import { inPeriod, isPeriod, type Period, periodsWith, withPeriod } from './period.ts'
import { useDisciplinesOf } from './shot-disciplines.ts'
import type { StatsAddress } from './stats-address.ts'
import { Icon } from './ui.tsx'

addEnglish(enAmmunition)
addEnglish(enProgress)
addEnglish(enWeapon)

const texts = {
  discipline: { label: 'setup.discipline', all: 'discipline.all' },
  weapon: { label: 'setup.weapon', all: 'weapon.all' },
  ammunition: { label: 'setup.ammunition', all: 'ammunition.all' },
  cartridge: { label: 'setup.cartridge', all: 'cartridge.all' },
} as const

/** What a group counts for of each kind: also the discipline it is a stage of, and ammunition of the list by its id of today. */
export function useIdsOf(): IdsOf {
  const discipline = useDisciplinesOf()
  const idNow = useIdNow()
  return useMemo(
    () => ({
      discipline,
      weapon: (g) => [g.weaponId],
      ammunition: (g) => [g.ammunitionId === undefined ? undefined : idNow(g.ammunitionId)],
      cartridge: (g) => [g.cartridgeId],
    }),
    [discipline, idNow],
  )
}

/** Gives the name of a weapon, an ammunition, a discipline or a cartridge that was shot, also of one that is deleted; and what else tells an ammunition from one of its name. */
export function useShotNames() {
  const { file } = useBook()
  const [disciplines, cartridges] = [useDisciplines(), useCartridges()]
  const idNow = useIdNow()
  const textOf = useAmmunitionText()
  return useMemo(() => {
    const ammunitionOf = (id: string) => file.ammunition?.find((a) => idNow(a.id) === id)
    const nameOf: Record<FilterKind, (id: string) => string | undefined> = {
      discipline: (id) => findById(disciplines ?? [], id)?.name,
      weapon: (id) => weaponOf(file, { weaponId: id })?.name,
      ammunition: (id) => ammunitionOf(id)?.name,
      cartridge: (id) => findById(cartridges ?? [], id)?.name,
    }
    return {
      nameOf: (kind: FilterKind, id: string) => nameOf[kind](id) ?? id,
      detailOf: (id: string) => {
        const own = ammunitionOf(id)
        return own && textOf(own)
      },
    }
  }, [file, disciplines, cartridges, idNow, textOf])
}

interface Field {
  kind: FilterKind
  id: string | undefined
  options: { id: string; name: string; sessions: number }[]
}

/** The fields with something to choose, or with something chosen. */
function useFields(props: {
  of: readonly Session[]
  now: readonly Session[]
  chosen: Chosen
  idsOf: IdsOf
  own: FilterKind | undefined
}): Field[] {
  const { of, now, chosen, idsOf, own } = props
  const { nameOf, detailOf } = useShotNames()
  return useMemo(
    () =>
      filterKinds.flatMap((kind): Field[] => {
        if (kind === own) return []
        const id = chosen[kind]
        const used = optionsOf(kind, { of, now, chosen, idsOf })
        // one shot elsewhere is still chosen here
        const all = id === undefined || used.some((o) => o.id === id) ? used : [...used, { id, sessions: 0 }]
        // one alone still leaves out the groups that do not name it
        const isOfAll = of.every((s) => s.groups.every((g) => idsOf[kind](g).includes(used[0]?.id)))
        if (used.length < 2 && id === undefined && isOfAll) return []
        const named = all.map((o) => ({ ...o, name: nameOf(kind, o.id) }))
        const isTwice = ({ id: one, name }: (typeof named)[number]) =>
          named.some((o) => o.id !== one && o.name === name)
        const options = named.map((o) => {
          const detail = kind === 'ammunition' && isTwice(o) && detailOf(o.id)
          return detail ? { ...o, name: `${o.name} (${detail})` } : o
        })
        return [{ kind, id, options }]
      }),
    [of, now, chosen, idsOf, own, nameOf, detailOf],
  )
}

/** One of `props.kind`, or all. */
function FieldSelect({ of, onPick }: { of: Field; onPick: (id: string | undefined) => void }): ReactElement {
  const t = useText()
  const { kind, id = '', options } = of
  return (
    <NativeSelect
      label={t(texts[kind].label)}
      value={id}
      onChange={(e) => onPick(e.currentTarget.value || undefined)}
      data={[
        { value: '', label: t(texts[kind].all) },
        ...options.map((o) => ({
          value: o.id,
          label: `${o.name} (${o.sessions})`,
          disabled: o.sessions === 0 && o.id !== id,
        })),
      ]}
    />
  )
}

/** The fields on a phone, with how many sessions they leave on the button that shows these. */
function FieldSheet(props: {
  opened: boolean
  onClose: () => void
  sessions: number
  fields: readonly Field[]
  onPick: (kind: FilterKind, id: string | undefined) => void
  onClear: () => void
}): ReactElement {
  const { opened, onClose, sessions, fields, onPick, onClear } = props
  const t = useText()
  const show = useRef<HTMLButtonElement>(null)
  return (
    <Sheet title={t('library.filters')} opened={opened} onClose={onClose}>
      <Stack gap="sm">
        {fields.map((f) => (
          <FieldSelect key={f.kind} of={f} onPick={(id) => onPick(f.kind, id)} />
        ))}
        <Text size="sm" c="dimmed">
          {t('stats.onlyUsed')}
        </Text>
        <Group className="sheet-foot" grow>
          {fields.some((f) => f.id !== undefined) && (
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
            {t('stats.show', { n: sessions })}
          </Button>
        </Group>
      </Stack>
    </Sheet>
  )
}

/** The period and the fields: all in one row where that is wide, else the fields in a sheet, and what is chosen below the row. */
function FilterBar(props: {
  period: Period
  periods: readonly Period[]
  onPeriod: (period: Period) => void
  fields: readonly Field[]
  sessions: number
  onPick: (kind: FilterKind, id: string | undefined) => void
  onClear: () => void
}): ReactElement | null {
  const { period, periods, onPeriod, fields, sessions, onPick, onClear } = props
  const t = useText()
  const [opened, setOpened] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (periods.length === 0 && fields.length === 0) return null
  const chips = fields.flatMap(({ kind, id, options }) =>
    options.filter((o) => o.id === id).map((o) => ({ kind, ...o })),
  )
  const periodSelect = (label: object) =>
    periods.length > 0 && (
      <NativeSelect
        {...label}
        value={period}
        onChange={(e) => {
          const { value } = e.currentTarget
          if (isPeriod(value)) onPeriod(value)
        }}
        data={periods.map((p) => ({ value: p, label: t(`period.${p}`) }))}
      />
    )
  return (
    <Box className="on-screen stats-filter" mb="md">
      <SimpleGrid cols={5} spacing="xs" visibleFrom="md">
        {periodSelect({ label: t('results.span') })}
        {fields.map((f) => (
          <FieldSelect key={f.kind} of={f} onPick={(id) => onPick(f.kind, id)} />
        ))}
      </SimpleGrid>
      <Group gap="xs" hiddenFrom="md">
        {periodSelect({ 'aria-label': t('results.span') })}
        {fields.length > 0 && (
          <Button ref={button} variant="default" onClick={() => setOpened(true)}>
            {chips.length > 0 ? t('library.filtersSet', { n: chips.length }) : t('library.filters')}
          </Button>
        )}
        {chips.map(({ kind, name }) => (
          <Button
            key={kind}
            className="words-wrap stats-chip"
            variant="light"
            radius="xl"
            rightSection={<Icon d="M6 6l12 12M18 6L6 18" size={16} />}
            aria-label={`${t('picker.remove')}: ${name}`}
            onClick={() => {
              // this chip goes, and the button too where nothing is left to choose
              if (fields.some((f) => (f.kind === kind ? f.options.length > 1 : true))) button.current?.focus()
              else focusTitle()
              onPick(kind, undefined)
            }}
          >
            {unbroken(name)}
          </Button>
        ))}
      </Group>
      <FieldSheet {...{ sessions, fields, onPick, onClear }} opened={opened} onClose={() => setOpened(false)} />
    </Box>
  )
}

/** Without a session left: the filters stay in view above it. */
function NothingFits({ onClear }: { onClear: () => void }): ReactElement {
  const t = useText()
  return (
    <div>
      <Text mb="sm">{t('stats.nothing')}</Text>
      <Button
        className="words-wrap"
        onClick={() => {
          // this button goes with the filters
          focusTitle()
          onClear()
        }}
      >
        {t('library.clear')}
      </Button>
    </div>
  )
}

/** The ids of the `address` that a group of the file has; those of the page's `own` kind say nothing here. */
function useChosen(address: StatsAddress, idsOf: IdsOf, own: FilterKind | undefined): Chosen {
  const { file } = useBook()
  const idNow = useIdNow()
  return useMemo(
    () =>
      Object.fromEntries(
        filterKinds.flatMap((kind) => {
          const said = address[kind]
          if (said === undefined || kind === own) return []
          const id = kind === 'ammunition' ? idNow(said) : said
          return usesOf(file.sessions, idsOf[kind]).has(id) ? [[kind, id]] : []
        }),
      ),
    [file, address, idsOf, idNow, own],
  )
}

/** What is left of the sessions `of`, newest first and with only the groups that the page is about (`cutTo`), in the `period` and under the filters of the `address`, and the row to choose them in. */
export function useStatsFilter(props: {
  of: readonly Session[]
  idsOf: IdsOf
  /** What the page itself is about, which it has no filter for. */
  own?: { kind: FilterKind; id: string }
  period: Period
  address: StatsAddress
  onChange: (address: StatsAddress) => void
}) {
  const { of, idsOf, own, period, address, onChange } = props
  const t = useText()
  const day = today()
  const chosen = useChosen(address, idsOf, own?.kind)
  const now = useMemo(() => inPeriod(of, period, day), [of, period, day])
  const { sessions, groups } = useMemo(() => {
    const cut = cutTo(now, (g) => isOf(g, chosen, idsOf))
    return { sessions: cut, groups: new Set(cut.flatMap((s) => s.groups)) }
  }, [now, chosen, idsOf])
  const fields = useFields({ of, now, chosen, idsOf, own: own?.kind })
  const offered = useMemo(() => periodsWith(of, day), [of, day])
  // with one alone there is nothing to choose, unless it leaves something out
  const periods = offered.length > 1 || now.length < of.length ? withPeriod(offered, period) : []
  // with what is not chosen: a discipline shot only as a stage is known once the scoring records are loaded
  const said = { ...address, ...chosen }
  const all: Chosen = own ? { ...chosen, [own.kind]: own.id } : chosen
  const kept = address.period && { period: address.period }
  const names = fields.flatMap(({ kind, id, options }) => {
    const name = options.find((o) => o.id === id)?.name
    return name === undefined ? [] : [`${t(texts[kind].label)}: ${name}`]
  })
  return {
    day,
    period,
    chosen,
    isNarrowed: Object.keys(chosen).length > 0,
    /** Those left, each with the groups that match. */
    sessions,
    /** The groups that match. */
    groups,
    takes: (group: ShotOnce) => isOf(group, chosen, idsOf),
    /** The period and the filters in words. */
    words: [t(`period.${period}`), ...names].join(' · '),
    /** What some of `results` are left out for. */
    mixedIn: (results: readonly PastResult[]) => mixedKinds(results, groups, all, idsOf),
    /** What the page of a record of `kind` is narrowed by, to say what its row says: by all but that. */
    linkTo: (kind: FilterKind): StatsAddress => {
      const { [kind]: _, ...others } = all
      return { ...others, period }
    },
    /** Nothing is left of what there is. */
    nothing: sessions.length === 0 && of.length > 0 && (
      // without a filter it is the period that leaves nothing
      <NothingFits onClear={() => onChange(now.length > 0 ? { ...kept } : {})} />
    ),
    bar: (
      <FilterBar
        {...{ period, periods, fields }}
        sessions={sessions.length}
        onPeriod={(next) => onChange({ ...said, period: next })}
        onPick={(kind, id) => {
          const { [kind]: _, ...others } = said
          onChange({ ...others, ...(id !== undefined && { [kind]: id }) })
        }}
        onClear={() => onChange({ ...kept })}
      />
    ),
  }
}

export type StatsFilter = ReturnType<typeof useStatsFilter>

/** Why results are left out of the numbers, where one of the `kinds` leaves some out. */
export function LeftOut({ kinds }: { kinds: readonly FilterKind[] }): ReactElement | null {
  const t = useText()
  const said = kinds.filter((kind) => kind !== 'discipline')
  const [one] = said
  if (!one) return null
  return (
    <Text size="sm" c="dimmed">
      {t(said.length > 1 ? 'stats.alone' : `${one}.alone`)}
    </Text>
  )
}
