/** Fields with one-tap controls: numbers with minus and plus, and the wind and the light as chips with a note. */
import { ActionIcon, Box, Chip, Group, Input, TextInput } from '@mantine/core'
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import {
  type ConditionKind,
  type Conditions,
  conditionChoices,
  readCondition,
  windPoints,
  writeCondition,
} from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, type ReactNode, useId, useRef, useState } from 'react'
import { type Display, readNumber, twoReadings } from './format.ts'
import { useText } from './text.ts'

/** 44 px at any text size: larger, minus and plus leave no room for the number on a phone. Mantine turns px into rem, but not inside calc(). */
const buttonSize = 'calc(44px)'

/** `x` as a field starts with it, with at most `digits` decimals. */
export const rounded = (x: number, digits: number): number => Number(x.toFixed(digits))

const sign = (path: string) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    aria-hidden="true"
  >
    <path d={path} strokeLinecap="round" />
  </svg>
)

export interface StepperProps {
  label: string
  display: Display
  /** As typed, with either decimal mark: `readNumber` reads it. */
  value: string
  /** The number `value` stands for, where that may hold more than `readNumber` reads. */
  read?: number | undefined
  onChange: (text: string) => void
  /** What a tap on minus or plus, or an arrow key, changes. */
  step: number
  /** Where minus and plus end, and where they go from a value beyond; `onChange` judges what is typed. */
  min: number
  max: number
  /** The value a first tap on an empty field gives. */
  startValue: number
  /** The most decimals minus and plus leave. */
  digits: number
  error?: ReactNode
  onFocus?: () => void
}

/** The value one tap from `x`; one beyond a limit goes to that limit, or stays when the tap leads further away. */
function stepped(x: number, by: number, min: number, max: number): number {
  if (x < min) return by > 0 ? min : x
  if (x > max) return by < 0 ? max : x
  return Math.min(max, Math.max(min, x + by))
}

/**
 * A number to type, or to change with the 44 px minus and plus beside it. A text field: Mantine's NumberInput drops
 * the decimal mark of another language from a text that is pasted or that a phone's keyboard puts in, so 1.5 is 15.
 */
export function Stepper(props: StepperProps): ReactElement {
  const { label, display, value, onChange, step, min, max, startValue, digits, error, onFocus } = props
  const t = useText()
  const { language } = display
  const go = (by: number) => {
    const x = props.read ?? readNumber(value, language)
    if (x === undefined && value.trim() !== '') return
    const next = x === undefined ? startValue : stepped(x, by, min, max)
    if (next !== x) onChange(plainNumber(rounded(next, digits), language))
  }
  return (
    <TextInput
      label={label}
      size="md"
      value={value}
      onChange={(e) => onChange(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
        e.preventDefault()
        go(e.key === 'ArrowUp' ? step : -step)
      }}
      onFocus={onFocus}
      error={error}
      // the number keys of a phone may have no minus sign
      inputMode={min < 0 ? 'text' : 'decimal'}
      autoComplete="off"
      styles={{ input: { textAlign: 'center' } }}
      leftSectionWidth={buttonSize}
      leftSection={
        <ActionIcon
          size={buttonSize}
          variant="subtle"
          aria-label={t('step.less', { what: label })}
          onClick={() => go(-step)}
        >
          {sign('M5 12h14')}
        </ActionIcon>
      }
      rightSectionWidth={buttonSize}
      rightSection={
        <ActionIcon
          size={buttonSize}
          variant="subtle"
          aria-label={t('step.more', { what: label })}
          onClick={() => go(step)}
        >
          {sign('M5 12h14M12 5v14')}
        </ActionIcon>
      }
    />
  )
}

