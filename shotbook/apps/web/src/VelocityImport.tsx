/** Adds the velocities of a chronograph export or a pasted column to a group; what the text does not tell is asked, never guessed. */
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Group as MantineGroup,
  NativeSelect,
  Radio,
  Stack,
  Text,
  Textarea,
} from '@mantine/core'
import { plainNumber, unitsOf } from '@rangefoundry/locale-format'
import { Sheet, useText, VelocityStats } from '@rangefoundry/range-ui'
import type { Group, Reading } from '@rangefoundry/session-model'
import { groupStats } from '@rangefoundry/session-stats'
import { addEnglish, enImport, type Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import {
  alreadyHeld,
  type ColumnReading,
  type DecimalMark,
  type GapUse,
  isLikelyVelocity,
  openVelocityFile,
  readColumn,
  readVelocityText,
  type VelocityColumn,
  type VelocityString,
  type VelocityText,
  VelocityTextError,
  type VelocityUnit,
} from '@rangefoundry/velocity-import'
import { type ReactElement, type ReactNode, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pickWithInput } from './file-io.ts'
import { useSettings } from './settings.tsx'
import { Confirm, wrapping } from './ui.tsx'

addEnglish(enImport)

/** The statistics of `velocities` alone. */
const statsOf = (velocities: Reading[]) =>
  groupStats({ id: 'import', name: '', aim: { x: si(0), y: si(0) }, shots: [], velocities })

/** How many velocities the group has already, so that a string is not counted twice. */
function AlreadyThere({ group }: { group: Group }): ReactElement | null {
  const t = useText()
  const there = group.velocities?.length ?? 0
  if (there === 0) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      <Text size="sm">{t('import.there', { velocities: t('count.velocities', { n: there }) })}</Text>
    </Alert>
  )
}

/** The words of a choice are as high as a finger needs. */
const tall = { body: { alignItems: 'center' }, label: { paddingBlock: 10 } }

/** Two or more choices side by side; none is chosen while `value` is undefined. */
function Choice<T extends string>(props: {
  label: string
  description?: string | undefined
  value: T | undefined
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}): ReactElement {
  return (
    <Radio.Group
      label={props.label}
      description={props.description}
      value={props.value ?? ''}
      onChange={(v) => {
        const option = props.options.find(([value]) => value === v)
        if (option) props.onChange(option[0])
      }}
    >
      <MantineGroup gap="lg">
        {props.options.map(([value, label]) => (
          <Radio key={value} value={value} label={label} size="md" styles={tall} />
        ))}
      </MantineGroup>
    </Radio.Group>
  )
}

interface PreviewProps {
  string: VelocityString
  leftOut: readonly string[]
  group: Group
  onAdd: (velocities: Reading[]) => void
  /** Where the button goes: below the part that scrolls, so that it covers nothing. */
  footer: HTMLElement | null
}

/** A line of the preview: its value in the unit of the text. */
interface Line {
  i: number
  shot: string
  /** The line as it stands in the text. */
  text: string
  value: number
  /** It may be a summary: added only when the user ticks it. */
  doubtful: boolean
  /** The text marks it as a cold bore shot. */
  coldBore: boolean
  /** The group holds it already. */
  held: boolean
}

/** Above the button: how many of the `lines` the group holds, which are not ticked for that. */
function Doubled({ there, lines }: { there: number; lines: number }): ReactElement | null {
  const t = useText()
  if (there === 0) return null
  return (
    <Text size="sm" fw={700} mb="xs" role="status">
      {there === lines ? t('import.allThere') : t('import.someThere', { n: there, added: lines })}
    </Text>
  )
}

/** Says why nothing would be added where that is up to the ticks. */
function TickFirst({ lines, isOn }: { lines: readonly Line[]; isOn: (line: Line) => boolean }): ReactElement | null {
  const t = useText()
  if (lines.every((l) => l.held) || lines.some(isOn)) return null
  return (
    <Text size="sm" role="status">
      {t('import.tickFirst')}
    </Text>
  )
}

const unitNames = [
  ['m/s', 'm/s'],
  ['ft/s', 'ft/s'],
] as const

/** The longest line shown whole. */
const maxShown = 200

