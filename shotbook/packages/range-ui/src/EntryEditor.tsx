/** The number fields that correct a shot or a velocity, and that add a shot by its X and Y. */
import { ActionIcon, Button, Checkbox, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import { farthestTyped, type Reading, type Shot } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { type Display, readNumber, twoReadings } from './format.ts'
import { useOncePressed } from './second-tap.ts'
import { useText } from './text.ts'

type Field = 'x' | 'y' | 'velocity'
type Texts = Record<Field, string>

const shotFields: readonly Field[] = ['x', 'y']
const empty: Texts = { x: '', y: '', velocity: '' }
const quantityOf = { x: 'length', y: 'length', velocity: 'velocity' } as const

/** What is wrong with the `text` of `field`; undefined when it can be saved. */
function problemOf(field: Field, text: string, display: Display, t: Translate): string | undefined {
  const { units, language } = display
  if (text.trim() === '') return t('field.missing')
  const value = readNumber(text, language)
  if (value === undefined) return twoReadings(text, language, t) ?? t('field.notNumber')
  if (field === 'velocity') return value <= 0 ? t('field.overZero') : undefined
  const max = Math.floor(units.length.fromSi(farthestTyped))
  const limits = { min: formatNumber(-max, 0, language), max: formatNumber(max, 0, language) }
  return Math.abs(value) > max ? t('field.range', limits) : undefined
}

/** The typed value of `field` in SI; undefined when it cannot be read. */
function typedSi(texts: Texts, field: Field, { units, language }: Display): number | undefined {
  const value = readNumber(texts[field], language)
  return value === undefined ? undefined : units[quantityOf[field]].toSi(value)
}

/** A phone's number keys may have no minus: the button beside a coordinate turns its sign. */
const turned = (text: string) => (/^[-−]/.test(text) ? text.slice(1) : `-${text}`)

/** The fields side by side, X and Y each with its sign, and below them where they start from. */
function NumberFields(props: {
  fields: readonly Field[]
  texts: Texts
  setText: (field: Field, text: string) => void
  problems: Partial<Record<Field, string | undefined>>
  display: Display
  onEnter: () => void
  /** The field to start in. */
  first?: Field
}): ReactElement {
  const { fields, texts, setText, problems, display } = props
  const { units } = display
  const t = useText()
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const sign = (field: Field) => {
    setText(field, turned(texts[field]))
    // the digits come next; a value that is there needs no keyboard over the sheet
    if (texts[field] === '') inputs.current[field]?.focus()
  }
  return (
    <div>
      <SimpleGrid cols={fields.length} spacing="xs">
        {fields.map((f) => (
          <TextInput
            key={f}
            ref={(e) => {
              inputs.current[f] = e
            }}
            label={
              f === 'velocity'
                ? t('velocity.label', { unit: units.velocity.symbol })
                : `${f.toUpperCase()} (${units.length.symbol})`
            }
            value={texts[f]}
            error={problems[f]}
            inputMode="decimal"
            autoComplete="off"
            data-field={f}
            data-autofocus={props.first === f || undefined}
            leftSectionWidth={44}
            leftSection={
              f !== 'velocity' && (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size={44}
                  // a real keyboard has a minus
                  tabIndex={-1}
                  aria-label={t('shot.sign', { field: f.toUpperCase() })}
                  // the focus stays in the field, where the digits go on
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => sign(f)}
                >
                  ±
                </ActionIcon>
              )
            }
            styles={{ input: { textAlign: 'right' } }}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setText(f, e.currentTarget.value)}
            onKeyDown={(e) => {
              // a held key adds one shot
              if (e.key === 'Enter' && !e.repeat) props.onEnter()
            }}
          />
        ))}
      </SimpleGrid>
      {fields.includes('x') && (
        <Text size="sm" mt={4}>
          {t('shot.fromCentre')}
        </Text>
      )}
    </div>
  )
}

export interface ShotFormProps {
  display: Display
  onAdd: (shot: Shot) => void
  /** What closing now would add, after each change: nothing while it is empty. Not `ready` while it is half typed or cannot be read. */
  onDraft?: (draft: Shot | undefined, ready: boolean) => void
}

/** A new shot by its X and Y; after each one it is empty for the next. */
export function ShotForm({ display, onAdd, onDraft }: ShotFormProps): ReactElement {
  const t = useText()
  const [texts, setTexts] = useState(empty)
  const [coldBore, setColdBore] = useState(false)
  // Enter or Add shot was pressed before the shot was complete: say what is missing
  const [refused, setRefused] = useState(false)
  const once = useOncePressed()
  const form = useRef<HTMLDivElement>(null)
  const go = (field: Field) => form.current?.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus()
  const problems = { x: problemOf('x', texts.x, display, t), y: problemOf('y', texts.y, display, t) }
  /** What to say while it is typed: not that something is still missing or unfinished. */
  const early = (f: 'x' | 'y') =>
    twoReadings(texts[f], display.language, t) ??
    (readNumber(texts[f], display.language) === undefined ? undefined : problems[f])
  const wrong = problems.x ? 'x' : problems.y && 'y'
  const [x, y] = shotFields.map((f) => typedSi(texts, f, display))
  const shot: Shot | undefined =
    wrong || x === undefined || y === undefined ? undefined : { x: si(x), y: si(y), ...(coldBore && { coldBore }) }
  const isEmpty = texts.x === '' && texts.y === ''
  useEffect(() => onDraft?.(shot, shot !== undefined || isEmpty))
  const add = () => {
    if (!shot) {
      setRefused(true)
      go(wrong || 'x')
      return
    }
    onAdd(shot)
    setTexts(empty)
    setColdBore(false)
    setRefused(false)
    go('x')
  }
  return (
    <Stack ref={form} {...once}>
      <NumberFields
        fields={shotFields}
        texts={texts}
        setText={(field, text) => setTexts((old) => ({ ...old, [field]: text }))}
        problems={refused ? problems : { x: early('x'), y: early('y') }}
        display={display}
        onEnter={add}
        first="x"
      />
      <Checkbox label={t('shot.coldBore')} checked={coldBore} onChange={(e) => setColdBore(e.currentTarget.checked)} />
      <Button data-once onClick={add}>
        {t('shot.add')}
      </Button>
    </Stack>
  )
}

