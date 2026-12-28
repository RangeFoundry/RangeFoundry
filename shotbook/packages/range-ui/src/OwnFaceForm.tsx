/** The form for a target face of the user's own: its rings, its black and its sheet, drawn as they are typed. */
import { ActionIcon, Box, Button, Checkbox, Group, Stack, Text, TextInput } from '@mantine/core'
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import { equalRings, ownTargetFace } from '@rangefoundry/range-catalog'
import { type FaceSizes, maxFaceSize, maxNameLength, type OwnFace, type OwnRing } from '@rangefoundry/session-model'
import { addEnglish, enFace, type Translate } from '@rangefoundry/shotbook-texts'
import { type Si, si } from '@rangefoundry/units'
import { type FormEvent, type KeyboardEvent, type ReactElement, useState } from 'react'
import { rounded } from './Fields.tsx'
import { type Display, readNumber, twoReadings } from './format.ts'
import { TargetView } from './TargetView.tsx'
import { useText } from './text.ts'

addEnglish(enFace)

/** A size as typed, and in m where that is one: a stored size nobody touches stays as it was. */
interface Size {
  text: string
  m?: Si<'length'> | undefined
}

interface Row {
  key: number
  value: string
  size: Size
  white: boolean
}

/** The face as typed; `rows` from the innermost ring out, as people count them down from the ten. */
interface Draft {
  name: string
  rows: Row[]
  black: Size
  innerTen: Size
  width: Size
  height: Size
}

type SizeField = 'black' | 'innerTen' | 'width' | 'height'

/** What is wrong, by field; `sizes` once nothing is, whatever the name. */
interface Checked {
  errors: Readonly<Record<string, string>>
  sizes: FaceSizes | undefined
}

const freeKey = (rows: readonly Row[]): number => Math.max(-1, ...rows.map((r) => r.key)) + 1

const isBlank = (text: string) => text.trim() === ''

const sizeOf = (m: Si<'length'> | undefined, { units, language }: Display): Size =>
  m === undefined ? { text: '' } : { text: plainNumber(rounded(units.length.fromSi(m), 4), language), m }

const sizeFrom = (text: string, { units, language }: Display): Size => {
  const x = readNumber(text, language)
  return { text, m: x === undefined || x <= 0 ? undefined : si(units.length.toSi(x)) }
}

const draftOf = (face: OwnFace | undefined, d: Display): Draft => ({
  name: face?.name ?? '',
  rows: (face?.rings ?? []).toReversed().map((r, key) => ({
    key,
    value: plainNumber(r.value, d.language),
    size: sizeOf(r.diameter, d),
    white: r.white === true,
  })),
  black: sizeOf(face?.blackDiameter, d),
  innerTen: sizeOf(face?.innerTen, d),
  width: sizeOf(face?.paper?.width, d),
  height: sizeOf(face?.paper?.height, d),
})

/** Why `text` is no number above 0. */
function numberError(text: string, language: string, t: Translate): string | undefined {
  if (isBlank(text)) return t('field.missing')
  const x = readNumber(text, language)
  if (x === undefined) return twoReadings(text, language, t) ?? t('field.number')
  return x > 0 ? undefined : t('field.positive')
}

/** Why `size` is none a face can have. */
function sizeError({ text, m }: Size, { units, language }: Display, t: Translate): string | undefined {
  const error = numberError(text, language, t)
  if (error) return error
  // so small that it is 0 in m
  if (!m) return t('field.positive')
  const max = () => formatNumber(Math.floor(units.length.fromSi(maxFaceSize)), 0, language)
  return m > maxFaceSize ? t('field.atMost', { max: max() }) : undefined
}

/** The errors of `rows`, each ring against the one inside it. */
function ringErrors(rows: readonly Row[], display: Display, t: Translate): [string, string | undefined][] {
  const { language } = display
  return rows.flatMap(({ key, value, size }, i) => {
    const inside = rows[i - 1]
    const ring = inside?.value ?? ''
    // against nothing readable, nothing is wrong
    const isHigh = Number(readNumber(value, language)) >= Number(readNumber(ring, language))
    const isSmall = Number(size.m) <= Number(inside?.size.m)
    return [
      [`value${key}`, numberError(value, language, t) ?? (isHigh ? t('face.lower', { ring }) : undefined)],
      [`size${key}`, sizeError(size, display, t) ?? (isSmall ? t('face.larger', { ring }) : undefined)],
    ]
  })
}

