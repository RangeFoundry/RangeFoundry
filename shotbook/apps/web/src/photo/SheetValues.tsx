/** The last step of a sheet with several groups: what each of them was shot with. The app fills and stores what the user types, and says nothing on it. */
import { Group, NativeSelect, SimpleGrid, Text, TextInput, UnstyledButton } from '@mantine/core'
import { plainNumber } from '@rangefoundry/locale-format'
import { ladderOf, type SheetGroup } from '@rangefoundry/photo-marks'
import { readNumber, twoReadings, useText } from '@rangefoundry/range-ui'
import { addEnglish, enAmmunition, enWeapon } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { AmmunitionPicker } from '../AmmunitionPicker.tsx'
import type { AmountUnit } from '../amounts.ts'
import { useAmmunitionUnits } from '../load-text.ts'
import { readAmount } from '../read-amount.ts'
import { useSettings } from '../settings.tsx'
import { useSetupValues } from '../setup-text.ts'
import { ScaleLine } from './CheckRows.tsx'
import { ForAll } from './SheetForAll.tsx'
import type { StepView } from './SheetKind.tsx'
import { type StepProps, useSaveStep } from './SheetPoints.tsx'
import type { LoadKey, OfNumber } from './use-sheet.ts'

addEnglish(enAmmunition)
addEnglish(enWeapon)

const loadKeys = ['charge', 'overallLength', 'baseToOgive'] as const satisfies readonly LoadKey[]

/** What the user typed for a ladder, as text; `typed` by the point of the group. */
interface Typed {
  what: LoadKey
  unit: string | undefined
  first: string
  step: string
  typed: ReadonlyMap<string, string>
}

/** The values of a ladder of `groups` in the unit of the fields, as the user typed them or as the first and the step give them. */
function useLadder(groups: readonly SheetGroup[]) {
  const t = useText()
  const { language } = useSettings().display
  const allUnits = useAmmunitionUnits()
  const [all, setAll] = useState<Typed>({ what: 'charge', unit: undefined, first: '', step: '', typed: new Map() })
  const [isTried, setTried] = useState(false)
  const units: readonly AmountUnit[] = allUnits[all.what]
  const unit = units.find((u) => u.name === all.unit) ?? units[0]
  const read = (text: string) => readAmount({ text, unit: unit?.name ?? '' }, units, language, t)
  const inUnit = (text: string) => {
    const { size } = read(text)
    return size === undefined || !unit ? undefined : size / unit.factor
  }
  const typed = new Map([...all.typed].map(([id, text]) => [id, inUnit(text)] as const))
  const step = readNumber(all.step, language)
  const points = groups.map((g) => g.point)
  const values = ladderOf(points, { first: inUnit(all.first), step, typed })
  const textOf = (id: string) => {
    const value = values.get(id)
    return all.typed.get(id) ?? (value === undefined ? '' : plainNumber(value, language))
  }
  const wrongStep = all.step.trim() !== '' && step === undefined
  const errors = {
    first: read(all.first).error,
    // it may go down
    step: wrongStep ? (twoReadings(all.step, language, t) ?? t('field.number')) : undefined,
    of: (id: string) => read(all.typed.get(id) ?? '').error,
  }
  return {
    ...all,
    set: (next: Partial<Typed>) => setAll((now) => ({ ...now, ...next })),
    type: (id: string, text: string) => setAll((now) => ({ ...now, typed: new Map(now.typed).set(id, text) })),
    units,
    unit: unit?.name ?? '',
    textOf,
    // said only once the user has tried to save
    errors: isTried ? errors : { first: undefined, step: undefined, of: () => undefined },
    /** Whether all of it can be read; else it says what cannot. */
    check: (): boolean => {
      setTried(true)
      return ![errors.first, errors.step, ...points.map(({ id }) => errors.of(id))].some((e) => e !== undefined)
    },
    /** What the group at the point `id` was loaded with. */
    loadOf: (id: string): OfNumber => {
      const value = values.get(id)
      return value === undefined || !unit ? {} : { loadChange: { [all.what]: si(value * unit.factor) } }
    },
  }
}
type LadderState = ReturnType<typeof useLadder>

