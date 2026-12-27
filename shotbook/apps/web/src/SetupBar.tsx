/** The setup of a session and a group at a glance: cartridge, target face, distance and discipline, each one tap from its picker. */
import { Box, Button, CloseButton, Group, Paper, SimpleGrid, Stack, Text } from '@mantine/core'
import { useLocalStorage } from '@mantine/hooks'
import { plainNumber, type Unit, unitsOf } from '@rangefoundry/locale-format'
import { type Discipline, findById, objectionTo, ownTargetFace, type TargetFace } from '@rangefoundry/range-catalog'
import {
  CatalogPicker,
  type CatalogPickerProps,
  type ChoiceSection,
  readNumber,
  rounded,
  Sheet,
  Stepper,
  shown,
  twoReadings,
  useText,
  ValueButton,
  type ValueButtonProps,
} from '@rangefoundry/range-ui'
import {
  disciplineOf,
  disciplinesIn,
  distanceOf,
  facesFor,
  ownFaces,
  recent,
  type Session,
  type Setup,
  type SetupChange,
  type SetupKey,
  type Group as ShotGroup,
  withAsked,
  withDiscipline,
  withDistance,
  withSetup,
  withSetupAt,
} from '@rangefoundry/session-model'
import { isOffFace, stageDistances } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { type FormEvent, type ReactElement, type ReactNode, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import {
  useCartridgeChoices,
  useCartridgeRules,
  useCartridges,
  useCatalogueFailed,
  useDisciplineChoices,
  useDisciplines,
  useFaceChoices,
  useNearFederations,
  useTargetFaces,
} from './catalog.ts'
import { useDraft } from './draft.tsx'
import { type FitSection, type Place, useFits } from './fits.ts'
import { focusTitle } from './focus-title.ts'
import { OwnFaceSheet } from './OwnFaceSheet.tsx'
import { useScoring } from './scoring.ts'
import { useSaidByTargets } from './session-discipline.ts'
import { useSettings } from './settings.tsx'
import { facesOf, type Offer, offerOf } from './setup.ts'
import { useDistanceText, useNoSingleText, useSessionDistance, useStages } from './stages.ts'
import type { Suggested } from './suggestions.ts'
import { AnchorLink, wrapping } from './ui.tsx'
import type { Change } from './undo.tsx'

/** The ids stored, or none when the text is no list of them. */
function readIds(text: string | undefined): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

/** The starred records of a kind, kept in this browser. */
export function useFavourites(kind: 'cartridge' | 'face' | 'discipline') {
  const [favourites, setFavourites] = useLocalStorage<string[]>({
    key: `shotbook.favourites.${kind}`,
    defaultValue: [],
    getInitialValueInEffect: false,
    deserialize: readIds,
  })
  const onToggleFavourite = (id: string) =>
    setFavourites((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  return { favourites, onToggleFavourite }
}

interface PickerProps extends Pick<ValueButtonProps, 'mark' | 'id'> {
  label?: string
  value: string | undefined
  onChange: (id: string | undefined) => void
  /** Shown while there is no value, for the user to confirm. */
  suggestion?: string | undefined
  /** `onChange` when absent. */
  onConfirm?: (id: string) => void
  /** Whose other values say what is listed first. */
  place: Place
}

/** What fits, then the recent choices `ids`, then what only the distance fits. */
function sectionsFirst(fitting: FitSection[], title: string, ids: string[]): ChoiceSection[] {
  return [...fitting.filter((s) => !s.weak), { title, ids }, ...fitting.filter((s) => s.weak)]
}

export function CartridgePicker({
  place,
  ...props
}: PickerProps & Pick<CatalogPickerProps, 'top' | 'action'>): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const favourites = useFavourites('cartridge')
  const first = sectionsFirst(
    useFits('cartridgeId', place),
    t('setup.recent'),
    recent(file, (s) => [...s.groups.map((g) => g.cartridgeId).toReversed(), s.cartridgeId]),
  )
  const records = useCartridgeChoices(display)
  const chosen = props.value === undefined ? undefined : findById(records ?? [], props.value)
  const note = chosen && (
    <Box py={10}>
      <AnchorLink to="/library/cartridges/$cartridgeId" params={{ cartridgeId: chosen.id }}>
        {t('cartridge.open', { name: chosen.name })}
      </AnchorLink>
    </Box>
  )
  return (
    <CatalogPicker
      label={t('setup.cartridge')}
      {...props}
      {...favourites}
      note={note}
      records={records}
      failed={useCatalogueFailed()}
      first={first}
    />
  )
}

export function FacePicker({
  place,
  onChange,
  ...props
}: Omit<PickerProps, 'onChange'> &
  Pick<CatalogPickerProps, 'action' | 'top'> & {
    /** `added`: a face the user has entered just now, which the lists of this render do not have yet. */
    onChange: (id: string | undefined, added?: TargetFace) => void
  }): ReactElement {
  const t = useText()
  const { file } = useBook()
  const favourites = useFavourites('face')
  const [adding, setAdding] = useState(false)
  const first = sectionsFirst(
    useFits('faceId', place),
    t('setup.recent'),
    recent(file, (s) => s.groups.map((g) => g.faceId).toReversed()),
  )
  return (
    <>
      <CatalogPicker
        label={t('setup.face')}
        {...props}
        {...favourites}
        onChange={(id) => onChange(id)}
        records={useFaceChoices(props.value, props.suggestion)}
        failed={useCatalogueFailed()}
        first={[{ title: t('face.yours'), ids: ownFaces(file).map((f) => f.id) }, ...first]}
        add={{ text: t('face.add'), run: () => setAdding(true) }}
      />
      <OwnFaceSheet
        opened={adding}
        onClose={() => setAdding(false)}
        onSaved={(face) => onChange(face.id, ownTargetFace(face))}
      />
    </>
  )
}

function DisciplinePicker({
  place,
  ...props
}: PickerProps & Pick<CatalogPickerProps, 'empty' | 'top' | 'clears'>): ReactElement {
  const t = useText()
  const { file } = useBook()
  const favourites = useFavourites('discipline')
  const first = sectionsFirst(
    useFits('disciplineId', place),
    t('setup.recent'),
    recent(file, (s) => [...s.groups.map((g) => g.disciplineId).toReversed(), s.disciplineId]),
  )
  const records = useDisciplineChoices(props.value, props.suggestion)
  const [federation, setFederation] = useLocalStorage({
    key: 'shotbook.picker-federation',
    defaultValue: '',
    getInitialValueInEffect: false,
  })
  return (
    <CatalogPicker
      {...props}
      {...favourites}
      label={t('setup.discipline')}
      records={records}
      failed={useCatalogueFailed()}
      first={first}
      groups={{
        label: t('library.federation'),
        names: useNearFederations(),
        value: federation,
        onChange: setFederation,
      }}
    />
  )
}

/** Distances shot most, in the display unit. */
const usual = [10, 15, 25, 50, 100, 200, 300, 600, 1000]

/** The farthest distance to type or step to, in the display unit: over twice the longest shots at a target. */
const farthest = 10_000

/** What minus and plus change at `distance`, in the display unit: small steps on short ranges, large ones on long. */
function stepAt(distance: number): number {
  if (distance < 25) return 5
  return distance < 300 ? 25 : 100
}

/** The units a distance may be typed with, by their symbols. */
const typedUnits: Record<string, Unit> = { ...unitsOf.range, ft: unitsOf.altitude.ft }

/** The distance that `typed` says, with or without its unit: `x` in `unit`, the display unit, and `m`, there only when it can be one. `text` is its number, `n`. */
function readDistance(typed: string, language: string, unit: Unit) {
  const symbol = /(?:m|yd|ft)$/i.exec(typed.trim())?.[0] ?? ''
  const text = typed.replace(symbol, '').trim()
  const n = readNumber(text, language)
  const own = typedUnits[symbol.toLowerCase()] ?? unit
  const m = n === undefined ? undefined : own.toSi(n)
  const x = m === undefined || own.symbol === unit.symbol ? n : rounded(unit.fromSi(m), 2)
  // no one types a distance to the mm: three decimals are the thousands of "1,000", or of "1.000" in German
  const grouped = n !== undefined && /[.,]\d{3}$/.test(text)
  const usable = x !== undefined && x > 0 && x <= farthest && !grouped
  return { text, n, x, grouped, m: usable ? m : undefined }
}

/** A distance typed or stepped to in the display unit, from the one now, `value`; `onPick` gets m. `onTyped` hears of a text before that: the m it stands for, null for one that is no distance, undefined for the distance now. */
function TypedDistance(props: {
  value: number | undefined
  onPick: (m: number) => void
  onTyped: (m: number | null | undefined) => void
}): ReactElement {
  const { value, onPick, onTyped } = props
  const t = useText()
  const { display } = useSettings()
  const unit = display.units.range
  const { language } = display
  const [now] = useState(() => (value === undefined ? undefined : rounded(unit.fromSi(value), 2)))
  const [stored] = useState(() => (now === undefined ? '' : plainNumber(now, language)))
  const [typed, setTyped] = useState(stored)
  const { text, n, x, grouped, m } = readDistance(typed, language, unit)
  let why = t('field.positive')
  if (grouped && n !== undefined)
    why = t('field.twoReadings', {
      grouped: text.replace(/[.,]/, ''),
      decimal: plainNumber(rounded(n, 2), language),
    })
  else if (x === undefined) why = twoReadings(text, language, t) ?? t('field.number')
  else if (x > farthest) why = t('field.atMost', { max: plainNumber(farthest, language) })
  const type = (next: string) => {
    setTyped(next)
    const read = readDistance(next, language, unit)
    const isNow = next === stored || (read.x !== undefined && read.x === now)
    onTyped(next.trim() === '' || isNow ? undefined : (read.m ?? null))
  }
  const set = (e: FormEvent) => {
    e.preventDefault()
    if (m !== undefined && x !== now) onPick(m)
  }
  return (
    <form onSubmit={set}>
      {/* with large text the button goes below the field */}
      <Group gap="xs" align="flex-start">
        <Box flex="1 1 11rem">
          <Stepper
            label={t('setup.otherDistance', { unit: unit.symbol })}
            display={display}
            value={typed}
            read={x}
            onChange={type}
            step={stepAt(x ?? 0)}
            min={5}
            max={farthest}
            startValue={100}
            digits={3}
            error={typed.trim() === '' || m !== undefined || typed === stored ? undefined : why}
          />
        </Box>
        {/* below the label's line: level with the field, also when an error stands under it */}
        <Button type="submit" disabled={m === undefined || x === now} mt={25}>
          {t('setup.set')}
        </Button>
      </Group>
    </form>
  )
}

/** The distances to pick from, m: those of a discipline with several, else those that fit, recent and usual ones, each once by its `name`. */
function useDistances(place: Place, name: (m: number) => string) {
  const t = useText()
  const { file } = useBook()
  const unit = useSettings().display.units.range
  const listed = new Set<string>()
  const stages = useStages()(place.session, place.group)
  const fitting = useFits('distance', place)
  if (stages) return [{ title: t('setup.ofDiscipline'), distances: stages.distances }]
  return [
    ...fitting.map(({ title, ids }) => ({ title, ids: ids.map(Number) })),
    {
      title: t('setup.recent'),
      ids: recent(file, (s) => [...s.groups.map((g) => g.distance).toReversed(), s.distance]),
    },
    { title: t('setup.usual'), ids: usual.map((x) => unit.toSi(x)) },
  ].map(({ title, ids }) => ({
    title,
    distances: ids.filter((m) => !listed.has(name(m)) && listed.add(name(m))),
  }))
}

/** The distances to tap: back to that of the session, those listed, and no single one for a discipline with several. */
function DistanceChoices(props: {
  place: Place
  value: number | undefined
  onPick: (m: number | undefined) => void
}): ReactElement {
  const { place, value, onPick } = props
  const { session, group } = place
  const t = useText()
  const { display } = useSettings()
  const name = (m: number) => shown('range', display, m)
  const stages = useStages()(session, group)
  const sections = useDistances(place, name)
  const ofSession = distanceOf(session)
  const isOwn = group && !stages && value !== undefined && ofSession !== undefined && value !== ofSession
  const isNow = (m: number) => value !== undefined && name(m) === name(value)
  const isLeftOpen = value === undefined && group?.leftOpen?.includes('distance')
  return (
    <>
      {isOwn && (
        <Button variant="default" {...wrapping} onClick={() => onPick(ofSession)}>
          {t('setup.useSession', { distance: name(ofSession) })}
        </Button>
      )}
      {sections.map(({ title, distances }) => (
        <Box key={title} component="section" aria-label={title} hidden={distances.length === 0}>
          <Text size="sm" fw={700} c="dimmed" mb={4}>
            {title}
          </Text>
          <SimpleGrid cols={3} spacing="xs">
            {distances.map((m) => (
              <Button
                key={m}
                px={4}
                variant={isNow(m) ? 'filled' : 'default'}
                aria-current={isNow(m) || undefined}
                onClick={() => onPick(m)}
              >
                {name(m)}
              </Button>
            ))}
          </SimpleGrid>
        </Box>
      ))}
      {group && stages && stages.distances.length > 1 && (
        <Button
          variant={isLeftOpen ? 'filled' : 'default'}
          aria-current={isLeftOpen || undefined}
          onClick={() => onPick(undefined)}
        >
          {t('setup.noSingle')}
        </Button>
      )}
    </>
  )
}

/** The distance, picked from those that fit, recent and usual ones, stepped to or typed. */
export function DistancePicker(
  props: Pick<ValueButtonProps, 'mark' | 'id'> & {
    /** m */
    value: number | undefined
    /** Without a distance the target is shot at several, which only one of a discipline with several can be. */
    onChange: (m: number | undefined) => void
    /** m; shown while there is no value, for the user to confirm. */
    suggestion: number | undefined
    place: Place
    /** The text of a button that opens the sheet, in place of the distance. */
    action?: string
  },
): ReactElement {
  const { value, onChange, suggestion, place, action } = props
  const t = useText()
  const { display } = useSettings()
  const [open, setOpen] = useState(false)
  const name = (m: number) => shown('range', display, m)
  const text = useDistanceText()
  const inWords = place.group && text(place.session, place.group)
  const { setDraft, finish, question } = useDraft()
  const pick = (m: number | undefined) => {
    onChange(m)
    setDraft(undefined)
    setOpen(false)
  }
  const onTyped = (m: number | null | undefined) =>
    setDraft(m === undefined ? undefined : { ...(m !== null && { save: () => onChange(m) }) })
  return (
    <>
      {action ? (
        <Button variant="default" onClick={() => setOpen(true)}>
          {action}
        </Button>
      ) : (
        <ValueButton
          label={t('setup.distance')}
          value={inWords ?? (value === undefined ? undefined : name(value))}
          suggestion={suggestion === undefined ? undefined : name(suggestion)}
          mark={props.mark}
          id={props.id}
          onClick={() => setOpen(true)}
          onConfirm={() => suggestion !== undefined && onChange(suggestion)}
        />
      )}
      <Sheet title={t('setup.distance')} opened={open} onClose={() => finish(() => setOpen(false))}>
        <Stack gap="sm" pb="md">
          <DistanceChoices {...{ place, value }} onPick={pick} />
          <TypedDistance value={value} onPick={pick} onTyped={onTyped} />
        </Stack>
      </Sheet>
      {question}
    </>
  )
}

/** The distance of a session, for its targets that have none of their own; that of a discipline with several is set on each. */
export function SessionDistance({ session, suggested, from, change }: Omit<SetupBarProps, 'group'>): ReactElement {
  const t = useText()
  const inWords = useSessionDistance()(session)
  const noSingle = useNoSingleText()
  if (useStages()(session))
    return (
      <Box px="xs" style={{ alignSelf: 'center' }}>
        <Text component="span" display="block" size="xs" lh={1.3} c="dimmed">
          {t('setup.distance')}
        </Text>{' '}
        <Text component="span" size="sm" lh={1.35} fw={700}>
          {inWords}
        </Text>
      </Box>
    )
  return (
    <DistancePicker
      place={{ session }}
      value={distanceOf(session)}
      suggestion={suggested.distance}
      mark={from.distance && t(`setup.from.${from.distance}`)}
      onChange={(m) =>
        change(
          (s) => withDistance(s, m === undefined ? undefined : si(m), (g) => noSingle(s, g) !== undefined),
          session.groups.length > 0
            ? { done: { text: t('session.distanceChanged'), action: t('undo.distance'), focus: focusTitle } }
            : undefined,
        )
      }
    />
  )
}

/** What the picked discipline is shot with, to take over with one tap or leave. */
function OfferNote(props: { offer: Offer; onUse: () => void; onKeep: () => void }): ReactElement {
  const { offer } = props
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces()
  const face = offer.faceId === undefined ? undefined : (findById(faces ?? [], offer.faceId)?.name ?? offer.faceId)
  const parts = [offer.distance === undefined ? undefined : shown('range', display, offer.distance), face]
  return (
    <Paper withBorder p="xs" mt={6}>
      <Text size="sm" mb="xs">
        {t('setup.offer', { what: parts.filter(Boolean).join(', ') })}
      </Text>
      <Group gap="xs" grow>
        <Button px={4} onClick={props.onUse}>
          {t(parts.every(Boolean) ? 'setup.useBoth' : 'setup.useIt')}
        </Button>
        <Button px={4} variant="default" onClick={props.onKeep}>
          {t('setup.keepMine')}
        </Button>
      </Group>
    </Paper>
  )
}

/** Asks which of its faces it is, where the discipline of a group without a face is shot on several; closed, the face stays open. */
function FaceQuestion(props: {
  session: Session
  group: ShotGroup
  suggested: Setup
  onPick: (faceId: string | undefined) => void
}): ReactElement | null {
  const { session, group, suggested, onPick } = props
  const t = useText()
  const faces = useTargetFaces()
  const ids = facesFor(session, group, useDisciplines() ?? [])
  // a photo, an earlier group or the user may have said the face, or left it open
  const isSaid = (group.faceId ?? suggested.faceId) !== undefined || group.leftOpen?.includes('faceId')
  if (!faces || isSaid || ids.length < 2) return null
  return (
    <Paper withBorder p="xs" mt={6} role="group" aria-label={t('setup.whichFace')}>
      <Group gap="xs" mb="xs" wrap="nowrap" align="flex-start" justify="space-between">
        <Text size="sm">{t('setup.whichFace')}</Text>
        <CloseButton aria-label={t('close')} onClick={() => onPick(undefined)} />
      </Group>
      <Stack gap="xs">
        {ids.map((id) => (
          <Button key={id} {...wrapping} px={4} variant="default" onClick={() => onPick(id)}>
            {findById(faces, id)?.name ?? id}
          </Button>
        ))}
      </Stack>
    </Paper>
  )
}

/** A quiet note when the rules of the discipline clearly ask for another cartridge: their calibre, unless the cartridge has it; or for none, as it is shot with loose powder and ball. */
function RulesNote({ now }: { now: Setup }): ReactElement | null {
  const t = useText()
  const cartridge = findById(useCartridges() ?? [], now.cartridgeId ?? '')
  const rule = useCartridgeRules()?.find((r) => r.disciplines.includes(now.disciplineId ?? ''))
  const isLoose = rule?.any.length === 0
  const objection = rule && cartridge && objectionTo(rule, cartridge)
  if (!isLoose && !objection) return null
  const note =
    objection === 'calibre' ? t('setup.rulesAsk', { calibre: rule?.calibre ?? '' }) : t('setup.rulesLeaveOut')
  return (
    <Text size="sm" c="dimmed" px={4} mt={4}>
      {isLoose ? t('setup.looseBall') : note}
    </Text>
  )
}

/** How to enter a face whose sheet has several, where the rules do not say how they lie. */
function SeveralNote({ faceId }: { faceId: string | undefined }): ReactElement | null {
  const t = useText()
  if (!findById(useTargetFaces() ?? [], faceId ?? '')?.oneOfSeveral) return null
  return (
    <Text size="sm" px={4} mt={4}>
      {t('face.several')}
    </Text>
  )
}

/** Says that the target is not one of its discipline: the score counts apart. */
function OffFaceNote({ now }: { now: Setup }): ReactElement | null {
  const t = useText()
  if (!isOffFace(now, useScoring())) return null
  return (
    <Text size="sm" c="dimmed" px={4} mt={4}>
      {t('setup.offFace')}
    </Text>
  )
}

/** What there is to say of the setup `now`; a live area, as the note and the offer come after the picker has closed. */
function LiveNotes(props: {
  now: Setup
  offer: Offer | undefined
  /** With the offer when it is used. */
  onAnswer: (used?: Offer) => void
  children: ReactNode
}): ReactElement {
  const { now, offer, onAnswer, children } = props
  return (
    <Box aria-live="polite">
      <RulesNote now={now} />
      <SeveralNote faceId={now.faceId} />
      <OffFaceNote now={now} />
      {offer && <OfferNote offer={offer} onUse={() => onAnswer(offer)} onKeep={() => onAnswer()} />}
      {children}
    </Box>
  )
}

/** Gives what the button of a value needs besides the value: its id, and where a suggestion comes from. */
function useOfValue(from: Suggested['from']) {
  const t = useText()
  return (key: SetupKey) => ({ id: `setup-${key}`, mark: from[key] && t(`setup.from.${from[key]}`) })
}

/** The offer of the discipline just picked, until it is answered. */
export const useOffered = () => useState<{ disciplineId: string; offer: Offer }>()

export interface SetupBarProps extends Suggested {
  session: Session
  /** The group on the screen, whose setup is shown; else that of the session for its next group, without the discipline. */
  group?: ShotGroup
  change: Change<Session>
  /** One value under the other, as in a sheet or a narrow column; else two beside each other. */
  column?: boolean
  /** Off while a photo is searched: it may show the face. */
  asksFace?: boolean
  /** The discipline set stands beside it already. */
  hasDiscipline?: boolean
  /** The cartridges to list first. */
  cartridges?: CatalogPickerProps['top']
  /** The faces to list first. */
  faces?: CatalogPickerProps['top']
  /** Kept by a screen that can close or swap the bar before the offer is answered. */
  offered?: ReturnType<typeof useOffered>
}

/** `values` set on `group`, or without one on `session`, whose distance is that of its targets too. */
const setAt = (session: Session, group: ShotGroup | undefined, values: SetupChange): Session => {
  if (group) return withSetupAt(session, group.id, values)
  const { distance, ...rest } = values
  return withSetup(distance === undefined ? session : withDistance(session, distance), rest)
}

/** Whether `group` is to be asked for its face once `picked` is its discipline: a photo saved without one left it open, but not where the user has cleared it. */
const leavesFace = (group: ShotGroup, picked: Discipline | undefined): boolean =>
  group.shots.length > 0 && !group.suggestedFaceId && facesOf(picked).length > 1

/** Sets or clears the discipline of `session`, from its `group` or for all of it, and keeps what the one just picked offers. */
function useDisciplinePick({ session, group, change, offered }: Omit<SetupBarProps, keyof Suggested>) {
  const t = useText()
  const disciplines = useDisciplines()
  const faces = useTargetFaces()
  const own = useOffered()
  const [picked, setPicked] = offered ?? own
  const now: Setup = group ?? withSetup({}, { disciplineId: disciplineOf(session), distance: distanceOf(session) })
  return {
    // Undo may take the discipline back: its offer goes with it
    offer: picked?.disciplineId === now.disciplineId ? picked?.offer : undefined,
    endOffer: () => setPicked(undefined),
    pick: (id: string | undefined) => {
      const next = id === undefined ? undefined : findById(disciplines ?? [], id)
      const set = (s: Session) => (group ? withSetupAt(s, group.id, { disciplineId: id }) : withDiscipline(s, id))
      const { groups } = set(session)
      const changed = groups.filter((g, i) => g.disciplineId !== session.groups[i]?.disciplineId)
      const text = groups.every((g) => g.disciplineId === id)
        ? t('session.disciplineChanged')
        : t('session.disciplineChangedAt', { n: changed.length })
      const hasStages = next && faces && stageDistances(next, faces).length > 1
      const asked = (g: ShotGroup) => {
        if (g.disciplineId !== id) return g
        const again = hasStages ? withAsked(g, 'distance') : g
        return leavesFace(g, next) ? withAsked(again) : again
      }
      change(
        (s) => {
          const after = set(s)
          return { ...after, groups: after.groups.map(asked) }
        },
        changed.some((g) => g.id !== group?.id)
          ? { done: { text, action: t('undo.discipline'), focus: focusTitle } }
          : undefined,
      )
      const offer = next && offerOf(next, now, group !== undefined, faces)
      setPicked(offer && { disciplineId: next.id, offer })
    },
  }
}

/** The discipline of a session in one row, for all its groups; on the screen of a `group` that of the group. */
export function SessionDiscipline(props: Omit<SetupBarProps, 'column' | 'asksFace' | 'cartridges' | 'faces'>) {
  const { session, group, suggested, from, change } = props
  const t = useText()
  const { offer, endOffer, pick } = useDisciplinePick(props)
  const differs = !group && disciplinesIn(session).length > 1
  const mark = differs ? undefined : from.disciplineId && t(`setup.from.${from.disciplineId}`)
  // an earlier session says nothing where the targets do
  const byTargets = useSaidByTargets(session)
  return (
    <>
      <DisciplinePicker
        place={{ session, group }}
        value={group ? group.disciplineId : disciplineOf(session)}
        suggestion={differs ? undefined : suggested.disciplineId}
        mark={mark}
        empty={differs ? t('session.disciplines') : undefined}
        clears={!group && disciplinesIn(session).length > 0}
        onChange={pick}
        {...(!group && byTargets)}
      />
      {/* the whole width where the picker stands beside something */}
      <Box aria-live="polite" style={{ gridColumn: '1 / -1' }}>
        {offer && (
          <OfferNote
            offer={offer}
            onUse={() => {
              change((s) => setAt(s, group, offer))
              endOffer()
            }}
            onKeep={endOffer}
          />
        )}
      </Box>
    </>
  )
}

export function SetupBar(props: SetupBarProps): ReactElement {
  const { session, group, suggested, from, change, asksFace = true, column = false } = props
  const t = useText()
  const bar = useRef<HTMLDivElement>(null)
  const now: Setup = group ?? session
  const place = { session, group }
  const { offer, endOffer, pick } = useDisciplinePick(props)
  const set = (values: SetupChange) => change((s) => setAt(s, group, values))
  const ofValue = useOfValue(from)
  /** For a button that goes with what it sets. */
  const setFromBar = (values: SetupChange) => {
    bar.current?.focus({ preventScroll: true })
    set(values)
  }
  return (
    <Box role="group" aria-label={t('setup.label')} ref={bar} tabIndex={-1}>
      <SimpleGrid cols={column ? 1 : 2} spacing={4}>
        <CartridgePicker
          place={place}
          value={now.cartridgeId}
          suggestion={suggested.cartridgeId}
          {...ofValue('cartridgeId')}
          top={props.cartridges}
          onChange={(id) => set({ cartridgeId: id })}
        />
        {group && (
          <FacePicker
            place={place}
            value={group.faceId}
            suggestion={suggested.faceId}
            {...ofValue('faceId')}
            top={props.faces}
            onChange={(id) => set({ faceId: id })}
          />
        )}
        {group && (
          <DistancePicker
            place={place}
            value={group.distance}
            suggestion={suggested.distance}
            {...ofValue('distance')}
            onChange={(m) => set({ distance: m === undefined ? undefined : si(m) })}
          />
        )}
        {group && (
          <DisciplinePicker
            place={place}
            value={group.disciplineId}
            suggestion={suggested.disciplineId}
            {...ofValue('disciplineId')}
            onChange={pick}
            // it comes with a distance and a face of its own suggestion
            onConfirm={(id) => set({ disciplineId: id })}
          />
        )}
      </SimpleGrid>
      {Object.keys(suggested).length > 1 && (
        <Button variant="default" fullWidth mt={4} onClick={() => setFromBar(suggested)}>
          {t('setup.useAll')}
        </Button>
      )}
      <LiveNotes
        {...{ now, offer }}
        onAnswer={(used) => {
          if (used) set(used)
          endOffer()
        }}
      >
        {group && asksFace && (
          <FaceQuestion {...{ session, group, suggested }} onPick={(faceId) => setFromBar({ faceId })} />
        )}
      </LiveNotes>
    </Box>
  )
}
