/** What goes on paper of the Library: a record with all that its page folds away or links to, and a list with every row. */
import { Box, Table, Text, Title } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import {
  type Cartridge,
  type CartridgeRule,
  cartridgesNamedIn,
  cartridgesOf,
  compareDisciplines,
  compareFederations,
  compareTargetFaces,
  type Discipline,
  disciplinesFor,
  disciplinesOn,
  distanceText,
  type Federation,
  faceFederations,
  faceWidth,
  findById,
  isOwnDiscipline,
  isOwnFace,
  settles,
  type TargetFace,
} from '@rangefoundry/range-catalog'
import {
  CartridgeSheets,
  type Catalogue,
  DisciplineRecord,
  FaceRecord,
  FederationRecord,
  type FoundRows,
  openConditions,
  ownerText,
  type RecordLink,
  shotsOf,
  shown,
  TargetView,
  useText,
} from '@rangefoundry/range-ui'
import type { ReactElement, ReactNode } from 'react'
import { useCartridgeRules, useCartridges, useCatalogue, useTargetFaces } from './catalog.ts'
import { PrintNow, PrintPage, useOnPaper } from './print-page.tsx'
import { useSettings } from './settings.tsx'

export type PrintableRecord =
  | { cartridge: Cartridge }
  | { face: TargetFace }
  | { discipline: Discipline }
  | { federation: Federation }
  /** A list under its name: worked out only when it is printed, as it may have some thousand rows. */
  | { list: string; found: () => FoundRows }

/** On paper a name leads nowhere. */
const plain: RecordLink = (_, { name }) => name