/** The line of the text where it holds more than the number, so that a wrong reading is visible, a doubt about the value, and whether the group holds it. */
function lineNote(
  { text, value, doubtful, held }: Line,
  unit: VelocityUnit | undefined,
  t: Translate,
): string | undefined {
  const unlikely = unit ? t('import.unlikelyIn', { unit }) : t('import.unlikely')
  const line = text.length > maxShown ? `${text.slice(0, maxShown)}…` : text
  const notes = [
    held ? t('import.already') : '',
    doubtful ? t('import.maybeSummary') : '',
    isLikelyVelocity(value, unit) ? '' : unlikely,
    text === String(value) ? '' : t('import.line', { text: line }),
  ]
  return notes.filter(Boolean).join('. ') || undefined
}

/** Each velocity with a tick, and the shots without one. */
function Lines(props: {
  lines: readonly Line[]
  unit: VelocityUnit | undefined
  isOn: (line: Line) => boolean
  onSwitch: (line: Line) => void
  unread: readonly string[]
}): ReactElement {
  const { lines, unit, isOn, onSwitch, unread } = props
  const t = useText()
  const { display } = useSettings()
  return (
    <Stack gap={0} component="fieldset" style={{ border: 0, padding: 0, margin: 0 }}>
      <Text component="legend" size="sm" fw={500}>
        {t('import.toAdd')}
      </Text>
      {lines.map((line) => (
        <Checkbox
          key={line.i}
          size="md"
          py={8}
          label={`${line.shot}: ${plainNumber(line.value, display.language)} ${unit ?? ''}`}
          description={lineNote(line, unit, t)}
          styles={{ description: { overflowWrap: 'anywhere' } }}
          checked={isOn(line)}
          onChange={() => onSwitch(line)}
        />
      ))}
      {unread.length > 0 && <Text size="sm">{t('import.unread', { n: unread.length, shots: unread.join(', ') })}</Text>}
    </Stack>
  )
}

/** What the text does not tell and the user has not chosen yet, else that nothing is ticked. */
function Missing({
  column,
  mark,
  unit,
  ...ticks
}: Record<'column' | 'mark' | 'unit', unknown> & Parameters<typeof TickFirst>[0]): ReactElement | null {
  const t = useText()
  const missing = [
    ...(column ? [] : [t('import.missing.column')]),
    ...(mark ? [] : [t('import.missing.mark')]),
    ...(unit ? [] : [t('import.missing.unit')]),
  ]
  return missing.length === 0 ? (
    <TickFirst {...ticks} />
  ) : (
    <Text size="sm" role="status">
      {t('import.missing', { what: t.list(missing) })}
    </Text>
  )
}

/** Offers to take over the cold bore marks of the text; off until the user ticks it. */
function ColdBore(props: { shots: readonly string[]; on: boolean; onSwitch: (on: boolean) => void }): ReactElement {
  const t = useText()
  return (
    <Checkbox
      size="md"
      py={8}
      label={t('import.coldBore', { n: props.shots.length, shots: props.shots.join(', ') })}
      description={t('import.coldBoreWhy')}
      checked={props.on}
      onChange={(e) => props.onSwitch(e.currentTarget.checked)}
    />
  )
}

/** The statistics of what would be added, in the unit of the text, to compare with the device. */
function Check({ added, unit }: { added: Reading[]; unit: VelocityUnit }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const stats = statsOf(added)
  return (
    <div>
      <Text size="sm" c="dimmed">
        {t('import.compare')}
      </Text>
      <VelocityStats
        stats={stats}
        // a decimal, as the device shows it: a wrong column is easier to see
        display={{ ...display, units: { ...display.units, velocity: { ...unitsOf.velocity[unit], decimals: 1 } } }}
      />
      {stats.velocity?.standardDeviation !== undefined && (
        <Text size="sm" c="dimmed">
          {t('import.sdNote')}
        </Text>
      )}
    </div>
  )
}