/** The sizes of a draft, once all of them fit. */
function sizesOf({ rows, black, innerTen, width, height }: Draft, language: string): FaceSizes | undefined {
  if (!black.m) return undefined
  const blackDiameter = black.m
  const rings = rows.toReversed().flatMap(({ value, size, white }): OwnRing[] => {
    const x = readNumber(value, language)
    if (x === undefined || !size.m) return []
    return [{ value: x, diameter: size.m, ...(white && size.m < blackDiameter && { white }) }]
  })
  return {
    rings,
    ...(innerTen.m && { innerTen: innerTen.m }),
    blackDiameter,
    ...(width.m && height.m && { paper: { width: width.m, height: height.m } }),
  }
}

/** What a face may have, but is more likely a slip, by field. */
function hintsOf({ rows, black, width, height }: Draft, t: Translate): Partial<Record<SizeField, string | undefined>> {
  const outermost = rows.at(-1)
  const ring = outermost?.value ?? ''
  // against no size, nothing is a slip
  const size = Number(outermost?.size.m)
  const beside = ({ m }: Size) => (Number(m) < size ? t('face.sheetInside', { ring }) : undefined)
  return {
    black: Number(black.m) > 2 * size ? t('face.blackWide', { ring }) : undefined,
    width: beside(width),
    height: beside(height),
  }
}

function check(draft: Draft, display: Display, t: Translate): Checked {
  const { rows, black, innerTen, width, height } = draft
  const [innermost] = rows
  const isInside = !innerTen.m || !innermost?.size.m || innerTen.m < innermost.size.m
  // a field that may stay empty, but not beside a filled `other`
  const optional = (size: Size, other = size) =>
    isBlank(size.text) && isBlank(other.text) ? undefined : sizeError(size, display, t)
  const holdsBlack = ({ m }: Size) => (Number(m) < Number(black.m) ? t('face.sheetSmall') : undefined)
  const found: [string, string | undefined][] = [
    ...ringErrors(rows, display, t),
    ['black', sizeError(black, display, t)],
    ['innerTen', optional(innerTen) ?? (isInside ? undefined : t('face.smaller', { ring: innermost?.value ?? '' }))],
    ['width', optional(width, height) ?? holdsBlack(width)],
    ['height', optional(height, width) ?? holdsBlack(height)],
    ['rings', innermost ? undefined : t('face.noRings')],
  ]
  const errors = Object.fromEntries(found.filter((e): e is [string, string] => e[1] !== undefined))
  return { errors, sizes: Object.keys(errors).length === 0 ? sizesOf(draft, display.language) : undefined }
}

/** Rings in equal steps, folded at first unless `open`: from the diameter of the ten, what each further ring adds to it, and the lowest ring. */
function EqualSteps(props: {
  display: Display
  /** As the form opens. */
  open: boolean
  onTyped: () => void
  onFill: (rings: [value: string, size: Size][]) => void
}) {
  const { display, open, onTyped, onFill } = props
  const t = useText()
  const { language, units } = display
  // the rings it fills in do not fold it
  const [opened] = useState(open)
  const [typed, setTyped] = useState({ ten: '', step: '', lowest: '1' })
  const [ten, step, lowest] = [typed.ten, typed.step, typed.lowest].map((text) => readNumber(text, language))
  const isRing = lowest !== undefined && Number.isInteger(lowest) && lowest >= 1 && lowest <= 10
  const fill = () => {
    if (!ten || !step || ten <= 0 || step <= 0 || !isRing) return
    const rings = equalRings(ten, step, lowest).toReversed()
    onFill(
      rings.map((r) => [
        plainNumber(r.value, language),
        sizeFrom(plainNumber(rounded(r.diameter, 4), language), display),
      ]),
    )
  }
  const field = (key: keyof typeof typed, label: string, error: string | undefined) => (
    <TextInput
      label={label}
      value={typed[key]}
      inputMode={key === 'lowest' ? 'numeric' : 'decimal'}
      autoComplete="off"
      error={!isBlank(typed[key]) && error}
      onChange={(e) => {
        setTyped({ ...typed, [key]: e.currentTarget.value })
        onTyped()
      }}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== 'Enter') return
        // it fills in the rings and does not save the face
        e.preventDefault()
        fill()
      }}
    />
  )
  const { symbol } = units.length
  return (
    <Box component="details" open={opened} px="sm" bd="1px solid var(--mantine-color-default-border)" bdrs="md">
      <Text component="summary" fw={500} py={10} style={{ cursor: 'pointer' }}>
        {t('face.equalSteps')}
      </Text>
      <Stack gap="xs" pb="sm">
        {field('ten', `${t('face.ten')} (${symbol})`, numberError(typed.ten, language, t))}
        {field('step', `${t('face.step')} (${symbol})`, numberError(typed.step, language, t))}
        {field('lowest', t('face.lowest'), isRing ? undefined : t('field.range', { min: 1, max: 10 }))}
        <Button
          className="words-wrap"
          variant="default"
          onClick={fill}
          disabled={!((ten ?? 0) > 0 && (step ?? 0) > 0 && isRing)}
        >
          {t('face.fill')}
        </Button>
      </Stack>
    </Box>
  )
}

