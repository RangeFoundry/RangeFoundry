/** What goes on paper of the Library: a record with all that its page folds away or links to, and a list with every row. */
import { Box, Table, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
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
import { shownName } from '@rangefoundry/session-model'
import { usesOf } from '@rangefoundry/session-stats'
import type { ReactElement, ReactNode } from 'react'
import { useBook } from './book.tsx'
import { useCartridgeRules, useCartridges, useCatalogue, useCatalogueFailed, useTargetFaces } from './catalog.ts'
import type { OwnSession } from './OwnStats.tsx'
import { withoutLoads } from './print-load.tsx'
import { PrintNow, PrintPage, useOnPaper, usePaperTitle } from './print-page.tsx'
import { useSettings } from './settings.tsx'
import { needsHole, useDisciplinesOf } from './shot-disciplines.ts'
import { NoScreen } from './ui.tsx'

/** What was shot with a record or on it. */
interface Listed {
  /** The period and the filters in words; none of what was never used. */
  words: string | undefined
  /** The sessions left by them, newest first, each with its shots. */
  listed: readonly OwnSession[]
  /** Where the hits lie that no other page prints. */
  hits?: ReactElement | undefined
}

/** A weapon or ammunition of the user's own, with its facts. */
interface PrintableOwn extends Listed {
  own: { id: string; name: string }
  facts: ReactElement
  /** Whether all of them are loaded. */
  whole: boolean
}

export type PrintableRecord = CatalogueRecord | PrintableOwn

type CatalogueRecord =
  | { cartridge: Cartridge; shot: Listed }
  | { face: TargetFace; shot?: Listed | undefined }
  /** With what the user shot in it, on sheets of its own before the rules. */
  | { discipline: Discipline; results?: { title: string; pages: ReactElement } }
  | { federation: Federation }
  /** A list under its name: worked out only when it is printed, as it may have some thousand rows. */
  | { list: string; found: () => FoundRows }

/** On paper a name leads nowhere. */
const plain: RecordLink = (_, { name }) => name

/** A table; its heads, and over them its heading with the name of the record, stand again on each page. Nothing without rows. */
function Rows(props: {
  title?: { text: string; n?: number; of: string }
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
                  {title.text} {title.n !== undefined && `(${title.n})`}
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

/** Gives those of `disciplines` that the user has shot, also as a stage of another. */
function useShot(): (disciplines: readonly Discipline[]) => Discipline[] {
  const { file } = useBook()
  const shot = usesOf(file.sessions, useDisciplinesOf())
  return (disciplines) => disciplines.filter((d) => shot.has(d.id))
}

/** Disciplines by their federation, each with all its names in one cell. */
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
      title={{ text: title, of }}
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
  const shotOf = useShot()
  const of = (isAllowed: boolean) => fits.filter((f) => f.allowed === isAllowed).map((f) => f.discipline)
  const [allowed, open] = [of(true), of(false)]
  return (
    <>
      {cartridge.aliases && <Text>{t('cartridge.otherNames', { names: cartridge.aliases.join(', ') })}</Text>}
      <CartridgeSheets cartridge={cartridge} display={display} />
      <ByFederation
        title={`${t('cartridge.disciplinesShot')} · ${t('cartridge.allowed')}`}
        of={cartridge.name}
        disciplines={shotOf(allowed)}
        catalogue={catalogue}
      />
      <ByFederation
        title={`${t('cartridge.disciplinesShot')} · ${t('cartridge.check')}`}
        of={cartridge.name}
        disciplines={shotOf(open)}
        catalogue={catalogue}
        asks={(d) => openConditions(ruleOf.get(d.id), t).join(' · ')}
      />
      <Text mt="sm">
        {allowed.length > 0 && t('cartridge.allowedIn', { n: allowed.length })}{' '}
        {open.length > 0 && `${t('cartridge.check')} (${open.length}).`}
      </Text>
      <Text size="sm" mt="sm">
        {fits.length === 0 && t('cartridge.noDisciplines')} {t('cartridge.notJudged')} {t('setup.bookDecides')}
      </Text>
    </>
  )
}

function FacePage({ of: face, catalogue }: { of: TargetFace; catalogue: Catalogue }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const shotOf = useShot()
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
        <>
          <ByFederation
            title={t('cartridge.disciplinesShot')}
            of={face.name}
            disciplines={shotOf(on)}
            catalogue={catalogue}
          />
          <Text mt="sm">{t('cartridge.allowedIn', { n: on.length })}</Text>
        </>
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

/** Each session with the record `name`. */
function ListedSessions({ name, words, listed, hits }: Listed & { name: string }): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { language } = useSettings().display
  const n = listed.filter((s) => s.shots > 0).length
  return (
    <>
      {words && <Text>{words}</Text>}
      {words && listed.length === 0 && <Text>{t('stats.nothing')}</Text>}
      {hits}
      <Rows
        title={{ text: t('nav.sessions'), ...(n > 0 && { n }), of: name }}
        heads={[t('session.date'), t('setup.session'), t('stat.shots')]}
        numbers={[2]}
        rows={listed.map(({ session: s, shots }) => [
          dayText(s.date, language),
          [shownName(withoutLoads(file, s, t)), s.place].filter(Boolean).join(' · '),
          formatNumber(shots, 0, language),
        ])}
      />
    </>
  )
}

/** A weapon or ammunition: its facts, and each session with it. */
const OwnPage = ({ own, facts, ...shot }: Omit<PrintableOwn, 'whole'>): ReactElement => (
  <>
    <Box className="print-record">{facts}</Box>
    <ListedSessions name={own.name} {...shot} />
  </>
)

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

function Page({ of, from }: { of: CatalogueRecord; from: Loaded }): ReactElement {
  if ('list' in of) return <ListPage found={of.found()} />
  if ('cartridge' in of)
    return (
      <>
        <CartridgePage of={of.cartridge} from={from} />
        <ListedSessions name={of.cartridge.name} {...of.shot} />
      </>
    )
  if ('face' in of)
    return (
      <>
        <FacePage of={of.face} catalogue={from.catalogue} />
        {of.shot && <ListedSessions name={of.face.name} {...of.shot} />}
      </>
    )
  if ('discipline' in of) return <DisciplinePage of={of.discipline} from={from} />
  return <FederationPage of={of.federation} catalogue={from.catalogue} />
}

function titleOf(of: CatalogueRecord): string {
  if ('list' in of) return of.list
  if ('cartridge' in of) return of.cartridge.name
  if ('face' in of) return of.face.name
  return 'discipline' in of ? of.discipline.name : of.federation.name
}

/** Names the tab by what is on paper: the screen may have the title of a change, which may tell a load. */
function PaperTitle({ title }: { title: string }): null {
  usePaperTitle(title)
  return null
}

/** Print, once its `page` is loaded, `whole` or as far as it can be, or what stands `before` it alone where it cannot, and the page under its title while it is printed. */
function Printable(props: {
  title: string
  page: ReactElement | undefined
  whole?: boolean
  /** Printed first, under a title of its own; the page then starts a new sheet. */
  before?: { title: string; pages: ReactElement } | undefined
}): ReactElement {
  const { title, page, whole = true, before } = props
  const isOn = useOnPaper()
  const failed = useCatalogueFailed()
  const first = before?.title ?? title
  const isThere = page !== undefined || (before !== undefined && failed)
  return (
    <>
      <PrintNow disabled={!isThere || (!whole && !failed)} />
      {!isThere && <NoScreen />}
      {isOn && isThere && (
        <PrintPage foot={first} whole={whole}>
          <PaperTitle title={first} />
          {before?.pages}
          {page && (
            <Title order={1} size="h2" {...(before && { style: { breakBefore: 'page' } })}>
              {title}
            </Title>
          )}
          {page}
        </PrintPage>
      )}
    </>
  )
}

function OfCatalogue({ of }: { of: CatalogueRecord }): ReactElement {
  const { sessions } = useBook().file
  const catalogue = useCatalogue()
  // 66 kB, gzip, that the other pages have no use for
  const needs = 'cartridge' in of || 'discipline' in of
  const cartridges = useCartridges(needs || 'face' in of)
  const rules = useCartridgeRules(needs)
  const isThere = !needs || (cartridges && rules)
  const from = catalogue && isThere && { catalogue, cartridges: cartridges ?? [], rules: rules ?? [] }
  const groups = sessions.flatMap((s) => s.groups)
  const whole = !(from && 'face' in of && !cartridges && needsHole(groups, from.catalogue.disciplines, of.face.id))
  return (
    <Printable
      title={titleOf(of)}
      page={from ? <Page of={of} from={from} /> : undefined}
      whole={whole}
      before={'discipline' in of ? of.results : undefined}
    />
  )
}

export const PrintRecord = ({ of }: { of: PrintableRecord }): ReactElement =>
  'own' in of ? <Printable title={of.own.name} page={<OwnPage {...of} />} whole={of.whole} /> : <OfCatalogue of={of} />