/** The choices for one string, with what the text suggests until the user chooses. */
function useChoices(string: VelocityString, group: Group) {
  const [index, setIndex] = useState(string.suggested)
  const [pickedUnit, setUnit] = useState<VelocityUnit>()
  const [pickedMark, setMark] = useState<DecimalMark>()
  // the ticks set by hand; the others follow what is a likely velocity of a shot and not in the group yet
  const [ticks, setTicks] = useState<ReadonlyMap<number, boolean>>(new Map())
  const [coldBore, setColdBore] = useState(false)
  const column = string.columns.find((c) => c.index === index)
  const reading = useMemo(() => readColumn(string.rows, index ?? -1, column?.unit), [string, index, column])
  const unit = pickedUnit ?? column?.unit
  const mark = pickedMark ?? reading.mark
  const read = string.rows.flatMap(({ shot, line, doubtful = false, coldBore: cold = false }, i) => {
    const value = mark && reading.values[mark][i]
    return value === undefined ? [] : [{ i, shot, text: line.trim(), value, doubtful, coldBore: cold }]
  })
  // shots first: a summary with the same value must not take the place of one
  const shotsFirst = read.toSorted((a, b) => Number(a.doubtful) - Number(b.doubtful))
  const holds =
    unit &&
    alreadyHeld(
      group,
      shotsFirst.map((l) => unitsOf.velocity[unit].toSi(l.value)),
    )
  const held = new Set(shotsFirst.filter((_, at) => holds?.[at]).map((l) => l.i))
  const lines = read.map((l): Line => ({ ...l, held: held.has(l.i) }))
  const isOn = (l: Line) =>
    l.value > 0 && (ticks.get(l.i) ?? (isLikelyVelocity(l.value, unit) && !l.held && !l.doubtful))
  const withValue = new Set(read.map((l) => l.i))
  return {
    column,
    reading,
    unit,
    mark,
    lines,
    // a mark that reads no number at all is no choice
    asksMark:
      !reading.same &&
      (reading.mark === undefined || Object.values(reading.values).every((xs) => xs.some((x) => x !== undefined))),
    unread: mark ? string.rows.flatMap((r, i) => (withValue.has(i) ? [] : [r.shot])) : [],
    isOn,
    coldBore,
    setColdBore,
    added: lines.flatMap((l): Reading[] =>
      unit && isOn(l)
        ? [
            {
              velocity: si(unitsOf.velocity[unit].toSi(l.value)),
              ...(coldBore && l.coldBore && { coldBore }),
            },
          ]
        : [],
    ),
    setUnit,
    setMark: (m: DecimalMark) => {
      setMark(m)
      setTicks(new Map())
    },
    setColumn: (value: string) => {
      setIndex(Number(value))
      setMark(undefined)
      setTicks(new Map())
    },
    onSwitch: (line: Line) => setTicks((t) => new Map(t).set(line.i, !isOn(line))),
  }
}

/** What the text says about the unit. */
function unitText(column: VelocityColumn | undefined, t: Translate): string {
  if (column?.conflict === 'heading') return t('import.unitConflict')
  return column?.unit ? t('import.unitStated', { unit: column.unit }) : t('import.unitUnknown')
}