/** One group: its number, its holes, and what it was shot with. */
function Row({ n, holes, children }: { n: number; holes: string; children: ReactNode }): ReactElement {
  return (
    <Group component="li" gap="xs" wrap="nowrap">
      <span className="sheet-number" aria-hidden>
        {n}
      </span>
      <Text size="sm" flex="1 1 4rem">
        {holes}
      </Text>
      {children}
    </Group>
  )
}

/** What the user reads of the holes of `group`. */
function useHolesText(): (group: SheetGroup) => string {
  const t = useText()
  return ({ marks, point }) =>
    [t('sheet.hole.on', { n: marks.length }), ...(point.sighter ? [t('discipline.sighters')] : [])].join(' · ')
}

/** A field for a number, which a phone types with its number keys; `signed` ones may be negative, for which those have no sign. */
function NumberField(props: {
  label: string
  value: string
  error: string | undefined
  signed?: boolean
  onChange: (text: string) => void
}): ReactElement {
  return (
    <TextInput
      label={props.label}
      inputMode={props.signed ? undefined : 'decimal'}
      autoComplete="off"
      value={props.value}
      error={props.error}
      onChange={(e) => props.onChange(e.currentTarget.value)}
    />
  )
}

function Ladder({ props, of }: { props: StepProps; of: LadderState }): ReactElement {
  const { groups } = props.sheet
  const t = useText()
  const holesText = useHolesText()
  const { firstNumber } = props.goal
  const name = t(`ammunition.${of.what}`)
  return (
    <>
      <SimpleGrid cols={2} spacing="xs">
        <NumberField
          label={`${t(of.what === 'charge' ? 'sheet.first' : 'sheet.firstValue')} (${of.unit})`}
          value={of.first}
          error={of.errors.first}
          onChange={(first) => of.set({ first })}
        />
        <NumberField
          label={`${t('sheet.step')} (${of.unit})`}
          value={of.step}
          error={of.errors.step}
          signed
          onChange={(step) => of.set({ step })}
        />
      </SimpleGrid>
      <ul className="sheet-rows">
        {groups.map((g, i) => (
          <Row key={g.point.id} n={firstNumber + i} holes={holesText(g)}>
            <TextInput
              w="8rem"
              aria-label={t('sheet.valueOf', { what: `${name} (${of.unit})`, n: firstNumber + i })}
              inputMode="decimal"
              autoComplete="off"
              value={of.textOf(g.point.id)}
              error={of.errors.of(g.point.id)}
              rightSection={<span aria-hidden>{of.unit}</span>}
              onChange={(e) => of.type(g.point.id, e.currentTarget.value)}
            />
          </Row>
        ))}
      </ul>
      <Group gap="xs" align="flex-end">
        <NativeSelect
          flex="1 1 9rem"
          label={t('sheet.what')}
          data={loadKeys.map((key) => ({ value: key, label: t(`ammunition.${key}`) }))}
          value={of.what}
          onChange={(e) => of.set({ what: loadKeys[e.currentTarget.selectedIndex] ?? of.what, unit: undefined })}
        />
        <NativeSelect
          w="6rem"
          aria-label={t('weapon.unitOf', { what: name })}
          data={of.units.map((u) => u.name)}
          value={of.unit}
          onChange={(e) => of.set({ unit: e.currentTarget.value })}
        />
      </Group>
      <Text size="sm" c="dimmed">
        {t('sheet.note')}
      </Text>
    </>
  )
}

/** A second tap of a double tap on a row of the list is not for the next number, ms. */
const doubleTap = 400

