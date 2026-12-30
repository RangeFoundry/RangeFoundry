/** The questions right above the button that saves: which target face the photo shows, and from how far it was shot; and in a line the other values. */
import { Box, Button, Group, Text, UnstyledButton, VisuallyHidden } from '@mantine/core'
import { foundNothing } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { colon, shown, unbrokenName, useText } from '@rangefoundry/range-ui'
import type { Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useTargetFaces } from '../catalog.ts'
import { useReason } from '../OpenValues.tsx'
import { targetBefore } from '../photo-suggestions.ts'
import { DistancePicker, FacePicker, useDistances } from '../SetupBar.tsx'
import { useSettings } from '../settings.tsx'
import { useSetupValues } from '../setup-text.ts'
import { useNoSingleText } from '../stages.ts'
import { useBatch } from '../unsaved.ts'
import { isSaid, type Saving } from './AddShots.tsx'
import { scaleText, useOfferOrder, useTwoFaces } from './Faces.tsx'
import type { PhotoState } from './use-photo.ts'

/** The question for the face, for {@link openFaces}. */
const faceQuestion = 'photo-check-face'

/** Opens the list of all faces. */
export const openFaces = (): void =>
  document.querySelector<HTMLElement>(`#${faceQuestion} > .mantine-Button-root`)?.click()

interface AskedProps {
  p: PhotoState
  session: Session
  group: ShotGroup
  saving: Saving
}

/** The faces to offer for the photo `src`, and what they stand there by. */
interface Offered {
  src: string
  ids: string[]
  /** The one the photo itself suggested, if any. */
  seen: string | undefined
  /** Those that look the same. */
  alike: string[]
}

/** What `p` offers now; of no photo while it is searched. */
function offeredNow(
  { photo, scale, busy }: PhotoState,
  { faceId }: ShotGroup,
  inOrder: ReturnType<typeof useOfferOrder>,
): Offered {
  const alike = scale?.alternatives ?? []
  const shows = scale?.face?.id
  return {
    src: (scale && busy === undefined && photo?.src) || '',
    ids: [shows, inOrder(alike)[0]?.id].filter((id) => id !== undefined),
    // the group's own is said by the user
    seen: faceId === undefined ? shows : undefined,
    alike: alike.map((f) => f.id),
  }
}

/** The face the photo shows and the likeliest of those that look the same, as they were before the user chose one, or that in place of the second. */
function useOffered({ p, group }: Pick<AskedProps, 'p' | 'group'>): Offered {
  const { faceId } = group
  const now = offeredNow(p, group, useOfferOrder(p, group))
  const [kept, setKept] = useState(now)
  // the order must not change under the finger that chose
  const isNew = now.src !== '' && (faceId === undefined || kept.src !== now.src)
  if (isNew && JSON.stringify(kept) !== JSON.stringify(now)) setKept(now)
  const { ids } = kept
  return faceId === undefined || ids.includes(faceId) ? kept : { ...kept, ids: [...ids.slice(0, 1), faceId] }
}

const isKnown = <T,>(value: T | undefined, ...said: (T | undefined)[]) => value !== undefined && said.includes(value)

/** What to ask for `group`: what nobody has said yet, before this photo, on the target before or for all photos. It stays once it is answered. */
export function useAsked(props: AskedProps) {
  const asks = useOpen(props)
  const offered = useOffered(props)
  const { faceId, distance } = props.group
  const [first] = useState({ faceId, distance })
  const [before, setBefore] = useState(asks)
  const isAnswered = faceId !== first.faceId || distance !== first.distance
  if (!isAnswered && (before.face !== asks.face || before.distance !== asks.distance)) setBefore(asks)
  const differs = useTwoFaces(props.p.scale, props.group) !== undefined
  const stays = isAnswered && props.p.scale?.face !== undefined && !differs
  return {
    face: asks.face || (stays && before.face),
    distance: asks.distance || (stays && before.distance),
    offered,
  }
}
export type Asked = ReturnType<typeof useAsked>

/** What of that is open, as the values are now. */
function useOpen({ p, session, group, saving }: AskedProps): { face: boolean; distance: boolean } {
  const [first] = useState({ group, session })
  const batch = useBatch()
  const differs = useTwoFaces(p.scale, group) !== undefined
  if (!p.scale || foundNothing(p.scale)) return { face: false, distance: false }
  const { confirms } = saving
  const before = targetBefore(session, group)
  const { faceId, distance } = { ...confirms, ...group }
  const isSure = !p.isGuess || isSaid(p.scale, confirms, before)
  return {
    // of two faces another line asks
    face: p.scale.face !== undefined && !differs && !(isSure && isKnown(faceId, first.group.faceId, before?.faceId)),
    distance:
      !first.group.leftOpen?.includes('distance') &&
      !isKnown(distance, first.group.distance, first.session.distance, before?.distance, batch?.setup.distance),
  }
}