/** A table; its heads, and over them its heading with the name of the record, stand again on each page. Nothing without rows. */
function Rows(props: {
  title?: { text: string; n: number; of: string }
  heads?: readonly string[]
  rows: readonly (readonly ReactNode[])[]
  /** The columns that hold numbers. */
  numbers?: readonly number[]
  /** In two halves beside each other. */
  half?: boolean
}) {
  const { title, heads = [], rows, numbers = [], half = false } = props
  const [first] = rows
  if (!first) return null
  const classOf = (column: number) => (numbers.includes(column) ? 'print-number' : undefined)
  return (
    <section className={half ? 'print-half' : undefined}>
      <Table className="print-rows">
        <Table.Thead>
          {title && (
            <Table.Tr className="print-title">
              <Table.Th colSpan={first.length}>
                <Title order={2}>
                  {title.text} ({title.n})
                </Title>
                <small>{title.of}</small>
              </Table.Th>
            </Table.Tr>
          )}
          {heads.length > 0 && (
            <Table.Tr>
              {heads.map((head, i) => (
                <Table.Th key={head} scope="col" className={classOf(i)}>
                  {head}
                </Table.Th>
              ))}
            </Table.Tr>
          )}
        </Table.Thead>
        <Table.Tbody>
          {rows.map(([name, ...cells], i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the rows of a printed table do not change
            <Table.Tr key={i}>
              <Table.Th scope="row">{name}</Table.Th>
              {cells.map((cell, j) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: nor do its columns
                <Table.Td key={j} className={classOf(j + 1)}>
                  {cell}
                </Table.Td>
              ))}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </section>
  )
}

/** Disciplines by their federation, each with all its names in one cell: a cartridge or a face may have hundreds. */
function ByFederation(props: {
  title: string
  /** The name of the record that they belong to. */
  of: string
  disciplines: readonly Discipline[]
  catalogue: Catalogue
  /** What the rules ask for in one of them. */
  asks?: (d: Discipline) => string
}): ReactElement | null {
  const t = useText()
  const { title, of, disciplines, catalogue, asks } = props
  const groups = Map.groupBy(disciplines.toSorted(compareDisciplines), (d) =>
    JSON.stringify([d.federation, asks?.(d) ?? '']),
  )
  const rows = [...groups.values()].flatMap((all) => (all[0] ? [{ first: all[0], all }] : []))
  const federation = (d: Discipline) => findById(catalogue.federations, d.federation)
  const sorted = rows.toSorted((a, b) => {
    const [x, y] = [federation(a.first), federation(b.first)]
    return x && y ? compareFederations(x, y) : 0
  })
  // of two with one name the number tells which is which
  const names = Map.groupBy(disciplines, (d) => `${d.federation} ${d.name}`)
  const nameOf = (d: Discipline) =>
    [(names.get(`${d.federation} ${d.name}`)?.length ?? 0) > 1 && d.number, d.name].filter(Boolean).join(' ')
  return (
    <Rows
      title={{ text: title, n: disciplines.length, of }}
      rows={sorted.map(({ first, all }) => [
        ownerText(catalogue.federations, first.federation, t),
        <>
          {all.map(nameOf).join(' · ')}
          {asks?.(first) && (
            <small>
              {t('library.rules')}: {asks(first)}
            </small>
          )}
        </>,
      ])}
    />
  )
}

interface Loaded {
  catalogue: Catalogue
  cartridges: readonly Cartridge[]
  rules: readonly CartridgeRule[]
}

function CartridgePage({ of: cartridge, from }: { of: Cartridge; from: Loaded }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { catalogue, cartridges, rules } = from
  const fits = disciplinesFor(cartridge, { ...catalogue, cartridges, rules })
  const ruleOf = new Map(fits.map((f) => [f.discipline.id, f.rule]))
  const of = (allowed: boolean) => fits.filter((f) => f.allowed === allowed).map((f) => f.discipline)
  return (
    <>
      {cartridge.aliases && <Text>{t('cartridge.otherNames', { names: cartridge.aliases.join(', ') })}</Text>}
      <CartridgeSheets cartridge={cartridge} display={display} />
      <ByFederation title={t('cartridge.allowed')} of={cartridge.name} disciplines={of(true)} catalogue={catalogue} />
      <ByFederation
        title={t('cartridge.check')}
        of={cartridge.name}
        disciplines={of(false)}
        catalogue={catalogue}
        asks={(d) => openConditions(ruleOf.get(d.id), t).join(' · ')}
      />
      <Text size="sm" mt="sm">
        {fits.length === 0 && t('cartridge.noDisciplines')} {t('cartridge.notJudged')} {t('setup.bookDecides')}
      </Text>
    </>
  )
}

function FacePage({ of: face, catalogue }: { of: TargetFace; catalogue: Catalogue }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const on = disciplinesOn(face.id, catalogue.disciplines)
  return (
    <>
      <Text fw={700}>{t('face.notTrueSize')}</Text>
      <Box className="print-record" mt="sm">
        <FaceRecord
          face={face}
          federation={findById(catalogue.federations, face.federation)}
          display={display}
          link={plain}
        />
      </Box>
      {on.length > 0 && (
        <ByFederation title={t('face.disciplines')} of={face.name} disciplines={on} catalogue={catalogue} />
      )}
      {on.length === 0 && !isOwnFace(face) && (
        <Rows
          title={{ text: t('face.disciplines'), n: face.events.length, of: face.name }}
          heads={[t('library.sort.name'), t('setup.distance')]}
          rows={face.events.map((e) => [e.name, shown('range', display, e.distance.value / 1000)])}
          numbers={[1]}
        />
      )}
    </>
  )
}

function DisciplinePage({ of: discipline, from }: { of: Discipline; from: Loaded }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { catalogue, cartridges, rules } = from
  const rule = rules.find((r) => r.disciplines.includes(discipline.id))
  const shot = rule ? cartridgesOf(rule, cartridges) : cartridgesNamedIn(discipline, cartridges)
  // with those the user has deleted
  const all = useTargetFaces() ?? []
  const faces = [...new Set(discipline.targets.map((x) => x.faceId))].flatMap((id) => findById(all, id) ?? [])
  return (
    <>
      <Box className="print-record">
        <DisciplineRecord
          discipline={discipline}
          federation={findById(catalogue.federations, discipline.federation)}
          faces={faces}
          disciplines={catalogue.disciplines}
          display={display}
          link={plain}
        />
      </Box>
      <div className="print-faces">
        {faces.map((face) => (
          <figure key={face.id}>
            <TargetView label={face.name} display={display} face={face} />
            <figcaption>{face.name}</figcaption>
          </figure>
        ))}
      </div>
      <Text fw={700}>{t('face.notTrueSize')}</Text>
      {/* no rules say what an own one is shot with */}
      <section hidden={isOwnDiscipline(discipline)}>
        <Title order={2} size="h4">
          {t('library.cartridges')}
        </Title>
        {rule?.calibre && <Text>{t('discipline.calibre', { calibre: rule.calibre })}</Text>}
        <Text>
          {rule
            ? [t(settles(rule) ? 'cartridge.allowed' : 'cartridge.check'), ...openConditions(rule, t)].join(' · ')
            : t('discipline.noRule')}
        </Text>
        <Text size="sm">{shot.map((c) => c.name).join(' · ')}</Text>
        {rule && (
          <Text size="sm" mt="xs">
            {t('library.rules')}:{' '}
            {[
              rule.rule,
              ...(rule.read
                ? [
                    // the name of the rule may have it
                    ...(rule.rule.includes(rule.read.edition) ? [] : [rule.read.edition]),
                    dayText(rule.read.date, display.language),
                    t('library.page', { n: rule.read.page }),
                  ]
                : []),
            ].join(', ')}
            . {t('setup.bookDecides')}
          </Text>
        )}
      </section>
    </>
  )
}

function FederationPage({ of: federation, catalogue }: { of: Federation; catalogue: Catalogue }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { disciplines, faces } = catalogue
  const own = disciplines.filter((d) => d.federation === federation.id).toSorted(compareDisciplines)
  const by = faceFederations(faces, disciplines)
  const on = faces.filter((f) => by.get(f.id)?.includes(federation.id)).toSorted(compareTargetFaces)
  return (
    <>
      <Box className="print-record">
        <FederationRecord federation={federation} disciplines={own.length} faces={on.length} />
      </Box>
      <Rows
        title={{ text: t('library.disciplines'), n: own.length, of: federation.name }}
        heads={[t('library.sort.name'), t('setup.distance'), t('stat.shots'), t('library.faces')]}
        numbers={[1, 2]}
        rows={own.map((d) => [
          [d.number, d.name].filter(Boolean).join(' '),
          distanceText(d.distance),
          shotsOf(d) || '–',
          [...new Set(d.targets.map((x) => findById(faces, x.faceId)?.name ?? x.faceId))].join(', '),
        ])}
      />
      <Rows
        title={{ text: t('library.faces'), n: on.length, of: federation.name }}
        heads={[t('library.sort.name'), t('library.width'), t('library.rings')]}
        numbers={[1, 2]}
        rows={on.map((f) => [f.name, shown('length', display, faceWidth(f).value / 1000), f.rings.length])}
      />
    </>
  )
}

function ListPage({ found: { rows, heads, words } }: { found: FoundRows }): ReactElement {
  const t = useText()
  return (
    <>
      {words.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
      <Text size="sm" c="dimmed">
        {t('library.found', { n: rows.length })}
      </Text>
      <Rows
        heads={heads.length > 0 ? [t('library.sort.name'), ...heads] : []}
        rows={rows.map((r) => [r.name, ...r.cells])}
        numbers={heads.map((_, i) => i + 1)}
        half
      />
    </>
  )
}

function Page({ of, from }: { of: PrintableRecord; from: Loaded }): ReactElement {
  if ('list' in of) return <ListPage found={of.found()} />
  if ('cartridge' in of) return <CartridgePage of={of.cartridge} from={from} />
  if ('face' in of) return <FacePage of={of.face} catalogue={from.catalogue} />
  if ('discipline' in of) return <DisciplinePage of={of.discipline} from={from} />
  return <FederationPage of={of.federation} catalogue={from.catalogue} />
}

function titleOf(of: PrintableRecord): string {
  if ('list' in of) return of.list
  if ('cartridge' in of) return of.cartridge.name
  if ('face' in of) return of.face.name
  return 'discipline' in of ? of.discipline.name : of.federation.name
}

/** Print, once all that goes on the page is loaded, and the page while it is printed. */
export function PrintRecord({ of }: { of: PrintableRecord }): ReactElement {
  const catalogue = useCatalogue()
  // 66 kB, gzip, that the other pages have no use for
  const needs = 'cartridge' in of || 'discipline' in of
  const cartridges = useCartridges(needs)
  const rules = useCartridgeRules(needs)
  const isOn = useOnPaper()
  const title = titleOf(of)
  const isThere = !needs || (cartridges && rules)
  const from = catalogue && isThere && { catalogue, cartridges: cartridges ?? [], rules: rules ?? [] }
  return (
    <>
      <PrintNow disabled={!from} />
      {isOn && from && (
        <PrintPage foot={title}>
          <Title order={1} size="h2">
            {title}
          </Title>
          <Page of={of} from={from} />
        </PrintPage>
      )}
    </>
  )
}
