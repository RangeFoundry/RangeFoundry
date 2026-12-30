/** The holes of a saved target, changed with the gestures and the tools of the open photo, on its photo or the drawn face. Each change is one of the group at once, so Undo has it and leaving loses nothing. */
import { Button, Group as Row, Stack, Text } from '@mantine/core'
import { type MarkEdit, type Marking, noMarks } from '@rangefoundry/photo-marks'
import { aimId, onKeys, ShotEditor, useOncePressed, useText } from '@rangefoundry/range-ui'
import { type Point, type Shot, shotFaceId } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { type ReactElement, type RefObject, useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { useTargetFaces } from '../catalog.ts'
import { useHole } from '../ShotList.tsx'
import { useSettings } from '../settings.tsx'
import { faceOf, type TargetPanelProps } from '../TargetPanel.tsx'
import { MarkTools, useMarkEditing } from './CheckPanel.tsx'
import { useKeptFocus } from './CheckPhoto.tsx'
import type { PhotoState } from './use-photo.ts'

/** The diameter of a hole where nobody knows the bullet, m. */
const usualHole = 0.0055

type At = Extract<MarkEdit, { do: 'place' }>['at']

/** Where a shot is on the drawing, mm, y down, and back. */
const drawnAt = ({ x, y }: Point): At => ({ x: x * 1000, y: y * -1000 })
const pointAt = ({ x, y }: At): Point => ({ x: si(x / 1000), y: si(y / -1000) })

const nothing = () => {}
const never = () => Promise.resolve(undefined)
/** What there is only while a photo is searched. */
const noSearch = {
  photo: undefined,
  busy: undefined,
  model: { loading: false },
  error: undefined,
  noCartridges: false,
  found: undefined,
  scale: undefined,
  corrected: false,
  byHand: false,
  setByHand: nothing,
  isGuess: false,
  acceptScale: nothing,
  hole: undefined,
  setHole: nothing,
  shots: undefined,
  suggestedShots: undefined,
  setShots: nothing,
  open: never,
  search: never,
  searchAhead: never,
  searchAnew: never,
  patches: () => Promise.resolve([]),
  straighten: never,
} satisfies Omit<PhotoState, 'marking' | 'edit'>
const words = { move: 'holes.move', drag: 'holes.drag', delete: 'holes.delete' } as const
/** The tools size a new mark by it, which a shot does not have. */
const noPhoto = { src: '', width: 1, height: 1, picture: new Blob() }

/** The shots as marks. `future` is a new one each time, which lets go of the selected mark. */
const markingOf = (shots: readonly Shot[], aim: Point | undefined, hole: number): Marking => ({
  ...noMarks,
  marks: shots.map((s, i) => ({ id: `${i}`, ...drawnAt(s), d: (s.holeDiameter ?? hole) * 1000, look: 'sure' })),
  aim: aim && drawnAt(aim),
  ofShots: true,
  future: [],
})

type Edit = Pick<TargetPanelProps, 'group' | 'edit'>

/** What the gestures and the tools of the marks do to the shots of the group. */
function useShotEdits({ group, edit }: Edit, focusTarget: () => void): (e: MarkEdit) => void {
  const t = useText()
  const { shots } = group
  return (e) => {
    if (e.do === 'place') {
      // one more in the same hole lies on the very place
      const same = shots.find((s) => drawnAt(s).x === e.at.x && drawnAt(s).y === e.at.y)
      const { x, y } = same ?? pointAt(e.at)
      edit((g) => ({ ...g, shots: [...g.shots, { x, y }] }))
    } else if (e.do === 'move') {
      const moved = (s: Shot, i: number) => (`${i}` === e.id ? { ...s, ...pointAt(e.to) } : s)
      edit((g) => ({ ...g, shots: g.shots.map(moved) }), e.byKey ? { field: `shot ${e.id}` } : {})
    } else if (e.do === 'aim') edit((g) => ({ ...g, aim: pointAt(e.to) }), e.byKey ? { field: 'aim' } : {})
    else if (e.do === 'delete') {
      const text = t('holes.deleted', { n: Number(e.ids[0]) + 1 })
      edit((g) => ({ ...g, shots: g.shots.filter((_, i) => !e.ids.includes(`${i}`)) }), {
        done: { text, action: t('undo.delete'), focus: focusTarget },
      })
    }
  }
}

/** Below the target while no hole is selected. */
function NonePicked({ isAim, onAim }: { isAim: boolean; onAim: () => void }): ReactElement {
  const t = useText()
  return (
    <Row gap="xs" justify="space-between">
      <Text role="status" size="sm" flex="1 1 12rem">
        {t(isAim ? 'target.label.aim' : 'holes.hint')}
      </Text>
      <Button variant="default" aria-pressed={isAim} onClick={onAim}>
        {t('photo.setAim')}
      </Button>
    </Row>
  )
}

/** Brings the target in view as it opens: the button that opened it may stand below one that is out of view. An empty one opens with the page. */
function useBroughtIn(area: RefObject<HTMLDivElement | null>, hasShots: boolean): void {
  const bring = useEffectEvent(() => hasShots && area.current?.scrollIntoView({ block: 'nearest' }))
  useEffect(() => void bring(), [])
}

export interface EditHolesProps
  extends Edit,
    Pick<TargetPanelProps, 'photo' | 'look' | 'scores' | 'countsTenths' | 'onOpenShot'> {
  onEnd: () => void
}

export function EditHoles(props: EditHolesProps): ReactElement {
  const { group, photo, look, onOpenShot, onEnd } = props
  const { shots, aim } = group
  const t = useText()
  const { display } = useSettings()
  const area = useRef<HTMLDivElement>(null)
  const focusTarget = () => area.current?.querySelector<SVGElement>('svg[role="group"]')?.focus({ preventScroll: true })
  const onFocus = useKeptFocus(area)
  useBroughtIn(area, shots.length > 0)
  const hole = useHole(group) ?? usualHole
  const marking = useMemo(() => markingOf(shots, aim, hole), [shots, aim, hole])
  const { marks } = marking
  const change = useShotEdits(props, focusTarget)
  const p: PhotoState = { ...noSearch, marking, edit: change }
  const editing = useMarkEditing(p)
  const { selected, setSelected, keepSelected, tap, setTap } = editing
  const isAim = tap === 'aim'
  const picked = marks.findIndex((m) => m.id === selected)
  return (
    <div className="photo-check-group" role="group" aria-label={t('holes.change')}>
      <div
        role="presentation"
        onFocus={onFocus}
        {...useOncePressed()}
        onKeyDown={onKeys([['Escape', () => (selected === undefined && !tap ? onEnd() : setSelected(undefined))]])}
      >
        <div className="photo-check-area" ref={area} tabIndex={-1} role="presentation">
          <div className="photo-check-view">
            <ShotEditor
              label={t(isAim ? 'target.label.aim' : 'target.label.place')}
              display={display}
              face={faceOf(shotFaceId(group), useTargetFaces())}
              photo={look.onPhoto ? photo : undefined}
              shots={shots}
              aim={aim}
              scores={props.scores}
              countsTenths={props.countsTenths}
              zoom={look.zoom}
              hole={hole}
              isLetThrough={tap !== undefined}
              selected={selected}
              tapMoves={tap === 'move'}
              places={isAim ? 'aim' : undefined}
              onSelect={setSelected}
              onPlace={(at) => change(isAim ? { do: 'aim', to: at } : { do: 'place', at, d: 0 })}
              onMove={(id, to, byKey) => {
                // for the next drag, until a tap lets go of it
                if (id === selected) keepSelected()
                change(id === aimId ? { do: 'aim', to, byKey } : { do: 'move', id, to, byKey })
              }}
              onDelete={(all) => {
                const ids = all.filter((id) => id !== aimId)
                if (ids.length > 0) change({ do: 'delete', ids })
              }}
              placeLabel={t(isAim ? 'photo.placeAim' : 'photo.addMark')}
            />
          </div>
        </div>
        <Stack className="photo-check-panel" gap={6}>
          {picked >= 0 ? (
            <>
              <MarkTools {...{ p, group, editing, words }} photo={noPhoto} />
              <Button
                variant="default"
                onClick={() =>
                  onOpenShot(picked, area.current?.querySelector<SVGElement>(`[data-mark="${picked}"]`) ?? undefined)
                }
              >
                {t('holes.edit', { n: picked + 1 })}
              </Button>
            </>
          ) : (
            <NonePicked isAim={isAim} onAim={() => setTap(isAim ? undefined : 'aim')} />
          )}
        </Stack>
      </div>
    </div>
  )
}
