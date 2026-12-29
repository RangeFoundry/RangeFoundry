/** The target of a group with its result: a tap picks out a shot; while its holes are changed, their editor stands in its place. */
import { Button, Group, Popover, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import {
  hasBulls,
  Sheet,
  TargetOptions,
  TargetView,
  type TargetZoom,
  useText,
  useWindow,
  WholeTargetButton,
} from '@rangefoundry/range-ui'
import { type Session, type Group as ShotGroup, shotFaceId } from '@rangefoundry/session-model'
import { type GroupStats, type RingScore, resultKey, sessionResults } from '@rangefoundry/session-stats'
import { type KeyboardEvent, type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { useBook } from './book.tsx'
import { useTargetFaces } from './catalog.ts'
import { EditHoles } from './LazyPhotoEntry.tsx'
import { useGroupLayout } from './layout.ts'
import type { Overlays } from './overlays.ts'
import type { PhotoOfGroup } from './photos.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { readStored, writeStored } from './stored.ts'
import { AnchorLink } from './ui.tsx'
import type { Change } from './undo.tsx'

/** The face with `id`; undefined without one, or while the `faces` load. */
export const faceOf = (id: string | undefined, faces: ReturnType<typeof useTargetFaces>) =>
  id === undefined || !faces ? undefined : findById(faces, id)

/** What the target shows, and the ways to change that. */
export interface TargetLook {
  zoom: TargetZoom
  /** The photo of the group, if any, lies behind the shots, not the drawing. */
  onPhoto: boolean
  setOnPhoto: (onPhoto: boolean) => void
}

const lastViewKey = 'shotbook.target-view'

/** Whether the photo lies behind the shots, remembered on the device. */
export function useOnPhoto(): [boolean, (onPhoto: boolean) => void] {
  const [onPhoto, setOnPhoto] = useState(() => readStored(lastViewKey) !== 'drawn')
  return [
    onPhoto,
    (next) => {
      setOnPhoto(next)
      writeStored(lastViewKey, next ? 'photo' : 'drawn')
    },
  ]
}

/** What lies behind the shots, the photo or the drawing. */
export function Background({ look }: { look: Pick<TargetLook, 'onPhoto' | 'setOnPhoto'> }): ReactElement {
  const t = useText()
  return (
    <Group className="look-chips" role="group" aria-label={t('target.background')}>
      <Button variant="default" aria-pressed={look.onPhoto} onClick={() => look.setOnPhoto(true)}>
        {t('look.photo')}
      </Button>
      <Button variant="default" aria-pressed={!look.onPhoto} onClick={() => look.setOnPhoto(false)}>
        {t('look.drawn')}
      </Button>
    </Group>
  )
}

/** Under the target: what lies behind the shots, and unless their holes are changed the whole target or the shots, and what of the values shows. */
export function LookChips(
  props: Omit<OnTargetProps, 'children'> & { look: TargetLook; hasPhoto: boolean; isEditing: boolean },
): ReactElement | null {
  const { look, hasPhoto, isEditing, ...ofTarget } = props
  const { change } = ofTarget
  const { shots } = ofTarget.group
  const background = hasPhoto && <Background look={look} />
  if (isEditing || shots.length === 0)
    return background || change ? (
      <Group className="look-chips">
        {background}
        {change}
      </Group>
    ) : null
  return (
    <ShowOnTarget {...ofTarget}>
      {background}
      <WholeTargetButton zoom={look.zoom} points={shots} />
    </ShowOnTarget>
  )
}

export interface TargetPanelProps {
  group: ShotGroup
  edit: Change<ShotGroup>
  /** `mark`: the shot on the target, when that had the focus. */
  onOpenShot: (index: number, mark?: SVGElement) => void
  /** The photo of the group kept on this device. */
  photo: PhotoOfGroup['photo']
  look: TargetLook
  /** The holes are being changed. */
  isEditing: boolean
  onEndEditing: () => void
  stats: GroupStats
  /** What is drawn of the values. */
  overlays: Overlays
  /** The ring score of each shot. */
  scores: readonly RingScore[] | undefined
  /** The discipline counts tenths, not whole rings. */
  countsTenths: boolean
  /** The index of the shot that is picked out. */
  selected: number | undefined
  onSelectShot: (index: number | undefined) => void
}

interface ShownOnTarget {
  session: Session
  group: ShotGroup
  stats: GroupStats
  overlays: Overlays
  /** The shots have a ring score. */
  scored: boolean
}

interface OnTargetProps extends ShownOnTarget {
  /** The other ways to look at the target, before this one. */
  children: ReactNode
  /** The button that changes the holes, at the end of the row; none where it stands elsewhere. */
  change: ReactNode
}

/** Chooses what the target shows: on a phone in a sheet, else in a box beside the target, both of which leave the target in view. */
const ShowOnTarget = (props: OnTargetProps): ReactElement =>
  useGroupLayout().side ? <InBox {...props} /> : <InSheet {...props} />

function InBox({ children, change, ...props }: OnTargetProps): ReactElement {
  const t = useText()
  const [opened, setOpened] = useState(false)
  useWindow(opened, () => setOpened(false))
  useEffect(() => {
    // what the box lies over waits: a control half under it could not be hit
    const under = [...document.querySelectorAll<HTMLElement>('.group-grid > :not(.group-left)')]
    for (const e of under) e.inert = opened
    return () => {
      for (const e of under) e.inert = false
    }
  }, [opened])
  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      // the button says it, not the row
      withRoles={false}
      position="right-end"
      shadow="xl"
      trapFocus
      returnFocus
      // as under the sheet: a tap beside it only closes it
      withOverlay
      overlayProps={{ backgroundOpacity: 0 }}
    >
      {/* all of the row, so that the box stands beside the target and not on it */}
      <Popover.Target>
        <Group className="look-chips">
          {children}
          <Button variant="default" aria-haspopup="dialog" aria-expanded={opened} onClick={() => setOpened(!opened)}>
            {t('look.values')}
          </Button>
          {change}
        </Group>
      </Popover.Target>
      <Popover.Dropdown className="on-target" p="xs" aria-label={t('overlay.title')}>
        <Overlaid {...props} />
      </Popover.Dropdown>
    </Popover>
  )
}

function InSheet({ children, change, ...props }: OnTargetProps): ReactElement {
  const t = useText()
  const [from, setFrom] = useState<number>()
  const [below, setBelow] = useState(0)
  return (
    <Group className="look-chips">
      {children}
      <Button
        variant="default"
        aria-haspopup="dialog"
        onClick={() => {
          setFrom(window.scrollY)
          // the sheet covers what is below the target
          const target = document.querySelector('.group-target')
          target?.scrollIntoView({ block: 'start' })
          setBelow(target?.querySelector('svg[role="group"]')?.getBoundingClientRect().bottom ?? 0)
        }}
      >
        {t('look.values')}
      </Button>
      {change}
      <Sheet
        title={t('overlay.title')}
        opened={from !== undefined}
        // room for the title and two rows, also in a window that was turned
        maxHeight={`max(12rem, 100dvh - ${below}px)`}
        overlayProps={{ backgroundOpacity: 0 }}
        shadow="xl"
        onClose={() => {
          window.scrollTo(0, from ?? 0)
          setFrom(undefined)
        }}
      >
        <Overlaid {...props} />
      </Sheet>
    </Group>
  )
}

/** The way to the results of the discipline of `group`, with all its shots. */
function AllResults({ session, group }: Pick<ShownOnTarget, 'session' | 'group'>): ReactElement | null {
  const t = useText()
  const { file } = useBook()
  const records = useScoring()
  if (group.disciplineId === undefined) return null
  // that of a stage has the page of the whole beside it
  const result = sessionResults(file, session, records).results.find(
    (r) => r.stageOf === undefined && r.groups.some((g) => g.id === group.id),
  )
  const key = result && resultKey(result)
  return key === undefined ? null : (
    <Text size="sm" className="link-line">
      <AnchorLink to="/sessions/results/{-$disciplineId}" params={{ disciplineId: key }}>
        {t('results.over')}
      </AnchorLink>
    </Text>
  )
}

/** The values that a tap draws on the target. */
function Overlaid({ session, group, stats, overlays, scored }: ShownOnTarget): ReactElement {
  const { display } = useSettings()
  const face = faceOf(shotFaceId(group), useTargetFaces())
  return (
    <>
      <TargetOptions {...overlays} {...{ stats, display, scored }} sheet={hasBulls(face)} />
      <AllResults {...{ session, group }} />
    </>
  )
}

/** Escape lets go of the mark, or ends the change of the holes, also from a control of the target, or of the open photo, that stands elsewhere. */
export function toolKeys(e: KeyboardEvent<HTMLElement>): void {
  const { key, currentTarget, target } = e
  // an open menu is in here for React only
  if (key !== 'Escape' || !(target instanceof Node && currentTarget.contains(target))) return
  document
    .querySelector('.photo-check-area')
    ?.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }))
}

export function TargetPanel(props: TargetPanelProps): ReactElement {
  const { group, photo, look, isEditing, stats, overlays, scores, countsTenths, onOpenShot } = props
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces()
  return (
    <div className="group-target">
      {isEditing ? (
        <EditHoles {...props} onEnd={props.onEndEditing} />
      ) : (
        <TargetView
          label={t('target.label.look')}
          mode="look"
          display={display}
          face={faceOf(shotFaceId(group), faces)}
          photo={look.onPhoto ? photo : undefined}
          shots={group.shots}
          aim={group.aim}
          stats={stats}
          show={overlays.show}
          zoom={look.zoom}
          scores={scores}
          countsTenths={countsTenths}
          selected={props.selected}
          onSelectShot={props.onSelectShot}
          onOpenShot={(index) => {
            const focused = document.activeElement
            onOpenShot(index, focused instanceof SVGElement ? focused : undefined)
          }}
        />
      )}
    </div>
  )
}
