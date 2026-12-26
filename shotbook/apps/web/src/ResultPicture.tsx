/** The result of a group as one picture, to show it to somebody: made on this device from what the screen shows, and passed on only by the user. */
import { Alert, Button, Group, Loader, Stack, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import {
  forSizes,
  hasBulls,
  type OverlayKey,
  shotsOutside,
  shown,
  TargetView,
  type TargetViewProps,
  useOncePressed,
  useTargetZoom,
  useText,
} from '@rangefoundry/range-ui'
import { type Session, type Group as ShotGroup, shotFaceId } from '@rangefoundry/session-model'
import type { GroupStats } from '@rangefoundry/session-stats'
import { addEnglish, enResult } from '@rangefoundry/shotbook-texts'
import { type CSSProperties, type ReactElement, useEffect, useRef, useState } from 'react'
import { useTargetFaces } from './catalog.ts'
import { cancelled, download } from './file-io.ts'
import type { PhotoOfGroup } from './photos.ts'
import { type ResultWords, resultPicture } from './result-picture.ts'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { faceOf, LookSwitches, type TargetLook } from './TargetPanel.tsx'
import { wrapping } from './ui.tsx'

addEnglish(enResult)

export interface ResultPictureProps {
  session: Session
  group: ShotGroup
  stats: GroupStats
  photo: PhotoOfGroup['photo']
  /** What the target on the screen shows. */
  look: TargetLook
  show: readonly OverlayKey[]
  /** The sizes rest on a face that the user has not confirmed. */
  faceOpen: boolean
}

/** Laid out as wide as a phone, so that its letters are as large for the picture as on one, but not seen; the colours that the dark theme changes are those of the light one. */
const unseen: CSSProperties & Record<`--${string}`, string> = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: 360,
  visibility: 'hidden',
  pointerEvents: 'none',
  '--target-height': '450px',
  '--mantine-color-default-border': 'var(--mantine-color-gray-4)',
  '--mantine-color-dimmed': 'var(--mantine-color-gray-6)',
}

/** The words of the picture; the names, the place and the notes stay out of it. */
function useWords({ session, group, stats, faceOpen }: ResultPictureProps, target: TargetViewProps): ResultWords {
  const t = useText()
  const display = forSizes(useSettings().display)
  const setup = useSetupText()({
    ...(group.cartridgeId !== undefined && { cartridgeId: group.cartridgeId }),
    ...(group.distance !== undefined && { distance: group.distance }),
  })
  const outside = shotsOutside(target)
  const { shotCount, excludedCount, sighterCount, extremeSpread: size, smallSample } = stats
  const shots = { label: t('stat.shots'), value: `${shotCount}` }
  const uncounted = [
    ...(excludedCount > 0 ? [t('stat.excludedCount', { n: excludedCount })] : []),
    ...(sighterCount > 0 ? [t('stat.sighters', { n: sighterCount })] : []),
    ...(outside > 0 ? [t('target.outside', { n: outside })] : []),
  ]
  const about = [...(setup ? [setup] : []), dayText(session.date, display.language)]
  if (!size) return { values: [shots], marks: uncounted, about }
  return {
    values: [
      shots,
      {
        label: t('stat.extremeSpread'),
        value: shown('length', display, size.length),
        sub: size.angle === undefined ? undefined : shown('correction', display, size.angle),
      },
    ],
    marks: [
      ...uncounted,
      ...(smallSample ? [t('stat.smallSample')] : []),
      // else the shots on the picture lie further apart than it says
      ...(hasBulls(target.face) ? [t(faceOpen ? 'stat.faceOpen' : 'result.ownBull')] : []),
    ],
    about,
  }
}

/** The words for somebody who does not see the picture. */
const spoken = ({ values, marks, about }: ResultWords) =>
  [...values.map(({ label, value, sub }) => `${label}: ${value}${sub ? ` (${sub})` : ''}`), ...marks, ...about]
    .map((text) => (text.endsWith('.') ? text : `${text}.`))
    .join(' ')

interface Made {
  file: File
  src: string
}