/** An air temperature in the display unit, K outside; empty until one is typed or tapped. A text that is no temperature, or none of the air on Earth, gives back the value from before it was typed. */
export function TemperatureField(props: {
  value: Conditions['temperature']
  onChange: (kelvin: Conditions['temperature']) => void
  /** Hears whether the text in the field is one of those, at each change. */
  onRefused?: (isRefused: boolean) => void
  display: Display
}): ReactElement {
  const { value, onChange, onRefused, display } = props
  const t = useText()
  const { language } = display
  const unit = display.units.temperature
  const inUnit = (celsius: number) => Math.round(unit.fromSi(celsius + 273.15))
  const [min, max] = [inUnit(-60), inUnit(60)]
  const [text, setText] = useState(() =>
    value === undefined ? '' : plainNumber(rounded(unit.fromSi(value), 1), language),
  )
  const [error, setError] = useState<string>()
  // the value when the field was entered: the first digits of a refused text are no value to keep
  const before = useRef(value)
  const change = (next: string) => {
    setText(next)
    const x = readNumber(next, language)
    let why: string | undefined
    if (x === undefined && next.trim() !== '') why = twoReadings(next, language, t) ?? t('field.number')
    else if (x !== undefined && (x < min || x > max))
      why = t('field.range', { min: formatNumber(min, 0, language), max: formatNumber(max, 0, language) })
    setError(why)
    onRefused?.(why !== undefined)
    if (why !== undefined) onChange(before.current)
    else onChange(x === undefined ? undefined : si(unit.toSi(x)))
  }
  return (
    <Stepper
      label={`${t('session.temperature')} (${unit.symbol})`}
      display={display}
      value={text}
      onChange={change}
      step={1}
      min={min}
      max={max}
      startValue={inUnit(15)}
      digits={1}
      error={error}
      onFocus={() => {
        before.current = value
      }}
    />
  )
}

/** Chips of which one or none is chosen; a tap on the chosen one clears it. */
function Choices(props: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string | undefined
  onChange: (value: string | undefined) => void
}): ReactElement {
  const { label, options, value, onChange } = props
  const id = useId()
  return (
    <Box role="radiogroup" aria-labelledby={id}>
      <Input.Label id={id} labelElement="div" size="md">
        {label}
      </Input.Label>
      <Chip.Group value={value ?? null} onChange={onChange}>
        <Group gap={6}>
          {options.map((o) => (
            <Chip
              key={o.value}
              size="md"
              // one name: the arrow keys go through the chips
              name={id}
              value={o.value}
              onClick={() => o.value === value && onChange(undefined)}
              // the space bar does not click a radio that is checked
              onKeyUp={(e) => {
                if (e.key !== ' ' || o.value !== value) return
                e.preventDefault()
                onChange(undefined)
              }}
            >
              {o.label}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </Box>
  )
}

/** The choices of the wind or the light, in words. */
const optionsOf = (kind: ConditionKind, t: Translate) =>
  kind === 'wind'
    ? conditionChoices.wind.map((c) => ({ value: c, label: t(`wind.${c}`) }))
    : conditionChoices.light.map((c) => ({ value: c, label: t(`light.${c}`) }))

/** The wind or the light of a session in words, such as "Strong, NE, gusts at the berm"; empty when nothing is said. */
export function conditionText(kind: ConditionKind, value: string | undefined, t: Translate): string {
  const { choice, from, note } = readCondition(kind, value)
  const point = windPoints.find((p) => p === from)
  return [optionsOf(kind, t).find((c) => c.value === choice)?.label, point && t(`compass.${point}`), note]
    .filter(Boolean)
    .join(', ')
}

/** The wind or the light of a session in one tap; the text of an older session stands in the note. */
export function ConditionField(props: {
  kind: ConditionKind
  value: string | undefined
  onChange: (text: string) => void
}): ReactElement {
  const { kind, value, onChange } = props
  const t = useText()
  const [draft, setDraft] = useState(() => readCondition(kind, value))
  // a note that is one of the choices stays a note while it is typed
  const now = writeCondition(draft) === (value ?? '') ? draft : readCondition(kind, value)
  const [noted] = useState(now.note !== '')
  const set = (change: Partial<typeof now>) => {
    const next = { ...now, ...change }
    setDraft(next)
    onChange(writeCondition(next))
  }
  return (
    <Box>
      <Choices
        label={t(`session.${kind}`)}
        options={optionsOf(kind, t)}
        value={now.choice}
        onChange={(choice) => set({ choice, ...(choice === 'calm' && { from: undefined }) })}
      />
      {kind === 'wind' && ((now.choice && now.choice !== 'calm') || now.from) && (
        <Box mt="xs">
          <Choices
            label={t('session.windFrom')}
            options={windPoints.map((p) => ({ value: p, label: t(`compass.${p}`) }))}
            value={now.from}
            onChange={(from) => set({ from })}
          />
        </Box>
      )}
      {(kind === 'wind' || noted || now.note !== '') && (
        <TextInput
          mt="xs"
          label={t(`session.${kind}Note`)}
          value={now.note}
          onChange={(e) => set({ note: e.currentTarget.value })}
        />
      )}
    </Box>
  )
}
