/** The target of a group with its result: a tap picks out a shot, or with a tool adds, moves or deletes shots, or sets the aim point. */
import { Box, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import {
  type EditMode,
  hasBulls,
  ModeSwitch,
  modeKeys,
  onKeys,
  Sheet,
  TargetOptions,
  TargetView,
  type TargetViewProps,
  type TargetZoom,
  useText,
  WholeTargetButton,
} from '@rangefoundry/range-ui'
import { type Shot, type Group as ShotGroup, shotFaceId } from '@rangefoundry/session-model'
import type { GroupStats, RingScore } from '@rangefoundry/session-stats'
import { type KeyboardEvent, type ReactElement, type RefObject, useRef, useState } from 'react'
import { useTargetFaces } from './catalog.ts'
import type { Overlays } from './overlays.ts'
import type { PhotoOfGroup } from './photos.ts'
import { useSettings } from './settings.tsx'
import { readStored, writeStored } from './stored.ts'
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

/** The whole target or the shots, and what lies behind them. */
export function LookSwitches(props: { look: TargetLook; shots: readonly Shot[]; hasPhoto: boolean }): ReactElement {
  const { look, shots, hasPhoto } = props
  const t = useText()
  return (
    <>
      {shots.length > 0 && <WholeTargetButton zoom={look.zoom} points={shots} />}
      {hasPhoto && (
        <SegmentedControl
          className="target-background"
          aria-label={t('target.background')}
          value={look.onPhoto ? 'photo' : 'drawn'}
          onChange={(v) => look.setOnPhoto(v === 'photo')}
          data={[
            { value: 'photo', label: t('target.yourPhoto') },
            { value: 'drawn', label: t('target.drawn') },
          ]}
        />
      )}
    </>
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
  /** The tool that is on; without one a tap picks out a shot and changes nothing. */
  tool: EditMode | undefined
  setTool: (tool: EditMode | undefined) => void
  /** The tools stand beside the target. */
  low: boolean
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

const targetLabels = {
  add: 'target.label.place',
  move: 'target.label.move',
  delete: 'target.label.delete',
  aim: 'target.label.aim',
  look: 'target.label.look',
} as const

/** Chooses what the target of a phone shows, in a sheet that leaves the target in view. */
export function ShowOnTarget(props: { group: ShotGroup; stats: GroupStats; overlays: Overlays }): ReactElement {
  const t = useText()
  const [from, setFrom] = useState<number>()
  const [below, setBelow] = useState(0)
  return (
    <>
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
        {t('overlay.title')}
      </Button>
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
    </>
  )
}

/** The values that a tap draws on the target. */
export function Overlaid(props: { group: ShotGroup; stats: GroupStats; overlays: Overlays }): ReactElement {
  const { group, stats, overlays } = props
  const { display } = useSettings()
  const face = faceOf(shotFaceId(group), useTargetFaces())
  return <TargetOptions {...overlays} stats={stats} display={display} sheet={hasBulls(face)} />
}

/** The keys of the tools go on after a click on a control of the target, or of the open photo, that stands elsewhere. */
export function toolKeys(e: KeyboardEvent<HTMLElement>): void {
  const { key, altKey, ctrlKey, metaKey, currentTarget, target } = e
  // an open menu is in here for React only
  if (altKey || ctrlKey || metaKey || !(target instanceof Node && currentTarget.contains(target))) return
  document
    .querySelector('.photo-check-area, .group-target')
    ?.dispatchEvent(new window.KeyboardEvent('keydown', { key, code: e.code, shiftKey: e.shiftKey, bubbles: true }))
}

/** What the taps, drags and keys on the target change. */
function useShotEdits(props: TargetPanelProps, area: RefObject<HTMLDivElement | null>) {
  const { edit, group, setTool, onOpenShot } = props
  const t = useText()
  return {
    onAddShot: (p) => edit((g) => ({ ...g, shots: [...g.shots, p] })),
    onOpenShot: (index) => {
      const focused = document.activeElement
      onOpenShot(index, focused instanceof SVGElement ? focused : undefined)
    },
    onMoveShot: (i, { x, y }, byKey) => {
      const shots = (all: Shot[]) => all.map((s, j) => (j === i ? { ...s, x, y } : s))
      edit((g) => ({ ...g, shots: shots(g.shots) }), byKey ? { field: `shot ${i}` } : {})
    },
    onDeleteShots: (gone) => {
      const [first = 0, ...more] = gone
      const text = more.length === 0 ? t('shot.deleted', { n: first + 1 }) : t('shots.deleted', { n: gone.length })
      edit((g) => ({ ...g, shots: g.shots.filter((_, i) => !gone.includes(i)) }), {
        done: { text, action: t('undo.delete'), focus: () => area.current?.focus({ preventScroll: true }) },
      })
    },
    onSetAim: (p, byKey) => {
      if (p !== group.aim) edit((g) => ({ ...g, aim: p }), byKey ? { field: 'aim' } : {})
      if (!byKey) setTool(undefined)
    },
  } satisfies Partial<TargetViewProps>
}

/** The target and its tools, whose keys work while it has the focus. */
export function TargetPanel(props: TargetPanelProps): ReactElement {
  const { group, photo, look, tool, setTool, low, stats, overlays, scores, countsTenths } = props
  const t = useText()
  const { display } = useSettings()
  const faces = useTargetFaces()
  const area = useRef<HTMLDivElement>(null)
  const edits = useShotEdits(props, area)
  const label = t(targetLabels[tool ?? 'look'])
  return (
    <Stack
      ref={area}
      className="group-target"
      gap="xs"
      tabIndex={-1}
      onKeyDown={onKeys(modeKeys(setTool, () => setTool(undefined)))}
      // a click beside a control keeps the keys here, without a frame around it all
      style={{ outline: 'none' }}
    >
      <Group className="target-tools" gap="xs" wrap="nowrap" align="start">
        <ModeSwitch value={tool} onChange={(next) => setTool(next === tool ? undefined : next)} aim vertical={low} />
        <Box flex={1} miw={0}>
          <TargetView
            {...edits}
            label={label}
            mode={tool ?? 'look'}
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
            selected={tool ? undefined : props.selected}
            onSelectShot={props.onSelectShot}
          />
        </Box>
      </Group>
      {/* what a tap does now; without a tool it changes nothing */}
      <Text role="status" size="sm">
        {tool && label}
      </Text>
    </Stack>
  )
}