/** The value of `field` as text to correct: to the thousandth, finer than any shot is measured. */
function textOf(entry: Partial<Shot & Reading>, field: Field, { units, language }: Display): string {
  const value = entry[field]
  return value === undefined ? '' : plainNumber(Number(units[quantityOf[field]].fromSi(value).toFixed(3)), language)
}

export interface EntryEditorProps<T extends Shot | Reading> {
  /** A shot, with its x and y, or a velocity. */
  entry: T
  display: Display
  onSave: (entry: T) => void
  onDelete: () => void
  /** What closing now would save, after each change: `entry` itself when nothing differs. Not `ready` while a field cannot be read; that field then has its stored value. */
  onDraft?: (draft: T, ready: boolean) => void
}

/** `entry` with the readable fields of `texts` that differ from `before`, and the flags; `entry` itself when that changes nothing. */
function draftOf<T extends Shot | Reading>(
  entry: T,
  fields: readonly { text: string; before: string; field: Field; value: number | undefined; readable: boolean }[],
  flags: { coldBore: boolean; excluded: boolean },
): T {
  const stored: Record<string, unknown> = { coldBore: false, excluded: false, ...entry }
  const edited: Record<string, unknown> = { ...entry, ...flags }
  for (const f of fields) if (f.readable && f.text !== f.before) edited[f.field] = f.value
  if (Object.entries(edited).every(([key, value]) => stored[key] === value)) return entry
  // the file holds no `false` and no empty field
  const kept = Object.entries(edited).filter(([, value]) => value !== undefined && value !== false)
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `entry` with checked values: only optional fields can be left out
  return Object.fromEntries(kept) as unknown as T
}

/** Corrects or deletes a saved shot or velocity: its values, cold bore, and whether it counts. A field left as it was keeps its stored value, not the rounded one shown. */
export function EntryEditor<T extends Shot | Reading>(props: EntryEditorProps<T>): ReactElement {
  const { entry, display, onSave, onDelete, onDraft } = props
  const t = useText()
  const isShot = 'x' in entry
  const fields: readonly Field[] = isShot ? shotFields : ['velocity']
  const [before] = useState<Texts>(() => ({
    x: textOf(entry, 'x', display),
    y: textOf(entry, 'y', display),
    velocity: textOf(entry, 'velocity', display),
  }))
  const [texts, setTexts] = useState(before)
  const [coldBore, setColdBore] = useState(entry.coldBore === true)
  const [excluded, setExcluded] = useState(entry.excluded === true)
  const problems: Partial<Texts> = {}
  for (const f of fields) {
    // an untouched one keeps its stored value, also one that could not be typed now
    const problem = texts[f] === before[f] ? undefined : problemOf(f, texts[f], display, t)
    if (problem) problems[f] = problem
  }
  const ready = Object.keys(problems).length === 0
  const draft = draftOf(
    entry,
    fields.map((f) => ({
      field: f,
      text: texts[f],
      before: before[f],
      value: typedSi(texts, f, display),
      readable: problems[f] === undefined,
    })),
    { coldBore, excluded },
  )
  useEffect(() => onDraft?.(draft, ready))
  const save = () => {
    if (ready) onSave(draft)
  }
  return (
    <Stack>
      <NumberFields
        fields={fields}
        texts={texts}
        setText={(field, text) => setTexts((old) => ({ ...old, [field]: text }))}
        problems={problems}
        display={display}
        onEnter={save}
        // on a phone the keyboard would cover the rest of a shot
        {...(!isShot && { first: 'velocity' })}
      />
      <Checkbox label={t('shot.coldBore')} checked={coldBore} onChange={(e) => setColdBore(e.currentTarget.checked)} />
      <Checkbox
        label={t(isShot ? 'shot.isFlyer' : 'velocity.excluded')}
        checked={excluded}
        onChange={(e) => setExcluded(e.currentTarget.checked)}
      />
      <SimpleGrid cols={2} spacing="xs">
        <Button variant="outline" color="red" onClick={onDelete}>
          {t('delete')}
        </Button>
        <Button onClick={save} disabled={!ready}>
          {t('done')}
        </Button>
      </SimpleGrid>
    </Stack>
  )
}