/** The ammunition of each number, by its point: the list opens for the first, and a pick goes on to the next. */
function useAmmunitionOf({ sheet, kind, goal: { firstNumber } }: StepProps) {
  const [chosen, setChosen] = useState<ReadonlyMap<string, OfNumber>>(new Map())
  const [closed, setClosed] = useState(false)
  const [picked, setAt] = useState<number>()
  const last = useRef(0)
  const isHere = kind === 'ammunition' && sheet.step === 'loads'
  // it opens by itself once
  const at = picked ?? (isHere && !closed ? 0 : undefined)
  const goTo = (i: number) => {
    setClosed(true)
    setAt(i < sheet.groups.length ? i : undefined)
  }
  const pointId = at === undefined ? undefined : sheet.groups[at]?.point.id
  return {
    chosen,
    /** What the open list has chosen. */
    now: pointId === undefined ? undefined : chosen.get(pointId)?.ammunitionId,
    /** The one the list is open for, by its place; undefined while it is closed. */
    at: isHere ? at : undefined,
    n: firstNumber + (at ?? 0),
    open: goTo,
    close: () => {
      setClosed(true)
      setAt(undefined)
    },
    next: () => goTo((at ?? 0) + 1),
    pick: (id: string | undefined, _made?: unknown, lot?: string) => {
      const now = performance.now()
      if (at === undefined || pointId === undefined || now - last.current < doubleTap) return
      last.current = now
      setChosen(new Map(chosen).set(pointId, id === undefined ? {} : { ammunitionId: id, ...(lot && { lot }) }))
      goTo(at + 1)
    },
  }
}

function Ammunition({ props, of }: { props: StepProps; of: ReturnType<typeof useAmmunitionOf> }): ReactElement {
  const { session, group, sheet, goal, onChange } = props
  const t = useText()
  const holesText = useHolesText()
  const [shown, setShown] = useState(of.n)
  // the title stays while the list closes
  if (of.at !== undefined && shown !== of.n) setShown(of.n)
  const { ammunitionId: _, ...bare } = group
  const valuesOf = useSetupValues()
  /** With its lot, as it is saved. */
  const nameOf = ({ point }: SheetGroup) => valuesOf(of.chosen.get(point.id) ?? {}).ammunitionId
  return (
    <>
      <ul className="sheet-rows">
        {sheet.groups.map((g, i) => (
          <Row key={g.point.id} n={goal.firstNumber + i} holes={holesText(g)}>
            <UnstyledButton
              className="sheet-pick"
              aria-label={`${t('sheet.ammunitionFor', { n: goal.firstNumber + i })}: ${nameOf(g) ?? t('setup.notGiven')}`}
              onClick={() => of.open(i)}
            >
              {nameOf(g) ?? t('choose')}
            </UnstyledButton>
          </Row>
        ))}
      </ul>
      <AmmunitionPicker
        place={{ session, group: { ...bare, ...(of.now !== undefined && { ammunitionId: of.now }) } }}
        label={t('sheet.ammunitionFor', { n: shown })}
        opened={undefined}
        suggestion={undefined}
        lot={undefined}
        change={onChange}
        onPick={of.pick}
        list={{
          opened: of.at !== undefined,
          onClose: of.close,
          foot: { text: t('sheet.leaveOpen', { n: shown }), onClick: of.next },
        }}
      />
    </>
  )
}

/** The values of the groups, and the button that saves them. */
export function useLoadsStep(props: StepProps, view: ReactElement): StepView {
  const { sheet, goal, kind, isSaving, save } = props
  const { groups } = sheet
  const t = useText()
  const ladder = useLadder(groups)
  const ammunition = useAmmunitionOf(props)
  const isLadder = kind === 'ladder'
  const onSave = () => {
    if (isLadder && !ladder.check()) return
    void save(groups, (id) => {
      if (isLadder) return ladder.loadOf(id)
      return ammunition.chosen.get(id) ?? {}
    })
  }
  return {
    view,
    isPast: true,
    panel: (
      <>
        {!props.bulls && <ScaleLine p={props.p} onChange={sheet.changeScale} />}
        {goal.isNew && <Text size="sm">{t('sheet.newSession')}</Text>}
        {isLadder ? <Ladder props={props} of={ladder} /> : <Ammunition props={props} of={ammunition} />}
        <ForAll {...props} />
      </>
    ),
    first: useSaveStep(props, onSave),
    other: { words: t('back'), isMain: false, disabled: isSaving, onClick: () => sheet.go('holes') },
  }
}