/** One ring: its value, its diameter, whether it is white in the black, and a button that takes it away. */
function RingRow(props: {
  row: Row
  /** Its place in the list, from 1. */
  n: number
  unit: string
  inBlack: boolean
  errorOf: ErrorOf
  onChange: (change: { value?: string; size?: string; white?: boolean }) => void
  onRemove: () => void
}): ReactElement {
  const { row, n, unit, inBlack, errorOf, onChange, onRemove } = props
  const t = useText()
  const ring = row.value
  return (
    // on a small phone and with large text the box and the button go below the fields
    <Group component="li" gap="xs" align="flex-start">
      <TextInput
        w="4rem"
        flex="none"
        aria-label={t('face.ringInRow', { n })}
        inputMode="decimal"
        autoComplete="off"
        value={row.value}
        error={errorOf(`value${row.key}`, row.value)}
        onChange={(e) => onChange({ value: e.currentTarget.value })}
      />
      <TextInput
        flex="1 1 4.5rem"
        aria-label={`${t('face.diameterOf', { ring })} (${unit})`}
        inputMode="decimal"
        autoComplete="off"
        value={row.size.text}
        error={errorOf(`size${row.key}`, row.size.text)}
        onChange={(e) => onChange({ size: e.currentTarget.value })}
      />
      <Group gap="xs" wrap="nowrap" align="flex-start" ml="auto" miw={0}>
        <Box w="5.5rem" miw={0} pt={10}>
          {inBlack && (
            <Checkbox
              label={t('face.white')}
              aria-label={t('face.whiteRing', { ring })}
              checked={row.white}
              onChange={(e) => onChange({ white: e.currentTarget.checked })}
            />
          )}
        </Box>
        <ActionIcon
          variant="subtle"
          color="gray"
          size={44}
          aria-label={t('face.removeRing', { ring })}
          onClick={onRemove}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </ActionIcon>
      </Group>
    </Group>
  )
}

type ErrorOf = (field: string, text: string) => string | undefined

/** The face as it is typed, with what is wrong in it. */
function useDraft(face: OwnFace | undefined, display: Display, onTyped: () => void) {
  const t = useText()
  const [draft, setDraft] = useState(() => draftOf(face, display))
  // the last sizes that fit: the drawing does not go with each digit that is not yet a size
  const [drawn, setDrawn] = useState<FaceSizes | undefined>(face)
  // a field left empty is no error before the user is done
  const [tried, setTried] = useState(false)
  const { errors, sizes } = check(draft, display, t)
  const errorOf: ErrorOf = (field, text) => {
    if (field === 'name') return tried && isBlank(text) ? t('field.missing') : undefined
    return tried || !isBlank(text) ? errors[field] : undefined
  }
  const change = (part: Partial<Draft>) => {
    const next = { ...draft, ...part }
    setDraft(next)
    onTyped()
    const now = check(next, display, t).sizes
    if (now) setDrawn(now)
  }
  return { draft, change, sizes, drawn, errorOf, setTried }
}