/** An answer to tap; one only suggested looks so, until the user taps it or saves. */
function Answer(props: {
  is: 'set' | 'suggested' | undefined
  /** The scale is a guess by this one, which saving confirms also where it is set. */
  isGuess?: boolean | undefined
  onClick: () => void
  children: ReactNode
}): ReactElement {
  const t = useText()
  return (
    <UnstyledButton
      className="photo-check-answer"
      aria-pressed={props.is === 'set'}
      data-suggested={props.is === 'suggested' || undefined}
      data-confirmed={props.is === 'suggested' || (props.is === 'set' && props.isGuess) || undefined}
      onClick={props.onClick}
    >
      {props.children}
      {props.is === 'suggested' && <VisuallyHidden component="span"> ({t('setup.suggestion')})</VisuallyHidden>}
    </UnstyledButton>
  )
}

/** A name without the distance or the use behind its comma, where it still tells the face from all others. */
function ShortName({ face, all }: { face: TargetFace; all: readonly TargetFace[] }): ReactElement {
  const [short = '', ...rest] = face.name.split(', ')
  const isClear = /\d/.test(short) && !all.some((f) => f.id !== face.id && f.name.split(', ')[0] === short)
  if (!isClear || rest.length === 0) return <b>{unbrokenName(face.name)}</b>
  return (
    <>
      <b aria-hidden>{unbrokenName(short)}</b>
      <VisuallyHidden component="span">{face.name}</VisuallyHidden>
    </>
  )
}

function WhichFace(props: AskedProps & { offered: Offered; onPickFace: (face: TargetFace) => void }): ReactElement {
  const { p, session, group, saving, offered, onPickFace } = props
  const t = useText()
  const all = useTargetFaces() ?? []
  const pick = (face: TargetFace) => {
    if (face.id === p.scale?.face?.id) p.acceptScale()
    else onPickFace(face)
  }
  const isOf = (id: string) => {
    if (id === group.faceId) return 'set'
    return id === saving.confirms.faceId ? 'suggested' : undefined
  }
  return (
    <div>
      <Text size="sm" fw={700}>
        {t('photo.whichFace')}
      </Text>
      {(p.scale?.misfit || p.scale?.face?.approximate) && (
        <Text data-confirmed size="sm" lh={1.3}>
          {scaleText(p.scale, t)}
        </Text>
      )}
      <div id={faceQuestion} className="photo-check-answers" role="group" aria-label={t('photo.whichFace')}>
        {offered.ids
          .flatMap((id) => findById(all, id) ?? [])
          .map((face) => (
            <Answer key={face.id} is={isOf(face.id)} isGuess={p.isGuess} onClick={() => pick(face)}>
              <ShortName face={face} all={all} /> {face.id === offered.seen && <small>{t('setup.from.photo')}</small>}
              {offered.alike.includes(face.id) && <small>{t('photo.looksSame')}</small>}
            </Answer>
          ))}
        <FacePicker
          place={{ session, group }}
          value={group.faceId}
          action={t('photo.anotherFace')}
          top={
            p.scale?.alternatives && {
              title: t('photo.faces.sameRings'),
              ids: p.scale.alternatives.map((f) => f.id),
            }
          }
          onChange={(id, added) => {
            const face = added ?? findById(all, id ?? '')
            if (face) pick(face)
          }}
        />
      </div>
    </div>
  )
}

/** So many distances fit one row of a phone, with the way to any other. */
const offeredDistances = 4

function WhichDistance(props: AskedProps & { onDistance: (m: number | undefined) => void }): ReactElement {
  const { session, group, saving, onDistance } = props
  const t = useText()
  const { display } = useSettings()
  const name = (m: number) => shown('range', display, m)
  const { faceId, distance } = { ...saving.confirms, ...group }
  // what the face is shot at comes first
  const place = { session, group: { ...group, ...(faceId !== undefined && { faceId }) } }
  const usual = useDistances(place, name)
    .flatMap(({ distances }) => distances)
    .slice(0, offeredDistances)
  const isIn = distance === undefined || usual.some((m) => name(m) === name(distance))
  const all = isIn ? usual : [...usual.slice(0, -1), distance]
  const severalText = useNoSingleText()(session, group)
  return (
    <div>
      <Text size="sm" fw={700}>
        {t('photo.whichDistance')}
      </Text>
      <div className="photo-check-answers" role="group" aria-label={t('photo.whichDistance')}>
        {all
          .toSorted((a, b) => a - b)
          .map((m) => {
            const isNow = distance !== undefined && name(m) === name(distance)
            const how = group.distance === undefined ? 'suggested' : 'set'
            return (
              <Answer key={m} is={isNow ? how : undefined} onClick={() => onDistance(m)}>
                <b>{name(m)}</b>
              </Answer>
            )
          })}
        <DistancePicker
          place={place}
          value={group.distance}
          suggestion={undefined}
          action={severalText ?? t('photo.anotherDistance')}
          onChange={onDistance}
        />
      </div>
    </div>
  )
}

