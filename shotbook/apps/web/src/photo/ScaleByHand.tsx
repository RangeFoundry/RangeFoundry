/** The scale of a photo set by hand: the target face picked from the catalogue, or two points with a known distance and the aim point. */
import { Alert, Button, Group, SegmentedControl, Stack, Text } from '@mantine/core'
import { foundNothing } from '@rangefoundry/photo-marks'
import { findById } from '@rangefoundry/range-catalog'
import { type PhotoMark, PhotoView, useText } from '@rangefoundry/range-ui'
import { farthestTyped, type Session, type Group as ShotGroup } from '@rangefoundry/session-model'
import type { Point } from '@rangefoundry/shot-groups'
import { addEnglish, enScale } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useTargetFaces } from '../catalog.ts'
import { FacePicker } from '../SetupBar.tsx'
import { UnitField } from '../ui.tsx'
import type { OpenedPhoto } from './protocol.ts'
import type { PhotoState } from './use-photo.ts'
import { Veil } from './Veil.tsx'

addEnglish(enScale)

/** The points in the order they are tapped. */
const steps = [
  { id: 'a', name: 'scale.first', ask: 'scale.askFirst' },
  { id: 'b', name: 'scale.second', ask: 'scale.askSecond' },
  { id: 'aim', name: 'target.aim', ask: 'scale.askAim' },
] as const
type PointId = (typeof steps)[number]['id']

/** Two points, the distance between them and the aim point. */
function TwoPoints({ p, photo }: { p: PhotoState; photo: OpenedPhoto & { src: string } }): ReactElement {
  const t = useText()
  const [points, setPoints] = useState<Partial<Record<PointId, Point>>>(p.marking.aim ? { aim: p.marking.aim } : {})
  const [length, setLength] = useState<number>()
  const [selected, setSelected] = useState<string>()
  /** The next point was to be placed on one that is there. */
  const [taken, setTaken] = useState(false)
  const next = steps.find((s) => !points[s.id])
  const marks = steps.flatMap((s): PhotoMark[] => {
    const at = points[s.id]
    const look = s.id === 'aim' ? 'aim' : 'point'
    return at ? [{ id: s.id, ...at, r: photo.width / 60, look, label: t(s.name) }] : []
  })
  const { a, b, aim } = points
  const same = a && b && Math.hypot(a.x - b.x, a.y - b.y) < photo.width / 100
  const put = (id: string, at: Point) => {
    setTaken(false)
    setPoints((all) => ({ ...all, [id]: at }))
  }
  return (
    <>
      <Text aria-live="polite">{t(taken ? 'scale.taken' : (next?.ask ?? 'scale.movePoint'))}</Text>
      <PhotoView
        label={t('photo.label.points')}
        src={photo.src}
        size={photo}
        marks={marks}
        selected={selected}
        tapMoves
        onSelect={setSelected}
        onPlace={(at) => next && put(next.id, at)}
        onMove={put}
        onTaken={() => setTaken(next !== undefined)}
        placeLabel={t('scale.placePoint')}
        over={<Veil p={p} />}
      />
      <UnitField
        label={t('scale.distance')}
        quantity="length"
        positive
        max={farthestTyped}
        value={length}
        onChange={setLength}
      />
      <Text size="sm" c="dimmed">
        {t('scale.squareOn')}
      </Text>
      {same && (
        <Text size="sm" c="red" role="alert">
          {t('scale.tooClose')}
        </Text>
      )}
      <Button
        disabled={!a || !b || !aim || !length || same === true || p.busy === 'scaling'}
        onClick={() => a && b && aim && length && void p.search({ by: 'points', a, b, length }, aim)}
      >
        {t('scale.use')}
      </Button>
    </>
  )
}

/** A face picked from the catalogue, fitted to the photo. */
function PickFace({ p, session, group }: { p: PhotoState; session: Session; group: ShotGroup }): ReactElement {
  const t = useText()
  const faces = useTargetFaces()
  const [id, setId] = useState(group.faceId)
  const face = id === undefined || !faces ? undefined : findById(faces, id)
  return (
    <>
      <FacePicker place={{ session, group }} label={t('scale.faceOnPhoto')} value={id} onChange={setId} />
      <Button disabled={!face || p.busy === 'scaling'} onClick={() => face && void p.search({ by: 'face', face })}>
        {t('scale.fitFace')}
      </Button>
    </>
  )
}

export function ScaleByHand(props: {
  p: PhotoState
  photo: OpenedPhoto & { src: string }
  session: Session
  group: ShotGroup
}): ReactElement {
  const { p, photo, session, group } = props
  const t = useText()
  const [way, setWay] = useState<'points' | 'face'>('points')
  return (
    <Stack gap="sm">
      {p.busy === undefined && (!p.scale || foundNothing(p.scale)) && (
        <Alert color="orange" variant="outline" p="xs">
          {t('scale.notFound')}
        </Alert>
      )}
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
      {way === 'points' ? <TwoPoints p={p} photo={photo} /> : <PickFace p={p} session={session} group={group} />}
      <Group gap="xs">
        <Button variant="subtle" onClick={() => p.setByHand(false)}>
          {t('scale.back')}
        </Button>
      </Group>
    </Stack>
  )
}
