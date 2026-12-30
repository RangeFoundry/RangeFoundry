/** The scale of a photo set by hand: the target face picked from the catalogue, or two points with a known distance and the aim point. */
import { Alert, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core'
import { foundNothing } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { type PhotoMark, PhotoView, useText } from '@rangefoundry/range-ui'
import { farthestTyped, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import type { Point } from '@rangefoundry/shot-groups'
import { addEnglish, enScale, enSheet, enTest } from '@rangefoundry/shotbook-texts'
import { type CSSProperties, type ReactElement, type ReactNode, type RefObject, useEffect, useState } from 'react'
import { useTargetFaces } from '../catalog.ts'
import { FacePicker } from '../SetupBar.tsx'
import { UnitField } from '../ui.tsx'
import { newHole } from './CheckPanel.tsx'
import { Status } from './ChoosePhoto.tsx'
import type { OpenedPhoto } from './protocol.ts'
import type { PhotoState } from './use-photo.ts'
import { Veil } from './Veil.tsx'

addEnglish(enScale)
addEnglish(enSheet)
addEnglish(enTest)

/** The points in the order they are tapped. */
const steps = [
  { id: 'a', name: 'scale.first', ask: 'scale.askFirst' },
  { id: 'b', name: 'scale.second', ask: 'scale.askSecond' },
  { id: 'aim', name: 'target.aim', ask: 'scale.askAim' },
] as const
type PointId = (typeof steps)[number]['id']

const lookOf = (id: PointId | undefined): PhotoMark['look'] => (id === 'aim' ? 'aim' : 'point')

type Points = Partial<Record<PointId, Point>>

const areClose = (a: Point | undefined, b: Point | undefined, px: number): boolean =>
  a !== undefined && b !== undefined && Math.hypot(a.x - b.x, a.y - b.y) < px

/** The point that the next tap sets; the last is asked for only where `asksAim`. */
const nextOf = (points: Points, asksAim: boolean) => steps.find((s) => !points[s.id] && (asksAim || s.id !== 'aim'))

/** The points on the photo, and the distance between the first two; the third is the point of aim, `asksAim` where the group has one alone; `stay`: no mark is lost with the new scale. */
export function useThreePoints(p: PhotoState, photo: OpenedPhoto, asksAim = true, stay?: boolean) {
  const t = useText()
  const [points, setPoints] = useState<Points>(asksAim && p.marking.aim ? { aim: p.marking.aim } : {})
  const [length, setLength] = useState<number>()
  /** The next point was to be placed on one that is there. */
  const [isTaken, setIsTaken] = useState(false)
  const next = nextOf(points, asksAim)
  const put = (id: string, at: Point) => {
    setIsTaken(false)
    setPoints((all) => ({ ...all, [id]: at }))
  }
  const { a, b, aim } = points
  /** What the next tap is for. */
  const ask = asksAim ? next?.ask : next && 'sheet.askScale'
  const isSame = areClose(a, b, photo.width / 100)
  return {
    marks: steps.flatMap((s): PhotoMark[] => {
      const at = points[s.id]
      const look = lookOf(s.id)
      return at ? [{ id: s.id, ...at, r: photo.width / 60, look, label: t(s.name) }] : []
    }),
    put,
    places: lookOf(next?.id),
    place: (at: Point) => next && put(next.id, at),
    onTaken: () => setIsTaken(next !== undefined),
    says: t(isTaken ? 'scale.taken' : (ask ?? 'scale.movePoint')),
    length,
    setLength,
    isSame,
    /** Measures the photo by them; none while something is missing. */
    use:
      a && b && !next && length && !isSame ? () => void p.search({ by: 'points', a, b, length }, aim, stay) : undefined,
  }
}

/** What is asked for the scale by two points, beside the photo. */
export function PointFields({ points }: { points: ReturnType<typeof useThreePoints> }): ReactElement {
  const t = useText()
  return (
    <>
      <Text size="sm" aria-live="polite">
        {points.says}
      </Text>
      <UnitField
        label={t('scale.distance')}
        quantity="length"
        positive
        max={farthestTyped}
        value={points.length}
        onChange={points.setLength}
      />
      {points.isSame && (
        <Text size="sm" c="red" role="alert">
          {t('scale.tooClose')}
        </Text>
      )}
      <Text size="sm" c="dimmed">
        {t('scale.squareOn')}
      </Text>
    </>
  )
}

/** How high the photo is for its width, for the room it takes. */
const shapeOf = ({ width, height }: OpenedPhoto): CSSProperties & { '--shape': string } => ({
  '--shape': String(height / width),
})

type Way = 'points' | 'face'

function WaySwitch({ way, setWay }: { way: Way; setWay: (way: Way) => void }): ReactElement {
  const t = useText()
  return (
    <SegmentedControl
      fullWidth
      aria-label={t('scale.by')}
      value={way}
      onChange={(v) => setWay(v === 'face' ? 'face' : 'points')}
      data={[
        { value: 'points', label: t('scale.twoPoints') },
        { value: 'face', label: t('setup.face') },
      ]}
    />
  )
}

/** Says that the search left the scale to the user, and that only the size is missing where the group has its `own` face. */
function NotFound({ p, own }: { p: PhotoState; own: TargetFace | undefined }): ReactElement | null {
  const t = useText()
  // an error says it already
  if (p.busy !== undefined || p.error || (p.scale && !foundNothing(p.scale))) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      {own ? t('scale.sizeMissing', { face: own.name }) : t('scale.notFound')}
    </Alert>
  )
}

/** The photo, what is asked beside it, and the bar that takes the scale or goes back to the marks. */
export function ScaleByHand(props: {
  p: PhotoState
  photo: OpenedPhoto & { src: string }
  session: Session
  group: ShotGroup
  area: RefObject<HTMLDivElement | null>
  hints: ReactNode
  /** What stands below the panel. */
  children: ReactNode
}): ReactElement {
  const { p, photo, session, group, area } = props
  const t = useText()
  const [way, setWay] = useState<Way>('points')
  const points = useThreePoints(p, photo)
  const [selected, setSelected] = useState<string>()
  const faces = useTargetFaces()
  const [faceId, setFaceId] = useState(group.faceId)
  const face = faceId === undefined || !faces ? undefined : findById(faces, faceId)
  const isByFace = way === 'face'
  // the button that opened it is further down the page
  useEffect(() => {
    area.current?.scrollIntoView({ block: 'nearest' })
  }, [area])
  const use = isByFace ? face && (() => void p.search({ by: 'face', face })) : points.use
  return (
    <>
      <div className="photo-check-area" ref={area} tabIndex={-1}>
        <div className="photo-check-view" style={shapeOf(photo)}>
          <PhotoView
            label={t('photo.label.points')}
            src={photo.src}
            size={photo}
            fills
            marks={isByFace ? [] : points.marks}
            selected={selected}
            tapMoves
            hole={newHole(p, photo)}
            places={points.places}
            onSelect={setSelected}
            onPlace={(at) => !isByFace && points.place(at)}
            onMove={points.put}
            onTaken={points.onTaken}
            placeLabel={isByFace ? undefined : t('scale.placePoint')}
            over={<Veil p={p} />}
          />
        </div>
      </div>
      <Stack className="photo-check-panel photo-check-hand" gap={6}>
        <NotFound p={p} own={findById(faces ?? [], group.faceId ?? '')} />
        <WaySwitch way={way} setWay={setWay} />
        {isByFace ? (
          // else it grows with the panel
          <div>
            <FacePicker place={{ session, group }} label={t('scale.faceOnPhoto')} value={faceId} onChange={setFaceId} />
          </div>
        ) : (
          <PointFields points={points} />
        )}
        <Status p={p} />
        {props.hints}
      </Stack>
      {props.children}
      <Group className="action-bar photo-check-bar" gap="xs">
        <Button data-once className="photo-check-save" flex={1} disabled={!use || p.busy === 'scaling'} onClick={use}>
          {t(isByFace ? 'scale.fitFace' : 'scale.use')}
        </Button>
        <Button data-once flex={1} variant="default" onClick={() => p.setByHand(false)}>
          {t('scale.back')}
        </Button>
      </Group>
    </>
  )
}
