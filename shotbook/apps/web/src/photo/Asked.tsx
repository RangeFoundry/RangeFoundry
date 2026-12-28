/** The questions right above the button that saves: which target face the photo shows, and from how far it was shot; and in a line the other values. */
import { Box, Button, Group, Text, UnstyledButton, VisuallyHidden } from '@mantine/core'
import { foundNothing } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { colon, shown, unbrokenName, useText } from '@rangefoundry/range-ui'
import type { Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useTargetFaces } from '../catalog.ts'
import { openSetup } from '../focus-title.ts'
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

const isKnown = <T,>(value: T | undefined, ...said: (T | undefined)[]) => value !== undefined && said.includes(value)

/** What to ask for `group`: what nobody has said yet, before this photo, on the target before or for all photos. It stays once it is answered. */
export function useAsked({ p, session, group, saving }: AskedProps) {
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
export type Asked = ReturnType<typeof useAsked>

/** An answer to tap; one only suggested looks so, until the user taps it or saves. */
function Answer(props: {
  is: 'set' | 'suggested' | undefined
  onClick: () => void
  children: ReactNode
}): ReactElement {
  const t = useText()
  return (
    <UnstyledButton
      className="photo-check-answer"
      aria-pressed={props.is === 'set'}
      data-suggested={props.is === 'suggested' || undefined}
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

/** The face the photo shows and the likeliest of those that look the same, as they were before the user chose one, or that in place of the second. */
function useOffered({ p, group }: Pick<AskedProps, 'p' | 'group'>, all: readonly TargetFace[]): TargetFace[] {
  const inOrder = useOfferOrder(p, group)
  const [alike] = inOrder(p.scale?.alternatives ?? [])
  const now = [p.scale?.face?.id, alike?.id].filter((id) => id !== undefined)
  const [kept, setKept] = useState(now)
  // the order must not change under the finger that chose
  if (group.faceId === undefined && kept.join() !== now.join()) setKept(now)
  const { faceId } = group
  const ids = faceId === undefined || kept.includes(faceId) ? kept : [...kept.slice(0, 1), faceId]
  return ids.flatMap((id) => findById(all, id) ?? [])
}

function WhichFace(props: AskedProps & { onPickFace: (face: TargetFace) => void }): ReactElement {
  const { p, session, group, saving, onPickFace } = props
  const t = useText()
  const all = useTargetFaces() ?? []
  const offered = useOffered(props, all)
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
        <Text size="sm" lh={1.3}>
          {scaleText(p.scale, t)}
        </Text>
      )}
      <div id={faceQuestion} className="photo-check-answers" role="group" aria-label={t('photo.whichFace')}>
        {offered.map((face, i) => (
          <Answer key={face.id} is={isOf(face.id)} onClick={() => pick(face)}>
            <ShortName face={face} all={all} />{' '}
            {(i === 0 || p.scale?.alternatives?.some((f) => f.id === face.id)) && (
              <small>{t(i === 0 ? 'setup.from.photo' : 'photo.looksSame')}</small>
            )}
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
const inLine = ['faceId', 'distance', 'cartridgeId', 'weaponId'] as const

/** The values nobody is asked for: those set, those saving confirms, and the names of the missing ones, with the way to change them. */
function OtherValues({ session, group, saving, asked }: AskedProps & { asked: Asked }): ReactElement {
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
  const all = Object.values(valuesOf(confirms)).filter(Boolean).join(' · ')
  return (
    <Group gap="0 xs" justify="space-between">
      <Box flex="1 1 8rem" miw={0}>
        {/* read with the button that saves */}
        <VisuallyHidden id="photo-check-confirms">
          {all && (
            <>
              <span>{t('photo.confirms')}</span> <span>{all}</span>
            </>
          )}
        </VisuallyHidden>
        {(set || severalText) && (
          <Text size="sm" fw={700} lh={1.3}>
            {[set, severalText].filter(Boolean).join(' · ')}
          </Text>
        )}
        {suggested && (
          <Text data-suggested size="sm" lh={1.3}>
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
      <Button variant="subtle" px={6} flex="none" onClick={openSetup}>
        {t(missing.length > 0 ? 'photo.give' : 'photo.changeValues')}
      </Button>
    </Group>
  )
}

/** All that saving confirms, and what is still open. */
export function Values(
  props: AskedProps & {
    asked: Asked
    onPickFace: (face: TargetFace) => void
    onDistance: (m: number | undefined) => void
  },
): ReactElement {
  const { asked } = props
  return (
    <div className="photo-check-values">
      {(asked.face || asked.distance) && (
        <div className="photo-check-ask">
          {asked.face && <WhichFace {...props} />}
          {asked.distance && <WhichDistance {...props} />}
        </div>
      )}
      <OtherValues {...props} />
    </div>
  )
}
