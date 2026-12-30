/** The result of a group as one picture, to show it to somebody: made on this device from what the screen shows, and passed on only by the user. */
import { Alert, Button, Group, Loader, Stack, Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import {
  aboutText,
  forSizes,
  type GroupStatsProps,
  hasBulls,
  OptionButton,
  type OverlayKey,
  scoreWords,
  shotsOutside,
  shown,
  TargetView,
  type TargetViewProps,
  useOncePressed,
  useTargetZoom,
  useText,
} from '@rangefoundry/range-ui'
import { type Session, type Group as ShotGroup, shotFaceId } from '@rangefoundry/session-model'
import { countedShots } from '@rangefoundry/session-stats'
import { addEnglish, enResult, type TextKey, type Translate } from '@rangefoundry/shotbook-texts'
import { type CSSProperties, type ReactElement, useEffect, useId, useRef, useState } from 'react'
import { useTargetFaces } from './catalog.ts'
import { cancelled, download } from './file-io.ts'
import { type Shown, useShown } from './overlays.ts'
import type { PhotoOfGroup } from './photos.ts'
import { type ResultWords, resultPicture } from './result-picture.ts'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { Background, faceOf, type TargetLook } from './TargetPanel.tsx'
import { wrapping } from './ui.tsx'

addEnglish(enResult)

export interface ResultPictureProps
  extends Required<Pick<GroupStatsProps, 'stats' | 'score' | 'countsTenths' | 'open'>>,
    Pick<TargetViewProps, 'scores' | 'hole'> {
  session: Session
  group: ShotGroup
  photo: PhotoOfGroup['photo']
  /** What the target on the screen shows. */
  look: TargetLook
  overlays: readonly OverlayKey[]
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
  '--mantine-color-body': '#fff',
  '--mantine-color-text': '#000',
}

/** What the user can leave out of the picture. */
const parts = ['score', 'extremeSpread', 'cartridge', 'distance', 'date'] as const
type Part = (typeof parts)[number]

const partLabels = {
  score: 'stat.score',
  extremeSpread: 'stat.extremeSpread',
  cartridge: 'setup.cartridge',
  distance: 'setup.distance',
  date: 'session.date',
} as const satisfies Record<Part, TextKey>

/** The parts that the group has. */
function partsOf({ group, stats, score }: ResultPictureProps): Part[] {
  const has: Record<Part, boolean> = {
    score: score !== undefined && !('issue' in score),
    extremeSpread: stats.extremeSpread !== undefined,
    cartridge: group.cartridgeId !== undefined,
    distance: group.distance !== undefined,
    date: true,
  }
  return parts.filter((part) => has[part])
}

const textsOf = (all: readonly (string | false | undefined)[]) => all.filter((text) => typeof text === 'string')

/** The values: the number of shots, and of the others those that are on. */
function useValues(props: ResultPictureProps, on: readonly Part[]): ResultWords['values'] {
  const { stats, score } = props
  const t = useText()
  const display = forSizes(useSettings().display, stats.measured)
  const values = [
    {
      label: t('stat.shots'),
      value: `${countedShots(stats)}`,
      subs: textsOf([stats.missCount > 0 && t('stat.misses', { n: stats.missCount })]),
    },
  ]
  if (on.includes('score') && score && !('issue' in score)) {
    const { counted, tenths, inner } = scoreWords(score, props, display, t)
    values.push({ label: t('stat.score'), value: counted, subs: textsOf([tenths, inner]) })
  }
  const size = stats.extremeSpread
  if (on.includes('extremeSpread') && size)
    values.push({
      label: t('stat.extremeSpread'),
      value: aboutText(shown('length', display, size.length), stats.estimated),
      // with the size it gives the distance away
      subs: textsOf([on.includes('distance') && size.angle !== undefined && shown('correction', display, size.angle)]),
    })
  return values
}

/** How many shots do not count, and of how many the place is estimated. */
const countsOf = ({ excludedCount, sighterCount, estimated = 0 }: ResultPictureProps['stats'], t: Translate) => [
  excludedCount > 0 && t('stat.excludedCount', { n: excludedCount }),
  sighterCount > 0 && t('stat.sighters', { n: sighterCount }),
  estimated > 0 && t('stat.estimated', { n: estimated }),
]

/** Shots that do not count, and how far to trust the values: a mark stays as long as a value that it is about. */
function useMarks(props: ResultPictureProps, target: TargetViewProps, on: readonly Part[]): string[] {
  const { stats, score, open } = props
  const t = useText()
  const outside = shotsOutside(target)
  const hasSize = on.includes('extremeSpread')
  const scored = on.includes('score') && score && !('issue' in score)
  const faceOpen = open.includes('stat.faceOpen')
  return textsOf([
    ...countsOf(stats, t),
    outside > 0 && t('target.outside', { n: outside }),
    hasSize && stats.smallSample && t('stat.smallSample'),
    // which shots count rests on the face too
    faceOpen && t('stat.faceOpen'),
    // else the shots on the picture lie further apart than it says
    hasSize && !faceOpen && hasBulls(target.face) && t('result.ownBull'),
    scored && open.includes('score.cartridgeOpen') && t('score.cartridgeOpen'),
    ...(scored ? score.excess : []).map(({ bull, shots, allowed }) =>
      t('score.excess', { bull: bull.number, shots, n: allowed }),
    ),
  ])
}

/** The words of the picture with the parts that are `on`; the names, the place and the notes stay out of it. */
function useWords(props: ResultPictureProps, target: TargetViewProps, on: readonly Part[]): ResultWords {
  const { session, group } = props
  const { display } = useSettings()
  const setup = useSetupText()({
    ...(on.includes('cartridge') && group.cartridgeId !== undefined && { cartridgeId: group.cartridgeId }),
    ...(on.includes('distance') && group.distance !== undefined && { distance: group.distance }),
  })
  return {
    values: useValues(props, on),
    marks: useMarks(props, target, on),
    about: textsOf([setup !== '' && setup, on.includes('date') && dayText(session.date, display.language)]),
  }
}

/** The words for somebody who does not see the picture. */
const spoken = ({ values, marks, about }: ResultWords) =>
  [
    ...values.map(({ label, value, subs }) => `${label}: ${value}${subs.length > 0 ? ` (${subs.join(', ')})` : ''}`),
    ...marks,
    ...about,
  ]
    .map((text) => (text.endsWith('.') ? text : `${text}.`))
    .join(' ')

interface Made {
  file: File
  src: string
  /** What it was made of. */
  from: string
}

/** Makes the picture anew whenever the drawing in `ref`, what lies behind it or the words change; undefined until it is there. The one before stands until then, but `isNow` says that it must not be passed on. */
function usePicture(words: ResultWords, name: string, onPhoto: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [made, setMade] = useState<Made | 'failed'>()
  const asText = JSON.stringify(words)
  const from = `${onPhoto} ${asText}`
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
        if (run === last)
          setMade({ file: new File([blob], name, { type: blob.type }), src: URL.createObjectURL(blob), from })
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
  }, [asText, name, from])
  const failed = made === 'failed'
  const now = made === undefined || failed ? undefined : made
  const src = now?.src
  useEffect(() => () => (src === undefined ? undefined : URL.revokeObjectURL(src)), [src])
  return { ref, file: now?.file, src, failed, isNow: now?.from === from }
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

