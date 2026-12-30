import { Box, NativeSelect, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { addEnglish, enCartridge } from '@rangefoundry/shotbook-texts'
import { greek } from '@rangefoundry/svg-drawings'
import { type Figure, recordFigures, type SpecValue } from '@rangefoundry/svg-drawings/cartridge'
import { type PointerEvent, type ReactElement, useMemo, useState } from 'react'
import { CartridgeDrawing, SimpleOutline } from './CartridgeDrawing.tsx'
import { drawable } from './cartridge-sheet.ts'
import { CountedHead, Fold } from './Fold.tsx'
import { type Display, shown, shownAngle, unbroken } from './format.ts'
import { useText } from './text.ts'

addEnglish(enCartridge)

/** The symbols of the sheets in reading order, head to bullet, and what each stands for; the lower case ones are a shotshell's. */
const meanings = {
  R1: 'cartridge.rimDiameter',
  g: 'cartridge.rimDiameter',
  R: 'cartridge.rimThickness',
  t: 'cartridge.rimThickness',
  E1: 'cartridge.grooveDiameter',
  e: 'cartridge.grooveWidth',
  delta: 'cartridge.grooveAngle',
  R3: 'cartridge.beltDiameter',
  E: 'cartridge.bodyStart',
  f: 'cartridge.chamferLength',
  beta: 'cartridge.chamferAngle',
  r0: 'cartridge.rimRadius',
  P1: 'cartridge.baseDiameter',
  d: 'cartridge.baseDiameter',
  P0: 'cartridge.taperDiameter',
  L0: 'cartridge.taperStart',
  P2: 'cartridge.shoulderDiameter',
  L1: 'cartridge.shoulderStart',
  l1: 'cartridge.shoulderStart',
  alpha: 'cartridge.shoulderAngle',
  S: 'cartridge.shoulderTip',
  r1: 'cartridge.shoulderRadius',
  L2: 'cartridge.neckStart',
  l2: 'cartridge.neckStart',
  H1: 'cartridge.neckDiameter',
  d2: 'cartridge.neckDiameter',
  r2: 'cartridge.neckRadius',
  H2: 'cartridge.mouthDiameter',
  h: 'cartridge.mouthDiameter',
  G1: 'cartridge.bulletDiameter',
  L3: 'cartridge.caseLength',
  l: 'cartridge.caseLength',
  L6: 'cartridge.overallLength',
} as const

/** What tells one cartridge from another: its rim, its base, its bullet and its lengths. */
const mainSymbols = new Set(['R1', 'g', 'P1', 'd', 'G1', 'L3', 'l', 'L6'])

const angles = new Set(['delta', 'beta', 'alpha'])

/** What the drawing had to leave out or work out, by the code of its note. */
const noteTexts = {
  grooveAngle: 'cartridge.noteGrooveAngle',
  grooveDerivedE: 'cartridge.noteGrooveWidth',
  chamferAngle: 'cartridge.noteChamfer',
} as const

const hasText = (code: string): code is keyof typeof noteTexts => Object.hasOwn(noteTexts, code)

interface Row {
  symbol: string
  meaning: (typeof meanings)[keyof typeof meanings]
  value: number
  /** No source gives it for this cartridge itself. */
  estimate: boolean
}

/** The values of a figure in reading order: those without a variant and those of its own. */
const rowsOf = (values: readonly SpecValue[], variant: string | undefined, estimates: readonly string[] = []): Row[] =>
  Object.entries(meanings).flatMap(([symbol, meaning]) => {
    const value = values.find((v) => v.symbol === symbol && (v.variant ?? variant) === variant)?.value
    return value === undefined ? [] : [{ symbol, meaning, value, estimate: estimates.includes(symbol) }]
  })

const symbolText = (symbol: string) => greek[symbol] ?? symbol

const valueText = ({ symbol, value, estimate }: Row, display: Display) => {
  const text = angles.has(symbol) ? shownAngle(value, display.language) : shown('length', display, value / 1000)
  return estimate ? `≈ ${text}` : text
}

function Values(props: {
  label?: string
  rows: readonly Row[]
  display: Display
  marked?: string | undefined
  onMark?: (symbol: string | undefined) => void
}): ReactElement {
  const t = useText()
  const { label = t('cartridge.dimensions'), rows, display, marked, onMark } = props
  // a finger leaves a row as soon as it lifts: only a mouse takes the mark along
  const leave = (e: PointerEvent) => e.pointerType === 'mouse' && onMark?.(undefined)
  return (
    <Table aria-label={label} verticalSpacing={6} onPointerLeave={leave}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th scope="col" colSpan={2}>
            {t('cartridge.dimension')}
          </Table.Th>
          <Table.Th scope="col" ta="right">
            {t('compare.value')}
          </Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rows.map((row) => (
          <Table.Tr
            key={row.symbol}
            bg={row.symbol === marked ? 'var(--mantine-color-default-hover)' : ''}
            onPointerEnter={() => onMark?.(row.symbol)}
          >
            <Table.Td w="3rem" fw={700}>
              {symbolText(row.symbol)}
            </Table.Td>
            <Table.Th scope="row" fw={400} style={{ hyphens: 'auto', overflowWrap: 'anywhere' }}>
              {t(row.meaning)}
            </Table.Th>
            <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
              {valueText(row, display)}
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** The drawing with what is marked in it and its notes. */
function Drawing(props: {
  cartridge: Cartridge
  figures: readonly Figure[]
  figure: Figure
  display: Display
  row?: Row | undefined
  /** None on paper. */
  onMark?: (symbol: string) => void
}): ReactElement {
  const t = useText()
  const { cartridge, figures, figure, display, row, onMark } = props
  const notes = figure.notes.filter((n) => n.flagNumber !== undefined && hasText(n.code))
  return (
    <Stack gap="xs">
      <CartridgeDrawing
        name={cartridge.name}
        figures={figures}
        figure={figure}
        display={display}
        marked={row?.symbol}
        onMark={onMark}
      />
      {onMark && (
        <Text size="sm" ta="center" fw={row && 700} aria-live="polite">
          {row
            ? `${symbolText(row.symbol)}: ${t(row.meaning)}, ${valueText(row, display)}`
            : t('cartridge.tapDimension')}
        </Text>
      )}
      <Text size="sm" c="dimmed">
        {t('cartridge.proportions', { unit: display.units.length.symbol })}
      </Text>
      {notes.map((n) => (
        <Text key={n.code} size="sm" c="dimmed">
          {`${n.flagNumber}: `}
          {hasText(n.code) && t(noteTexts[n.code])}
        </Text>
      ))}
    </Stack>
  )
}

/** The names of a pellet that belong to one language: the catalogue has them all, for its search. `other` is none of the app's. */
const namesIn: Readonly<Record<string, readonly string[]>> = {
  de: ['Luftgewehr', 'Luftpistole', 'LG', 'LP', 'Druckluft', 'Luftdruck'],
  en: ['air rifle', 'air pistol', 'pellets', 'air gun'],
  fr: ['carabine à air', 'pistolet à air', 'plomb'],
  es: ['carabina de aire', 'pistola de aire', 'balín'],
  it: ['aria compressa', 'piombino'],
  cs: ['vzduchová puška', 'vzduchová pistole', 'vzduchovka'],
  pl: ['karabin pneumatyczny', 'pistolet pneumatyczny', 'wiatrówka', 'śrut'],
  sv: ['luftgevär', 'luftvapen'],
  other: ['luftrifle', 'luchtgeweer', 'luchtpistool', 'ilmakivääri', 'ilmapistooli'],
}

/** What a cartridge is also called: in the language of the user or in every one, with the names in other languages folded below. */
export function OtherNames({ names }: { names: readonly string[] }): ReactElement {
  const t = useText()
  const foreign = new Set(Object.entries(namesIn).flatMap(([language, own]) => (language === t.language ? [] : own)))
  const [folded, own] = [names.filter((n) => foreign.has(n)), names.filter((n) => !foreign.has(n))]
  return (
    <Box c="dimmed" mb="md">
      {own.length > 0 && <Text>{t('cartridge.otherNames', { names: own.join(', ') })}</Text>}
      {folded.length > 0 && (
        <details>
          <Text component="summary" py={10} style={{ cursor: 'pointer' }}>
            {t('cartridge.moreNames', { n: folded.length })}
          </Text>
          <Text>{folded.join(', ')}</Text>
        </details>
      )}
    </Box>
  )
}

/** Why there is no technical drawing, with a simple outline where the lengths allow one. */
function Undrawn(props: { cartridge: Cartridge; closed: boolean; display: Display }): ReactElement {
  const t = useText()
  const { cartridge, closed, display } = props
  if (closed) return <Text>{t('cartridge.closedFront')}</Text>
  if (cartridge.kind === 'air' && cartridge.bulletDiameter)
    return (
      <Text>
        {unbroken(t('cartridge.pellet', { diameter: shown('length', display, cartridge.bulletDiameter.value / 1000) }))}
      </Text>
    )
  if (!cartridge.caseLength || !cartridge.bulletDiameter) return <Text>{t('cartridge.noDrawing')}</Text>
  return (
    <Stack gap="xs">
      <SimpleOutline cartridge={cartridge} />
      <Text size="sm" c="dimmed">
        {t('cartridge.simpleOutline')}
      </Text>
    </Stack>
  )
}

const fromTexts = {
  case: 'cartridge.fromCase',
  chamber: 'cartridge.fromChamber',
  figures: 'cartridge.fromFigures',
} as const

/** Where the dimensions of a cartridge that C.I.P. does not list come from, and which of them are estimates. */
function Origin({ cartridge }: { cartridge: Cartridge }): ReactElement | null {
  const t = useText()
  const { origin, kind, overallLength, sheet } = cartridge
  if (!origin) return sheet ? <Text mb="md">{t('cartridge.cip', { table: sheet.table })}</Text> : null
  const says = [
    t(`cartridge.${origin.by}`),
    origin.from && t(fromTexts[origin.from]),
    origin.estimates && t('cartridge.estimates'),
    !overallLength && kind !== 'shot' && t('cartridge.noOverallLength'),
  ]
  return <Text mb="md">{says.filter(Boolean).join(' ')}</Text>
}

/** The length most shells are sold in: 12/70, 16/70, 32/70 RUS. */
const usualLength = /\/70\b/

/** The figures of a cartridge whose front the drawing can show. */
function figuresOf(cartridge: Cartridge) {
  const spec = drawable(cartridge)
  const all = recordFigures(spec)
  const closed = cartridge.sheet?.closedFront === true || all.some((f) => f.notes.some((n) => n.code === 'closedFront'))
  return { spec, closed, figures: closed ? [] : all.filter((f) => f.drawn.some((d) => d.side === 'cartridge')) }
}

/** The one that is shown first. */
const usualOf = (figures: readonly Figure[]) => figures.find((f) => usualLength.test(f.variant ?? '')) ?? figures[0]

/** Every length a shell is sold in, with the values that are not the same in all. */
function Lengths({ lengths, display }: { lengths: readonly { name: string; rows: Row[] }[]; display: Display }) {
  const t = useText()
  const all = lengths.flatMap(({ rows }) => rows)
  const varied = [...Map.groupBy(all, (r) => r.symbol)].flatMap(([symbol, its]) =>
    its.length < lengths.length || its.some((r) => r.value !== its[0]?.value) ? [symbol] : [],
  )
  return (
    <Table mt="md">
      <Table.Thead>
        <Table.Tr>
          <Table.Th scope="col">{t('cartridge.caseLength')}</Table.Th>
          {varied.map((symbol) => (
            <Table.Th key={symbol} scope="col" ta="right">
              {symbolText(symbol)}
            </Table.Th>
          ))}
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {lengths.map(({ name, rows }) => (
          <Table.Tr key={name}>
            <Table.Th scope="row">{name}</Table.Th>
            {varied.map((symbol) => {
              const row = rows.find((r) => r.symbol === symbol)
              return (
                <Table.Td key={symbol} ta="right">
                  {row ? valueText(row, display) : '–'}
                </Table.Td>
              )
            })}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

/** A cartridge on paper: its drawing beside its values, and every length a shell is sold in, with nothing to choose or to tap. */
export function CartridgeSheets({ cartridge, display }: { cartridge: Cartridge; display: Display }): ReactElement {
  const { spec, figures } = figuresOf(cartridge)
  const figure = usualOf(figures)
  if (!figure) return <CartridgeRecord cartridge={cartridge} display={display} isWhole />
  const rows = (variant: string | undefined) => rowsOf(spec.values, variant, cartridge.origin?.estimates)
  const lengths = figures.map(({ variant }) => ({ name: variant ?? '', rows: rows(variant) }))
  return (
    <>
      <Origin cartridge={cartridge} />
      <section className="print-figure">
        {figure.variant && <Title order={2}>{figure.variant}</Title>}
        <Drawing {...{ cartridge, figures, figure, display }} />
        <div>
          <Values rows={rows(figure.variant)} display={display} />
          {lengths.length > 1 && <Lengths {...{ lengths, display }} />}
        </div>
      </section>
    </>
  )
}

/** A cartridge of the catalogue: its technical drawing beside the main values of its sheet, with all of them folded below, unless it `isWhole`; a dimension tapped or pointed at in one is marked in both. */
export function CartridgeRecord(props: { cartridge: Cartridge; display: Display; isWhole?: boolean }): ReactElement {
  const { cartridge, display, isWhole = false } = props
  const t = useText()
  const { spec, closed, figures } = useMemo(() => figuresOf(cartridge), [cartridge])
  const [variant, setVariant] = useState<string>()
  const [marked, setMarked] = useState<string>()
  const figure = figures.find((f) => f.variant === variant) ?? usualOf(figures)
  // a pellet has no C.I.P. sheet whose symbols could name its diameter
  const rows = cartridge.kind === 'air' ? [] : rowsOf(spec.values, figure?.variant, cartridge.origin?.estimates)
  const main = isWhole ? rows : rows.filter((r) => mainSymbols.has(r.symbol))
  const shared = { display, marked, onMark: setMarked }
  return (
    <>
      <Origin cartridge={cartridge} />
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg" mb="lg">
        <div>
          {figures.length > 1 && (
            <NativeSelect
              label={t('cartridge.caseLength')}
              data={figures.flatMap((f) => (f.variant === undefined ? [] : [f.variant]))}
              value={figure?.variant ?? ''}
              onChange={(e) => setVariant(e.currentTarget.value)}
              mb="xs"
            />
          )}
          {figure ? (
            <Drawing
              cartridge={cartridge}
              figures={figures}
              figure={figure}
              display={display}
              row={rows.find((r) => r.symbol === marked)}
              onMark={setMarked}
            />
          ) : (
            <Undrawn cartridge={cartridge} closed={closed} display={display} />
          )}
        </div>
        {rows.length > 0 && (
          <Stack gap="sm">
            {main.length > 0 && <Values rows={main} {...shared} />}
            {main.length < rows.length && (
              <Fold head={<CountedHead title={t('cartridge.allDimensions')} n={rows.length} />}>
                <Values label={t('cartridge.allDimensions')} rows={rows} {...shared} />
              </Fold>
            )}
          </Stack>
        )}
      </SimpleGrid>
    </>
  )
}
