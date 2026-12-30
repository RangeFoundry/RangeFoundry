/** A photo without a known face, where one sheet may hold several groups: the question what is on it, then its points of aim, its holes and what each group was shot with. */
import { Button, Stack, Text, UnstyledButton } from '@mantine/core'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { shownTo, useText } from '@rangefoundry/range-ui'
import {
  partOf,
  type Session,
  type Setup,
  type Group as ShotGroup,
  setupKeys,
  withSetup,
} from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { sheetGoal } from '../save-unsaved.ts'
import { useSettings } from '../settings.tsx'
import type { Change } from '../undo.tsx'
import { type MainStep, SaveShots, type Saving } from './AddShots.tsx'
import { Status } from './ChoosePhoto.tsx'
import { sizeRead } from './HoleSize.tsx'
import type { OpenedPhoto } from './protocol.ts'
import { usePointsStep, useSheetPicture } from './SheetPoints.tsx'
import { useLoadsStep } from './SheetValues.tsx'
import type { PhotoState } from './use-photo.ts'
import { type SavedSheet, type SheetOf, type SheetState, type SheetStep, sheetShots, useSheet } from './use-sheet.ts'

/** What the user says is on the sheet; `one`: the group goes on as any other. */
export type SheetKind = 'one' | SheetOf
const kinds = ['one', 'several', 'ladder', 'ammunition'] as const satisfies readonly SheetKind[]

/** What the head of the page says of the sheet. */
export interface SheetHead {
  of: SheetOf
  title: string
  step: string
}

export interface SheetProps {
  /** Undefined until the user has said it. */
  kind: SheetOf | undefined
  /** Those of the face on the photo, once the user wants a group for each of them. */
  bulls?: TargetFace['bulls']
  onKind: (kind: SheetKind | undefined) => void
  onHead: (head: SheetHead | undefined) => void
  onSheet: (sheet: SavedSheet) => void
  /** What is suggested for all groups. */
  suggested: Setup
  onChange: Change<Session>
}

export interface SheetScreenProps extends SheetProps {
  p: PhotoState
  photo: OpenedPhoto & { src: string }
  session: Session
  group: ShotGroup
  saving: Saving
  /** Calls `ask` once all that saving confirms was in view in the `panel`. */
  saveSeen: (ask: () => void) => void
  panel: RefObject<HTMLDivElement | null>
  /** What makes the holes hard to find on this photo. */
  hints: ReactNode
  /** What becomes of the photos to check after this one. */
  rest: ReactNode
  onSkip: (() => void) | undefined
  onKeep: () => void
  onLeave: () => void
  onDistance: (m: number | undefined) => void
  onPickFace: (face: TargetFace) => void
  onSetup: () => void
  onRetake: () => void
  area: RefObject<HTMLDivElement | null>
}

/** What one step shows: the photo, what stands under it, and the buttons of the bar. */
export interface StepView {
  view: ReactElement
  panel: ReactNode
  first: MainStep
  other?: MainStep | undefined
  /** What stands below the bar's button. */
  below?: ReactNode
  /** The photo is only there to look at: a phone leaves it out. */
  isPast?: boolean
}

function Question({ onKind }: Pick<SheetProps, 'onKind'>): ReactElement {
  const t = useText()
  return (
    <Stack gap={6} role="group" aria-label={t('sheet.kind')}>
      <Text fw={700}>{t('sheet.kind')}</Text>
      {kinds.map((kind) => (
        <UnstyledButton key={kind} className="sheet-choice" onClick={() => onKind(kind)}>
          <Text span display="block" fw={700} lh={1.3}>
            {t(`sheet.${kind}`)}
          </Text>{' '}
          <Text span display="block" size="sm" c="dimmed" lh={1.3}>
            {t(`sheet.${kind}.text`)}
          </Text>
        </UnstyledButton>
      ))}
    </Stack>
  )
}

const stepNames = {
  scale: 'sheet.scale',
  points: 'sheet.points',
  holes: 'sheet.holes',
  loads: 'sheet.loads',
} as const satisfies Record<SheetStep, string>

/** Tells the head of the page what is on the sheet and at which step the user is. */
function useHead({ kind, onHead }: SheetScreenProps, step: SheetStep): void {
  const t = useText()
  useEffect(() => {
    const ofStep = step === 'loads' && kind === 'ammunition' ? 'setup.ammunition' : stepNames[step]
    onHead(kind && { of: kind, title: t(`sheet.${kind}`), step: t(ofStep) })
  }, [kind, step, onHead, t])
  useEffect(() => () => onHead(undefined), [onHead])
}