/** The rings, the innermost first, with a button for one more outside. */
function Rings(props: {
  rows: readonly Row[]
  black: Size
  display: Display
  errorOf: ErrorOf
  onChange: (rows: Row[]) => void
}): ReactElement {
  const { rows, black, display, errorOf, onChange } = props
  const { language } = display
  const t = useText()
  const unit = display.units.length.symbol
  const noRings = errorOf('rings', '')
  const add = () => {
    const last = rows.at(-1)
    const x = last ? readNumber(last.value, language) : 11
    const value = x === undefined || x <= 1 ? '' : plainNumber(x - 1, language)
    onChange([...rows, { key: freeKey(rows), value, size: { text: '' }, white: false }])
  }
  return (
    <Box role="group" aria-label={t('library.rings')}>
      {rows.length > 0 && (
        <Group gap="xs" mb={4} aria-hidden="true">
          <Text size="sm" fw={500} w="4rem">
            {t('face.ring')}
          </Text>
          <Text size="sm" fw={500}>{`${t('face.diameter')} (${unit})`}</Text>
        </Group>
      )}
      <Stack component="ul" gap="xs" p={0} m={0} style={{ listStyle: 'none' }}>
        {rows.map((row, i) => (
          <RingRow
            key={row.key}
            row={row}
            n={i + 1}
            unit={unit}
            inBlack={!!row.size.m && !!black.m && row.size.m < black.m}
            errorOf={errorOf}
            onChange={({ size = row.size.text, ...rest }) => {
              const next = { ...row, ...rest, size: size === row.size.text ? row.size : sizeFrom(size, display) }
              onChange(rows.map((r) => (r === row ? next : r)))
            }}
            onRemove={() => onChange(rows.filter((r) => r !== row))}
          />
        ))}
      </Stack>
      {noRings && (
        <Text size="sm" c="red" role="alert">
          {noRings}
        </Text>
      )}
      <Button className="words-wrap" variant="default" mt="xs" onClick={add}>
        {t('face.addRing')}
      </Button>
    </Box>
  )
}

/** Scrolls what gets the focus clear of the drawing: WebKit keeps no scroll margin by itself. */
function keepFocusClear(form: HTMLFormElement | null): void {
  form?.addEventListener('focusin', () => form.querySelector(':focus-visible')?.scrollIntoView({ block: 'nearest' }))
}

/** Enters a face, or changes `face`; `onSave` gets it once every size fits, `onTyped` is told of each change before. */
export function OwnFaceForm(props: {
  face?: OwnFace | undefined
  display: Display
  onTyped?: () => void
  onSave: (face: Omit<OwnFace, 'id' | 'retired'>) => void
}): ReactElement {
  const { face, display, onTyped = () => {}, onSave } = props
  const t = useText()
  const { draft, change, sizes, drawn, errorOf, setTried } = useDraft(face, display, onTyped)
  const { name, rows, black } = draft
  const fill = (rings: [string, Size][]) => {
    const first = freeKey(rows)
    const isWhite = (value: string) => rows.some((r) => r.value === value && r.white)
    change({ rows: rings.map(([value, size], i) => ({ key: first + i, value, size, white: isWhite(value) })) })
  }
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (sizes && !isBlank(name)) return onSave({ name: name.trim(), ...sizes })
    setTried(true)
    const form = e.currentTarget
    // once the errors are drawn
    setTimeout(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  }
  const hints = hintsOf(draft, t)
  const sizeField = (key: SizeField, label: string) => (
    <TextInput
      label={`${label} (${display.units.length.symbol})`}
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      description={!errorOf(key, draft[key].text) && hints[key]}
      inputMode="decimal"
      autoComplete="off"
      value={draft[key].text}
      error={errorOf(key, draft[key].text)}
      onChange={(e) => change({ [key]: sizeFrom(e.currentTarget.value, display) })}
    />
  )
  return (
    <form noValidate ref={keepFocusClear} onSubmit={save}>
      <div className="own-face-form">
        <div className="own-face-drawing">
          <TargetView
            label={t('library.faceNamed', { name })}
            display={display}
            mode="view"
            face={drawn && ownTargetFace({ id: '', name, ...drawn })}
          />
        </div>
        <Stack gap="sm">
          {face && <Text size="sm">{t('face.edit.note')}</Text>}
          <TextInput
            label={t('session.name')}
            value={name}
            maxLength={maxNameLength}
            autoComplete="off"
            error={errorOf('name', name)}
            onChange={(e) => change({ name: e.currentTarget.value })}
          />
          <EqualSteps display={display} open={rows.length === 0} onTyped={onTyped} onFill={fill} />
          {sizeField('black', t('face.blackSize'))}
          <Rings
            rows={rows}
            black={black}
            display={display}
            errorOf={errorOf}
            onChange={(next) => change({ rows: next })}
          />
          {sizeField('innerTen', t('face.innerTenSize'))}
          <Group gap="xs" align="flex-start">
            <Box flex="1 1 8rem">{sizeField('width', t('face.sheetWidth'))}</Box>
            <Box flex="1 1 8rem">{sizeField('height', t('face.sheetHeight'))}</Box>
          </Group>
        </Stack>
      </div>
      <Group className="sheet-foot" mt="sm" grow>
        <Button className="words-wrap" type="submit">
          {t('face.save')}
        </Button>
      </Group>
    </form>
  )
}
