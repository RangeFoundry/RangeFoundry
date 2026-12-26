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
  federationText,
  openConditions,
  RecordRows,
  useText,
} from '@rangefoundry/range-ui'
import { createFileRoute } from '@tanstack/react-router'
import { Fragment, type ReactElement, useMemo } from 'react'
import { useBook } from '../book.tsx'
import { CatalogueLoading } from '../CatalogueState.tsx'
import { regionOf, useCartridgeRules, useCartridges, useCatalogue } from '../catalog.ts'
import { filteredLink, RecordPage, recordLink } from '../library-links.tsx'
import { useSettings } from '../settings.tsx'
import { setupOf } from '../setup.ts'

export const Route = createFileRoute('/library/cartridges/$cartridgeId')({ component: CartridgeScreen })

/** How many disciplines of each group the page starts with; the link after them leads to all. */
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

/** The first disciplines of a group, a link to all of them and one for each federation. */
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
    <Box component="section" aria-label={title} mb="lg">
      <Title order={3} size="h5">
        {title} ({fits.length})
      </Title>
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
            disciplineChoice(d, federationText(catalogue.federations, d.federation)).detail,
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
    </Box>
  )
}

/** The disciplines whose rules allow the cartridge, and those whose rule book has to be read first. */
function Disciplines({ cartridge }: { cartridge: Cartridge }): ReactElement {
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
      <Title order={2} size="h4" mb="xs">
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
  const record = cartridges && findById(cartridges, cartridgeId)
  return (
    <RecordPage
      kind="cartridges"
      loaded={cartridges !== undefined}
      record={record}
      unknown={t('cartridge.unknown')}
      print={(cartridge) => ({ cartridge })}
    >
      {(cartridge) => (
        <>
          {cartridge.aliases && (
            <Text c="dimmed" mb="md">
              {t('cartridge.otherNames', { names: cartridge.aliases.join(', ') })}
            </Text>
          )}
          <CartridgeRecord cartridge={cartridge} display={display} />
          <Disciplines cartridge={cartridge} />
        </>
      )}
    </RecordPage>
  )
}
