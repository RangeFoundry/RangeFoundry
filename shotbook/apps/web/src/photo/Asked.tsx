/** What the shots of a photo are saved with, right above the button that does it: the target face, and in a line the values the session says. */
import { Button, Text, VisuallyHidden } from '@mantine/core'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { type ChoiceSection, colon, unbrokenName, useText } from '@rangefoundry/range-ui'
import type { Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import type { ReactElement, ReactNode } from 'react'
import { useOfferOrder } from '../alike-faces.ts'
import { useBook } from '../book.tsx'
import { useTargetFaces } from '../catalog.ts'
import { useReason } from '../OpenValues.tsx'
import { FacePicker } from '../SetupBar.tsx'
import { hasStatistics } from '../setup.ts'
import { useSetupValues } from '../setup-text.ts'
import { useNoSingleText } from '../stages.ts'
import type { Saving } from './AddShots.tsx'
import { scaleText } from './Faces.tsx'
import type { PhotoState } from './use-photo.ts'

/** The ways to a face, for {@link openFaces}. */
const faceButtons = 'photo-check-face'

/** Opens the list of all faces. */
export const openFaces = (): void =>
  document.querySelector<HTMLElement>(`#${faceButtons} > .mantine-Button-root:last-child`)?.click()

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

/** What the row says of the `face` that counts, and of the one `seen` on the photo. */
function FaceWords(props: {
  face: TargetFace | undefined
  seen: TargetFace | undefined
  all: readonly TargetFace[]
  /** The search is not sure of it, and nobody chose it. */
  isGuess: boolean
}): ReactElement {
  const { face, seen, all, isGuess } = props
  const t = useText()
  if (face)
    return (
      <>
        {isGuess && `${t('photo.probably')} `}
        <ShortName face={face} all={all} />
        {!isGuess && face.id === seen?.id && `, ${t('photo.fromPhoto')}`}
      </>
    )
  return seen ? <b>{t('photo.whichFace')}</b> : <>{`${t('setup.face')}${colon(t)}${t('setup.notGiven')}`}</>
}

/** That the rings on the photo do not match the face, or not quite: saving says yes to it, so it has to be seen first. */
function Doubt({ scale }: Pick<PhotoState, 'scale'>): ReactElement | null {
  const t = useText()
  if (!scale?.misfit && !scale?.face?.approximate) return null
  return (
    <Text data-confirmed size="sm" lh={1.3}>
      {scaleText(scale, t)}
    </Text>
  )
}

/** The faces to list first: the one the app found, which leads, and those that look the same; one alone only while the row `asks`. */
function useFirstFaces({ scale }: PhotoState, group: ShotGroup, asks: boolean): ChoiceSection | undefined {
  const t = useText()
  const found = scale?.face?.id
  const alike = useOfferOrder(group, found)(scale?.alternatives ?? []).map((f) => f.id)
  if (found === undefined || (alike.length === 0 && !asks)) return undefined
  return { title: t(alike.length > 0 ? 'photo.faces.sameRings' : 'setup.suggestion'), ids: [found, ...alike] }
}

/** The face the rings count by, with where it comes from and the way to another; of one that saving does not confirm, as the photo is blurred, a face of another size fits as well or it is none of the discipline, the question. */
function FaceRow(props: ValuesProps): ReactElement {
  const { p, session, group, saving, onPickFace } = props
  const t = useText()
  const all = useTargetFaces() ?? []
  const { scale } = p
  const seen = findById(all, scale?.face?.id ?? '')
  const face = findById(all, group.faceId ?? saving.confirms.faceId ?? '')
  const asks = face === undefined && seen !== undefined
  const pick = (picked: TargetFace) => {
    if (picked.id === seen?.id) p.acceptScale()
    else onPickFace(picked)
  }
  const top = useFirstFaces(p, group, asks)
  return (
    <div className="photo-check-row" data-asks={asks || undefined}>
      <div>
        <Text size="sm" lh={1.3}>
          <FaceWords {...{ face, seen, all }} isGuess={p.isGuess && group.faceId === undefined} />
        </Text>
        <Doubt scale={scale} />
      </div>
      <div id={faceButtons} role="group" aria-label={t('photo.whichFace')}>
        {asks && (
          <Button variant="default" px={6} onClick={() => pick(seen)}>
            <span>
              <ShortName face={seen} all={all} />
            </span>
          </Button>
        )}
        <FacePicker
          place={{ session, group }}
          value={group.faceId}
          action={t(face ? 'photo.changeValues' : 'photo.anotherFace')}
          top={top}
          onChange={(id, added) => {
            const picked = added ?? findById(all, id ?? '')
            if (picked) pick(picked)
          }}
        />
      </div>
    </div>
  )
}

const inLine = ['distance', 'cartridgeId', 'disciplineId', 'weaponId', 'ammunitionId'] as const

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

interface ValuesProps {
  p: PhotoState
  session: Session
  group: ShotGroup
  saving: Saving
  /** The button that saves confirms what is suggested: not while there is nothing to save, or another step comes first. */
  confirms: boolean
  onSetup: (() => void) | undefined
  onPickFace: (face: TargetFace) => void
}

/** What is set for the group besides the face, and what the session says, which saving confirms; what is missing is asked for nowhere here. */
function OtherValues({ session, group, saving, confirms: isConfirmed, onSetup }: ValuesProps): ReactElement {
  const t = useText()
  const { confirms, why } = saving
  const reason = useReason()
  const valuesOf = useSetupValues()
  const severalText = useNoSingleText()(session, group)
  const textOf = (setup: Setup) => {
    const values = valuesOf(setup)
    return inLine.flatMap((key) => values[key] ?? []).join(' · ')
  }
  const set = [textOf(group), severalText].filter(Boolean).join(' · ')
  const suggested = textOf(confirms)
  // who gives them finds the way to them also while there is none
  const isEmpty = !set && !suggested && !why
  const isAsked = hasStatistics(useBook().file)
  return (
    <>
      {isConfirmed && <Confirms values={confirms} />}
      {(!isEmpty || (isAsked && onSetup)) && (
        <div className="photo-check-row">
          <div>
            {isEmpty && (
              <Text size="sm" lh={1.3}>
                {t('setup.statistics')}
              </Text>
            )}
            {set && (
              <Text size="sm" fw={700} lh={1.3}>
                {set}
              </Text>
            )}
            {suggested && (
              <Text size="sm" lh={1.3}>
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
          </div>
          {onSetup && (
            <Button id={setupButton} variant="default" onClick={onSetup}>
              {t(isEmpty ? 'details.add' : 'photo.changeValues')}
            </Button>
          )}
        </div>
      )}
    </>
  )
}

/** What the shots are saved with: the face, the other values, which saving confirms, then `children`. */
export function Values(props: ValuesProps & { children?: ReactNode }): ReactElement {
  return (
    <div className="photo-check-values">
      <FaceRow {...props} />
      <OtherValues {...props} />
      {props.children}
    </div>
  )
}