const names = {
  faceId: 'setup.face',
  distance: 'setup.distance',
  cartridgeId: 'setup.cartridge',
  disciplineId: 'setup.discipline',
} as const
const inLine = ['faceId', 'distance', 'cartridgeId', 'disciplineId', 'weaponId', 'ammunitionId'] as const

/** The button that opens the setup of the group. */
const setupButton = 'photo-check-setup'
export const isSetupButton = (e: Element): boolean => e.id === setupButton
export const findSetupButton = (): HTMLElement | null => document.getElementById(setupButton)

/** What the button that saves is read with: `values`, which it confirms. */
const Confirms = ({ values }: { values: Setup }): ReactElement => {
  const t = useText()
  const all = Object.values(useSetupValues()(values)).filter(Boolean).join(' · ')
  return (
    <VisuallyHidden id="photo-check-confirms">
      {all && (
        <>
          <span>{t('photo.confirms')}</span> <span>{all}</span>
        </>
      )}
    </VisuallyHidden>
  )
}

interface OtherProps extends AskedProps {
  asked: Asked
  /** The button that saves confirms what is suggested: not while there is nothing to save, or another step comes first. */
  confirms: boolean
  onSetup: (() => void) | undefined
}

/** The way to the setup, where there is one. */
const SetupButton = ({ onSetup, children }: Pick<OtherProps, 'onSetup'> & { children: string }): ReactElement | null =>
  onSetup ? (
    <Button id={setupButton} variant="subtle" px={6} flex="none" onClick={onSetup}>
      {children}
    </Button>
  ) : null

/** The values nobody is asked for: those set, those suggested, and the names of the missing ones, with the way to change them. */
function OtherValues({ session, group, saving, asked, confirms: isConfirmed, onSetup }: OtherProps): ReactElement {
  const t = useText()
  const { confirms, why } = saving
  const reason = useReason()
  const valuesOf = useSetupValues()
  const severalText = useNoSingleText()(session, group)
  const textOf = (setup: Setup) => {
    const values = valuesOf(setup)
    return inLine
      .filter((key) => !(key === 'faceId' && asked.face) && !(key === 'distance' && asked.distance))
      .flatMap((key) => values[key] ?? [])
      .join(' · ')
  }
  const isOpen = (key: keyof typeof names) => (group[key] ?? confirms[key]) === undefined
  const missing = [
    ...(isOpen('faceId') && !asked.face ? (['faceId'] as const) : []),
    ...(isOpen('distance') && !asked.distance && !severalText ? (['distance'] as const) : []),
    ...(isOpen('cartridgeId') ? (['cartridgeId'] as const) : []),
    // saving confirms none
    ...(group.disciplineId === undefined ? (['disciplineId'] as const) : []),
  ]
  const [set, suggested] = [textOf(group), textOf(confirms)]
  return (
    <Group gap="0 xs" justify="space-between">
      <Box flex="1 1 8rem" miw={0}>
        {isConfirmed && <Confirms values={confirms} />}
        {(set || severalText) && (
          <Text size="sm" fw={700} lh={1.3}>
            {[set, severalText].filter(Boolean).join(' · ')}
          </Text>
        )}
        {suggested && (
          <Text data-confirmed size="sm" lh={1.3}>
            {t('setup.suggestion')}
            {colon(t)}
            <b>{suggested}</b>
          </Text>
        )}
        {why && (
          <Text size="sm" lh={1.3}>
            {reason(why)}
          </Text>
        )}
        {missing.length > 0 && (
          <Text size="sm" c="dimmed" lh={1.3}>
            {`${t('session.open')}${colon(t)}${missing.map((key) => t(names[key])).join(', ')}`}
          </Text>
        )}
      </Box>
      <SetupButton onSetup={onSetup}>{t(missing.length > 0 ? 'photo.give' : 'photo.changeValues')}</SetupButton>
    </Group>
  )
}

/** All that saving confirms, and what is still open. */
export function Values(
  props: OtherProps & {
    onPickFace: (face: TargetFace) => void
    onDistance: (m: number | undefined) => void
  },
): ReactElement {
  const { asked } = props
  return (
    <div className="photo-check-values">
      {(asked.face || asked.distance) && (
        <div className="photo-check-ask">
          {asked.face && <WhichFace {...props} offered={asked.offered} />}
          {asked.distance && <WhichDistance {...props} />}
        </div>
      )}
      <OtherValues {...props} />
    </div>
  )
}