/** One string: its column, unit and decimal mark, each velocity with a tick, and what would be added. */
function Preview({ string, leftOut, group, onAdd, footer }: PreviewProps): ReactElement {
  const t = useText()
  const c = useChoices(string, group)
  // one unit for the column would make some of its values wrong
  const mixed = c.column?.conflict === 'cells'
  const cold = c.lines.filter((l) => l.coldBore && c.isOn(l)).map((l) => l.shot)
  const ready = !mixed && c.column !== undefined && c.mark !== undefined && c.added.length > 0
  return (
    <Stack gap="sm">
      <NativeSelect
        label={t('import.column')}
        value={c.column ? String(c.column.index) : ''}
        onChange={(e) => c.setColumn(e.currentTarget.value)}
        data={[
          ...(c.column ? [] : [{ value: '', label: t('import.chooseColumn'), disabled: true }]),
          ...string.columns.map(({ index, name }) => ({
            value: String(index),
            label: `${name ?? t('import.columnNumber', { n: index + 1 })}: ${string.rows[0]?.cells[index] ?? ''}`,
          })),
        ]}
      />
      {c.asksMark && (
        <Choice
          label={t('import.markLabel')}
          description={markText(string, c.column?.index, c.reading, t)}
          value={c.mark}
          options={[
            ['.', t('import.point')],
            [',', t('import.comma')],
          ]}
          onChange={c.setMark}
        />
      )}
      <Choice
        label={t('import.unit')}
        description={unitText(c.column, t)}
        value={c.unit}
        options={unitNames}
        onChange={c.setUnit}
      />
      <Lines lines={c.lines} unit={c.unit} isOn={c.isOn} onSwitch={c.onSwitch} unread={c.unread} />
      {cold.length > 0 && <ColdBore shots={cold} on={c.coldBore} onSwitch={c.setColdBore} />}
      {c.unit && c.added.length > 0 && <Check added={c.added} unit={c.unit} />}
      <AlreadyThere group={group} />
      {leftOut.length > 0 && <LeftOut lines={leftOut} />}
      <Text size="sm" c="dimmed">
        {t('import.notRead')}
      </Text>
      {footer &&
        createPortal(
          <>
            {mixed ? (
              <Text size="sm" c="red" role="alert">
                {t('import.unitMixed')}
              </Text>
            ) : (
              <Missing column={c.column} mark={c.mark} unit={c.unit} lines={c.lines} isOn={c.isOn} />
            )}
            <Doubled there={c.lines.filter((l) => l.held).length} lines={c.lines.length} />
            <Button {...wrapping} mih={52} fz="lg" fullWidth disabled={!ready} onClick={() => onAdd(c.added)}>
              {t('import.add', { n: c.added.length })}
            </Button>
          </>,
          footer,
        )}
    </Stack>
  )
}

/** What the first number that depends on the mark is with each: "2,812 is 2812 with a decimal point, 2.812 with a decimal comma." */
function markText(string: VelocityString, column: number | undefined, { values }: ColumnReading, t: Translate): string {
  const at = values['.'].findIndex((x, i) => x !== values[','][i])
  const shown = (x: number | undefined) => (x === undefined ? t('import.noNumber') : plainNumber(x, t.language))
  const text = string.rows[at]?.cells[column ?? -1] ?? ''
  return t('import.markText', { text, point: shown(values['.'][at]), comma: shown(values[','][at]) })
}

/** The lines that hold no velocity, for the user to see that nothing went missing. */
function LeftOut({ lines }: { lines: readonly string[] }): ReactElement {
  const t = useText()
  return (
    <details>
      <summary style={{ padding: '12px 0', cursor: 'pointer' }}>{t('import.leftOut', { n: lines.length })}</summary>
      {/* a wrong file can have thousands */}
      <Text size="xs" c="dimmed" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {lines
          .slice(0, 100)
          .map((l) => l.slice(0, 200))
          .join('\n')}
        {lines.length > 100 && `\n${t('import.moreLines', { n: lines.length - 100 })}`}
      </Text>
    </details>
  )
}

const problemText = (what: 'import.textUnread' | 'import.fileUnread', e: unknown, t: Translate) =>
  e instanceof VelocityTextError ? e.problems.map(t.message).join('\n') : t(what, { error: String(e) })

/** `text` read, or why it cannot be; `gap` answers its question. */
function parsed(text: string, gap: GapUse | undefined, t: Translate): { read?: VelocityText; problem?: string } {
  if (text.trim() === '') return {}
  try {
    return { read: readVelocityText(text, gap) }
  } catch (e) {
    return { problem: problemText('import.textUnread', e, t) }
  }
}

/** Asks what the comma, or the space, of a line such as "1,812" does. */
function GapQuestion(props: {
  line: string
  value: GapUse | undefined
  onChange: (value: GapUse) => void
}): ReactElement {
  const t = useText()
  const [shot = '', rest = ''] = props.line.split(/[, ]+(.*)/)
  return (
    <Choice
      label={t('import.question', { line: props.line })}
      description={t('import.bothWays')}
      value={props.value}
      options={[
        ['cells', t('import.asShot', { shot, velocity: rest })],
        ['number', t('import.oneNumber')],
      ]}
      onChange={props.onChange}
    />
  )
}

