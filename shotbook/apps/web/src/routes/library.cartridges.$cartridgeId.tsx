import { Box, Group, Text, Title } from '@mantine/core'
import {
  type Cartridge,
  compareFederations,
  type DisciplineFit,
  disciplineChoice,
  disciplinesFor,
  findById,
} from '@rangefoundry/range-catalog'
import {
  CartridgeRecord,
  type Catalogue,
  CountedHead,
  Fold,
  OtherNames,
  openConditions,
  ownerText,
  RecordRows,
  useText,
} from '@rangefoundry/range-ui'
import { createFileRoute } from '@tanstack/react-router'
import { Fragment, type ReactElement, useMemo } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { regionOf, useCartridgeRules, useCartridges, useCatalogue } from '../catalog.ts'
import { filteredLink, RecordPage, recordLink } from '../library-links.tsx'
import { Hits, OwnRecord, useOwnStats } from '../OwnStats.tsx'
import { useSettings } from '../settings.tsx'
import { setupOf } from '../setup.ts'
import { readStats } from '../stats-address.ts'

export const Route = createFileRoute('/library/cartridges/$cartridgeId')({
  component: CartridgeScreen,
  validateSearch: readStats,
})

/** How many disciplines of each group the page has; the link after them leads to all. */
const first = 5

/** The place of a federation for this user: those they shot by first, then those of their country. */
function useFederationPlace(catalogue: Catalogue | undefined): (federation: string) => number {
  const { language } = useText()
  const { sessions } = useBook().file
  return useMemo(() => {
    const shot = new Set(
      sessions.flatMap((s) => [setupOf(s), ...s.groups.map((g) => setupOf(s, g))]).map((x) => x.disciplineId),
    )
    const used = new Set(catalogue?.disciplines.filter((d) => shot.has(d.id)).map((d) => d.federation))
    const region = regionOf(language)
    const near = new Set(catalogue?.federations.filter((f) => f.country === region).map((f) => f.id))
    return (id) => {
      if (used.has(id)) return 0
      return near.has(id) ? 1 : 2
    }
  }, [catalogue, sessions, language])
}

/** Under its name and their number, the first disciplines of a group, a link to all of them and one for each federation. */
function Fits(props: {
  cartridge: Cartridge
  allowed: boolean
  fits: readonly DisciplineFit[]
  catalogue: Catalogue
  place: (federation: string) => number
}): ReactElement | null {
  const t = useText()
  const { cartridge, allowed, catalogue, place } = props
  const fits = props.fits.filter((f) => f.allowed === allowed)
  if (fits.length === 0) return null
  const title = t(allowed ? 'cartridge.allowed' : 'cartridge.check')
  const filters = { cartridge: cartridge.id, rules: allowed ? 'allowed' : 'check' }
  const federations = catalogue.federations
    .map((f) => ({ ...f, n: fits.filter((x) => x.discipline.federation === f.id).length }))
    .filter((f) => f.n > 0)
    .toSorted((a, b) => place(a.id) - place(b.id) || compareFederations(a, b))
  return (
    <Box component="section" aria-label={title} mb="sm">
      <Fold head={<CountedHead title={title} n={fits.length} />}>
        {!allowed && (
          <Text size="sm" c="dimmed">
            {t('cartridge.checkInfo')}
          </Text>
        )}
        <RecordRows
          label={title}
          rows={fits.slice(0, first).map(({ discipline: d, rule }) => ({
            id: d.id,
            name: recordLink('disciplines', d),
            facts: [
              disciplineChoice(d, ownerText(catalogue.federations, d.federation, t)).detail,
              ...openConditions(rule, t),
            ].join(' · '),
          }))}
        />
        {fits.length > first && (
          <Group className="link-line" gap="0 var(--mantine-spacing-md)">
            {filteredLink('disciplines', filters, t('entries.showAll', { n: fits.length }))}
            {federations.length > 1 &&
              federations.map((f) => (
                <Fragment key={f.id}>
                  {filteredLink('disciplines', { ...filters, federation: f.id }, `${f.abbreviation} (${f.n})`)}
                </Fragment>
              ))}
          </Group>
        )}
      </Fold>
    </Box>
  )
}

/** The disciplines whose rules allow the cartridge, and those whose rule book has to be read first. */
function Disciplines({ cartridge, order }: { cartridge: Cartridge; order: 2 | 3 }): ReactElement {
  const t = useText()
  const cartridges = useCartridges()
  const rules = useCartridgeRules()
  const catalogue = useCatalogue()
  const place = useFederationPlace(catalogue)
  const fits = useMemo(
    () =>
      cartridges &&
      rules &&
      catalogue &&
      disciplinesFor(cartridge, { ...catalogue, cartridges, rules }, (d) => place(d.federation)),
    [cartridge, cartridges, rules, catalogue, place],
  )
  return (
    <>
      <Title order={order} size="h4" mb="xs">
        {t('library.disciplines')}
      </Title>
      {!(fits && catalogue) && <CatalogueLoading />}
      {fits?.length === 0 && (
        <Text>
          {t('cartridge.noDisciplines')} {!cartridge.bulletDiameter && t('cartridge.sizeUnknown')}
        </Text>
      )}
      {fits &&
        catalogue &&
        [true, false].map((allowed) => <Fits key={`${allowed}`} {...{ cartridge, allowed, fits, catalogue, place }} />)}
      {fits && (
        <Text size="sm" c="dimmed">
          {t('cartridge.notJudged')} {t('setup.bookDecides')}
        </Text>
      )}
    </>
  )
}

function CartridgeScreen(): ReactElement {
  const t = useText()
  const { cartridgeId } = Route.useParams()
  const { display } = useSettings()
  const cartridges = useCartridges()
  const { ready } = useBook()
  const navigate = Route.useNavigate()
  const stats = useOwnStats('cartridge', {
    id: cartridgeId,
    address: Route.useSearch(),
    onChange: (search) => void navigate({ search, state: true, replace: true, resetScroll: false }),
  })
  const record = cartridges && findById(cartridges, cartridgeId)
  const { results, printed, isUsed } = stats
  const hits = results && isUsed ? <Hits of={stats} records={results.records} onPaper /> : undefined
  return (
    <RecordPage
      kind="cartridges"
      loaded={ready && cartridges !== undefined}
      record={record}
      unknown={t('cartridge.unknown')}
      print={(cartridge) => ({ cartridge, shot: { ...printed, hits } })}
    >
      {(cartridge) => (
        <>
          {cartridge.aliases && <OtherNames names={cartridge.aliases} />}
          <OwnRecord
            key={cartridge.id}
            stats={stats}
            facts={
              <>
                <CartridgeRecord cartridge={cartridge} display={display} />
                {/* under the heading of the details, where there is one */}
                <Disciplines cartridge={cartridge} order={isUsed ? 3 : 2} />
              </>
            }
          />
        </>
      )}
    </RecordPage>
  )
}