/** Makes the picture anew whenever the drawing in `ref` or the words change; undefined until it is there. */
function usePicture(words: ResultWords, name: string) {
  const ref = useRef<HTMLDivElement>(null)
  const [made, setMade] = useState<Made | 'failed'>()
  const asText = JSON.stringify(words)
  useEffect(() => {
    let last = 0
    const make = async () => {
      last += 1
      const run = last
      const svg = ref.current?.querySelector('svg')
      if (!svg) return
      try {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what was written two lines above
        const blob = await resultPicture(svg, JSON.parse(asText) as ResultWords)
        if (run === last) setMade({ file: new File([blob], name, { type: blob.type }), src: URL.createObjectURL(blob) })
      } catch (e) {
        console.error(e)
        if (run === last) setMade('failed')
      }
    }
    // the size of the letters, the face and the photo come after the first drawing
    const changes = new MutationObserver(() => void make())
    if (ref.current) changes.observe(ref.current, { subtree: true, childList: true, attributes: true })
    void make()
    return () => {
      changes.disconnect()
      last = -1
    }
  }, [asText, name])
  const failed = made === 'failed'
  const { file, src } = made === undefined || failed ? {} : made
  useEffect(() => () => (src === undefined ? undefined : URL.revokeObjectURL(src)), [src])
  return { ref, file, src, failed }
}

/** Passes `file` to the share sheet of the phone, where that takes files. */
function useShare(file: File | undefined) {
  const [notShared, setNotShared] = useState(false)
  const canShare = file !== undefined && 'canShare' in navigator && navigator.canShare({ files: [file] })
  const isSharing = useRef(false)
  const share = async () => {
    // the sheet of the phone can be slow to come, and refuses a second one
    if (!file || isSharing.current) return
    isSharing.current = true
    setNotShared(false)
    try {
      await navigator.share({ files: [file] })
    } catch (e) {
      if (!cancelled(e)) {
        console.error(e)
        setNotShared(true)
      }
    }
    isSharing.current = false
  }
  return { canShare, share, notShared }
}

export function ResultPicture(props: ResultPictureProps): ReactElement {
  const { session, group, stats, photo, look, show } = props
  const t = useText()
  const { display } = useSettings()
  const face = faceOf(shotFaceId(group), useTargetFaces())
  const [onPhoto, setOnPhoto] = useState(look.onPhoto)
  const [whole, near] = [useTargetZoom([], face), useTargetZoom(group.shots, face)]
  // near its shots a drawn sheet of several bulls would be cut through them; a photo may show one bull alone
  const zoom = look.zoom.isWhole || (hasBulls(face) && !(photo && onPhoto)) ? whole : near
  const target: TargetViewProps = {
    label: '',
    // the part that the screen of the group shows, not all of a large paper; nothing here takes a tap
    mode: 'look',
    display,
    face,
    photo: onPhoto ? photo : undefined,
    // without the dot of a cold-bore shot, which nobody who gets the picture knows
    shots: group.shots.map(({ coldBore: _, ...shot }) => shot),
    aim: group.aim,
    stats,
    // who gets the picture has no words for the other lines; on several bulls each shot was aimed at its own
    show: show.filter((key) => key === 'numbers' || key === 'extremeSpread' || (key === 'aim' && !hasBulls(face))),
    zoom,
  }
  const words = useWords(props, target)
  const { ref, file, src, failed } = usePicture(words, `shotbook-${session.date}.jpg`)
  const { canShare, share, notShared } = useShare(file)
  const { onClickCapture } = useOncePressed()
  return (
    <Stack gap="sm">
      {photo && (
        <Group gap="xs" grow>
          <LookSwitches look={{ zoom, onPhoto, setOnPhoto }} shots={[]} hasPhoto />
        </Group>
      )}
      {failed && (
        <Alert color="red" variant="outline" p="xs" role="alert">
          {t('result.failed')}
        </Alert>
      )}
      {!src && !failed && <Loader aria-label={t('loading')} />}
      {src && <img className="result-picture" src={src} alt={spoken(words)} />}
      {notShared && (
        <Text size="sm" role="alert">
          {t('result.notShared')}
        </Text>
      )}
      <Group gap="xs" grow preventGrowOverflow={false} onClickCapture={onClickCapture}>
        {canShare && (
          <Button {...wrapping} onClick={() => void share()}>
            {t('result.share')}
          </Button>
        )}
        <Button
          {...wrapping}
          variant={canShare ? 'default' : 'filled'}
          disabled={!file}
          data-once
          onClick={() => file && download(file, file.name, file.type)}
        >
          {t('result.save')}
        </Button>
      </Group>
      <Text size="sm" c="dimmed">
        {t('result.private')}
      </Text>
      <div ref={ref} style={unseen}>
        <TargetView {...target} />
      </div>
    </Stack>
  )
}
