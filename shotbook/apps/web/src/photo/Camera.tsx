/** Takes the photo with a live view: an outline to line the target up in, and one hint at a time before the shot. */
import { ActionIcon, Button, Modal, Text } from '@mantine/core'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { LineIcon, useText, useWindow } from '@rangefoundry/range-ui'
import { brightness, type Hint, hintFor, outlineOf, tiltOf } from '@rangefoundry/target-recognition'
import { type ReactElement, type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react'
import { type CameraFailure, hasTorch, openCamera, setTorch, stopCamera, takePicture, whyNoCamera } from './camera.ts'

interface CameraProps {
  face: TargetFace | undefined
  onPhoto: (photo: File) => void
  onClose: () => void
  /** The camera did not open or stopped. */
  onFail: (why: CameraFailure) => void
}

/** The open camera; released when the screen is left or the app goes to the background. */
function useCamera({ onClose, onFail }: Pick<CameraProps, 'onClose' | 'onFail'>): MediaStream | undefined {
  const [stream, setStream] = useState<MediaStream>()
  const fail = useEffectEvent(onFail)
  const close = useEffectEvent(onClose)
  useEffect(() => {
    let live = true
    let opened: MediaStream | undefined
    const open = async () => {
      try {
        opened = await openCamera()
      } catch (e) {
        console.error(e)
        if (live) fail(whyNoCamera(e))
        return
      }
      if (!live) {
        stopCamera(opened)
        return
      }
      // only when the system takes the camera away: stop() sends no event
      opened.getVideoTracks()[0]?.addEventListener('ended', () => live && fail('camera.stopped'))
      setStream(opened)
    }
    void open()
    const onVisibility = () => document.hidden && close()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      live = false
      stopCamera(opened)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  return stream
}

/** Between two looks at the picture, ms. */
const lookEvery = 300

/** The hint of the last looks at the picture; a new one shows once two looks agree, so that it does not flicker. */
function useHint(video: RefObject<HTMLVideoElement | null>): Hint | undefined {
  const [hint, setHint] = useState<Hint>()
  useEffect(() => {
    let tilt: number | undefined
    let before: Uint8Array | undefined
    let last: Hint | undefined
    const onOrientation = ({ beta, gamma }: DeviceOrientationEvent) => {
      tilt = beta === null || gamma === null ? undefined : tiltOf(beta, gamma)
    }
    const canvas = document.createElement('canvas')
    canvas.width = 120
    canvas.height = 120
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const look = () => {
      if (!context || !video.current?.videoWidth) return
      context.drawImage(video.current, 0, 0, canvas.width, canvas.height)
      const now = brightness(context.getImageData(0, 0, canvas.width, canvas.height).data)
      const next = hintFor(now, before, tilt)
      if (next === last) setHint(next)
      before = now
      last = next
    }
    const timer = setInterval(look, lookEvery)
    window.addEventListener('deviceorientation', onOrientation)
    return () => {
      clearInterval(timer)
      window.removeEventListener('deviceorientation', onOrientation)
    }
  }, [video])
  return hint
}

/** The outline over a video of `width` × `height`, white with a black edge so that it shows on any picture. */
function Guide({ face, width, height }: { face: TargetFace | undefined; width: number; height: number }): ReactElement {
  const shape = outlineOf(face)
  const k = 0.88 * Math.min(width / shape.width, height / shape.height)
  const [w, h] = [k * shape.width, k * shape.height]
  const line = Math.min(width, height) / 150
  const outline = {
    x: (width - w) / 2,
    y: (height - h) / 2,
    width: w,
    height: h,
    rx: shape.round ? w / 2 : line * 3,
    ry: shape.round ? h / 2 : line * 3,
    fill: 'none',
  }
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect {...outline} stroke="#000" strokeWidth={line * 2} />
      <rect {...outline} stroke="#fff" strokeWidth={line} />
    </svg>
  )
}

/** Switches the phone's light, where the camera has one. */
function Torch(props: { track: MediaStreamTrack; on: boolean; setOn: (on: boolean) => void }): ReactElement | null {
  const { track, on, setOn } = props
  const t = useText()
  if (!hasTorch(track)) return null
  const toggle = async () => {
    try {
      await setTorch(track, !on)
      setOn(!on)
    } catch (e) {
      // the light stays as it is, which the user sees
      console.error(e)
    }
  }
  return (
    <Button variant="default" onClick={() => void toggle()}>
      {t(on ? 'camera.lightOff' : 'camera.lightOn')}
    </Button>
  )
}

export function Camera({ face, onPhoto, onClose, onFail }: CameraProps): ReactElement {
  const t = useText()
  const stream = useCamera({ onClose, onFail })
  const video = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const [torch, setTorchOn] = useState(false)
  const [taking, setTaking] = useState(false)
  const hint = useHint(video)
  const track = stream?.getVideoTracks()[0]
  useEffect(() => {
    if (video.current) video.current.srcObject = stream ?? null
  }, [stream])
  const shoot = async () => {
    if (!video.current || !track) return
    setTaking(true)
    try {
      const photo = await takePicture(video.current, track, torch)
      // closed meanwhile: no photo is wanted
      if (video.current) onPhoto(photo)
    } catch (e) {
      console.error(e)
      if (video.current) onFail('camera.noPicture')
    }
  }
  // again when the phone is turned, and the picture with it
  const measure = () => {
    const { videoWidth: width = 0, videoHeight: height = 0 } = video.current ?? {}
    if (width && height) setSize({ width, height })
  }
  const { zIndex } = useWindow(true, onClose)
  return (
    <Modal
      opened
      zIndex={zIndex}
      fullScreen
      onClose={onClose}
      title={t('camera.take')}
      withCloseButton={false}
      transitionProps={{ duration: 0 }}
      classNames={{ content: 'camera', body: 'camera-body' }}
    >
      <div className="camera-view">
        <video
          ref={video}
          autoPlay
          muted
          playsInline
          aria-label={t('camera.live')}
          onLoadedMetadata={measure}
          onResize={measure}
        />
        {size && <Guide face={face} {...size} />}
      </div>
      <Text className="camera-hint" role="status" ta="center" mih="3.2em" fw={hint ? 700 : undefined}>
        {hint ? `⚠ ${t(`camera.${hint}`)}` : t('camera.fit')}
      </Text>
      <div className="camera-controls">
        <ActionIcon variant="default" aria-label={t('cancel')} onClick={onClose}>
          <LineIcon path="M5 5l14 14M19 5L5 19" size={22} />
        </ActionIcon>
        <button
          type="button"
          className="camera-shutter"
          aria-label={t('camera.shutter')}
          disabled={!size || taking}
          onClick={() => void shoot()}
        />
        {track && <Torch track={track} on={torch} setOn={setTorchOn} />}
      </div>
    </Modal>
  )
}