/** Content that scrolls over a footer, which stays in view and covers nothing. */
function AboveFooter(props: { children: ReactNode; footer: (element: HTMLElement | null) => void }): ReactElement {
  return (
    // as tall as a sheet can be, also above a phone's keyboard, less its head and padding
    <Stack gap="xs" mah="calc(var(--view-height, 100dvh) * 0.92 - 5rem - env(safe-area-inset-bottom, 0px))">
      <Box flex={1} mih={0} style={{ overflowY: 'auto' }}>
        <Stack gap="sm">{props.children}</Stack>
      </Box>
      <Box ref={props.footer} />
    </Stack>
  )
}

/** The text, from a file or pasted, then the string to take from it. */
function ImportForm(
  props: Pick<PreviewProps, 'group' | 'onAdd'> & { text: string; setText: (text: string) => void },
): ReactElement {
  const { group, onAdd, text, setText } = props
  const t = useText()
  const [fileProblem, setFileProblem] = useState<string>()
  const [picked, setPicked] = useState(0)
  const [gap, setGap] = useState<GapUse>()
  const [footer, setFooter] = useState<HTMLElement | null>(null)
  const { read, problem = fileProblem } = useMemo(() => parsed(text, gap, t), [text, gap, t])
  const string = read?.strings[picked]
  const take = (value: string, why?: string) => {
    setText(value)
    setFileProblem(why)
    setGap(undefined)
    setPicked(0)
  }
  const open = async () => {
    const file = await pickWithInput()
    if (!file) return
    try {
      take(await openVelocityFile(file))
    } catch (e) {
      take('', problemText('import.fileUnread', e, t))
    }
  }
  return (
    <AboveFooter footer={setFooter}>
      <Text size="sm">{t('import.intro')}</Text>
      <Button variant="default" onClick={() => void open()} data-autofocus>
        {t('import.open')}
      </Button>
      <Textarea
        label={t('import.paste')}
        rows={4}
        value={text}
        onChange={(e) => take(e.currentTarget.value)}
        styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
      />
      {problem && (
        <Text c="red" role="alert">
          {problem}
        </Text>
      )}
      {read?.question !== undefined && (
        <GapQuestion
          line={read.question}
          value={gap}
          onChange={(value) => {
            setGap(value)
            setPicked(0)
          }}
        />
      )}
      {read && read.strings.length > 1 && (
        <NativeSelect
          label={t('import.strings', { n: read.strings.length })}
          value={String(picked)}
          onChange={(e) => setPicked(Number(e.currentTarget.value))}
          data={read.strings.map((s, i) => ({
            value: String(i),
            label: `${i + 1}: ${s.name ? `${s.name}, ` : ''}${t('count.velocities', { n: s.rows.length })}`,
          }))}
        />
      )}
      {read && string && (
        // a key: another string or text starts with its own suggestions
        <Preview
          key={`${picked} ${gap} ${text}`}
          string={string}
          leftOut={read.leftOut}
          group={group}
          onAdd={onAdd}
          footer={footer}
        />
      )}
    </AboveFooter>
  )
}

/** A button that opens the import in a sheet; `onAdd` gets the velocities the user confirmed, and a way to put the focus on the button. */
export function VelocityImport(props: {
  group: Group
  onAdd: (velocities: Reading[], focus: () => void) => void
}): ReactElement {
  const { group, onAdd } = props
  const t = useText()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [asking, setAsking] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const close = () => {
    setOpen(false)
    setText('')
  }
  return (
    <>
      <Button ref={button} variant="default" onClick={() => setOpen(true)}>
        {t('import.action')}
      </Button>
      <Sheet
        title={t('import.title')}
        opened={open}
        onClose={() => (text.trim() === '' ? close() : setAsking(true))}
        closeOnEscape={!asking}
      >
        <ImportForm
          group={group}
          text={text}
          setText={setText}
          onAdd={(velocities) => {
            onAdd(velocities, () => button.current?.focus({ preventScroll: true }))
            close()
          }}
        />
      </Sheet>
      <Confirm
        opened={asking}
        title={t('import.discard.title')}
        text={t('import.discard')}
        action={t('velocities.discard.action')}
        onConfirm={close}
        onClose={() => setAsking(false)}
      />
    </>
  )
}