/** What stands on the picture: a switch for each part that the group has. */
function PartSwitches({ has, show, onToggle }: Shown<Part> & { has: readonly Part[] }): ReactElement {
  const t = useText()
  const label = useId()
  return (
    <div role="group" aria-labelledby={label}>
      <Text id={label} size="sm" c="dimmed">
        {t('result.show')}
      </Text>
      <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 4 }}>
        {has.map((part) => (
          <OptionButton key={part} small isOn={show.includes(part)} onToggle={() => onToggle(part)}>
            {t(partLabels[part])}
          </OptionButton>
        ))}
      </div>
    </div>
  )
}

export function ResultPicture(props: ResultPictureProps): ReactElement {
  const { session, group, stats, photo, look, overlays } = props
  const t = useText()
  const { display } = useSettings()
  const face = faceOf(shotFaceId(group), useTargetFaces())
  const [onPhoto, setOnPhoto] = useState(look.onPhoto)
  const { show, onToggle } = useShown('shotbook.result-parts', parts, parts)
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
    scores: props.scores,
    countsTenths: props.countsTenths,
    hole: props.hole,
    // nobody can tap the ones without
    allOrNone: true,
    // who gets the picture has no words for the other lines; on several bulls each shot was aimed at its own
    show: [
      ...overlays.filter(
        (key) =>
          key === 'numbers' || (key === 'values' && show.includes('score')) || (key === 'aim' && !hasBulls(face)),
      ),
      ...show.filter((part) => part === 'extremeSpread'),
    ],
    zoom,
  }
  const words = useWords(props, target, show)
  // the name of the file goes with it
  const name = show.includes('date') ? `shotbook-${session.date}.jpg` : 'shotbook.jpg'
  const { ref, file, src, failed, isNow } = usePicture(words, name, onPhoto)
  const { canShare, share, notShared } = useShare(file)
  const { onClickCapture } = useOncePressed()
  return (
    <Stack gap="sm" className="result-sheet" onClickCapture={onClickCapture}>
      {photo && <Background look={{ onPhoto, setOnPhoto }} />}
      {failed && (
        <Alert color="red" variant="outline" p="xs" role="alert">
          {t('result.failed')}
        </Alert>
      )}
      {!src && !failed && <Loader aria-label={t('loading')} />}
      {src && <img className="result-picture" src={src} alt={spoken(words)} />}
      <PartSwitches has={partsOf(props)} show={show} onToggle={onToggle} />
      {notShared && (
        <Text size="sm" role="alert">
          {t('result.notShared')}
        </Text>
      )}
      <Text size="sm" c="dimmed">
        {t('result.private')}
      </Text>
      <div ref={ref} style={unseen}>
        <TargetView {...target} />
      </div>
      <Group className="sheet-foot" gap="xs" grow preventGrowOverflow={false}>
        {canShare && (
          <Button {...wrapping} disabled={!isNow} onClick={() => void share()}>
            {t('result.share')}
          </Button>
        )}
        <Button
          {...wrapping}
          variant={canShare ? 'default' : 'filled'}
          disabled={!isNow}
          data-once
          onClick={() => file && download(file, file.name, file.type)}
        >
          {t('result.save')}
        </Button>
      </Group>
    </Stack>
  )
}