/** Saves the groups once: their pictures take a moment. */
function useSave({ p, group, kind, bulls, saving, saveSeen, onSheet }: SheetScreenProps) {
  const [isSaving, setSaving] = useState(false)
  /** A second tap can come before the button is drawn disabled. */
  const begun = useRef(false)
  /** What saving confirmed when all of it was in view: a value that is another one by the last step is not confirmed. */
  const seen = useRef<Setup>({})
  const save = async (...what: [Parameters<typeof sheetShots>[1], Parameters<typeof sheetShots>[2]]) => {
    if (begun.current || !kind) return
    begun.current = true
    setSaving(true)
    const groups = await sheetShots({ p, group }, ...what)
    if (!bulls) return onSheet({ of: kind, groups })
    // in a test of ammunition a number left open stays so
    const isSeen = (key: (typeof setupKeys)[number]) =>
      seen.current[key] === saving.confirms[key] &&
      (key !== 'ammunitionId' || (kind !== 'ammunition' && seen.current.lot === saving.confirms.lot))
    const confirmed = withSetup({}, partOf(saving.confirms, setupKeys.filter(isSeen)))
    const faceId = group.faceId === undefined ? p.scale?.face?.id : undefined
    onSheet({ of: kind, groups, faceId, confirmed, hole: sizeRead(p) })
  }
  return {
    isSaving,
    save,
    saveSeen: (then: () => void) =>
      saveSeen(() => {
        seen.current = saving.confirms
        then()
      }),
  }
}

/** Asks about a scale by which no bullet made the holes, before anything goes on by it. */
function useTinyStep({ step, tinyHoles, changeScale }: SheetState, view: ReactElement): StepView | undefined {
  const t = useText()
  const { display } = useSettings()
  const { tiny, isRight } = tinyHoles
  if (tiny === undefined || step === 'scale') return undefined
  const size = shownTo('length', display, tiny, display.units.length.symbol === 'in' ? 2 : 1).replaceAll(' ', '\u00a0')
  return {
    view,
    panel: (
      <>
        <Text role="alert">{t('test.tinyHoles', { size })}</Text>
        {/* its words are too long for the bar on a small phone */}
        <Button variant="default" onClick={isRight}>
          {t('photo.scaleIsRight')}
        </Button>
      </>
    ),
    first: { words: t('photo.setScale'), onClick: changeScale },
  }
}

export function SheetScreen(props: SheetScreenProps): ReactElement {
  const { p, session, group, kind, onKind, area } = props
  const t = useText()
  const sheet = useSheet(p, kind, props.bulls)
  const { step } = sheet
  useHead(props, step)
  const ofSave = useSave(props)
  const goal = sheetGoal(session, group.id, kind)
  const toSave = { ...props, sheet, goal, ...ofSave }
  const ofPoints = usePointsStep(toSave)
  const picture = useSheetPicture(toSave)
  const ofLoads = useLoadsStep(toSave, picture)
  // each step begins at the top, also where a phone leaves out the photo
  const at = kind && step
  useEffect(() => {
    if (at) window.scrollTo(0, 0)
  }, [at])
  const ofQuestion: StepView = {
    view: picture,
    panel: (
      <>
        {props.hints}
        <Question onKind={onKind} />
      </>
    ),
    first: { words: t('group.newPhoto'), isMain: false, onClick: props.onRetake },
    below: props.rest && (
      <Text size="sm" c="dimmed">
        {props.rest}
      </Text>
    ),
  }
  const ofStep = step === 'loads' ? ofLoads : ofPoints
  // a photo for a session of such a test skips the question: its first step says them
  const [first] = useState(kind && step)
  const ofTiny = useTinyStep(sheet, picture)
  const now = kind === undefined ? ofQuestion : (ofTiny ?? ofStep)
  return (
    <>
      <div
        className="photo-check-area"
        ref={area}
        tabIndex={-1}
        data-sheet={kind === undefined ? 'kind' : step}
        data-past={now.isPast || undefined}
      >
        <div className="photo-check-view">{now.view}</div>
      </div>
      <Stack ref={props.panel} className="photo-check-panel" gap={6}>
        <Status p={p} brief />
        {kind !== undefined && step === first && props.hints}
        {now.panel}
      </Stack>
      <SaveShots {...props} first={now.first} other={now.other} needs={null} hasOld={false} onSave={() => undefined} />
      {now.below && (
        <Stack className="photo-check-side" gap="xs">
          {now.below}
        </Stack>
      )}
    </>
  )
}
