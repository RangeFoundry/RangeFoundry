/** The live camera: whether the device has one to offer, its stream, the picture taken, and how the phone is held. */
import { useMediaQuery } from '@mantine/hooks'
import { useEffect, useState } from 'react'
import { readStored, writeStored } from '../stored.ts'

/** iOS asks before it tells how the phone is held; not in the DOM types of TypeScript. */
interface AskedOrientation {
  requestPermission?: () => Promise<PermissionState>
}

/** Whether the device is worked with a mouse: a photo is then most likely a file, to choose or to drop. */
export const useMouse = (): boolean => useMediaQuery('(pointer: fine)', false, { getInitialValueInEffect: false })

/** How Photo takes a picture: with the live camera, with the phone's own camera app, or not at all. */
export type CameraWay = 'live' | 'phone' | 'none'

/** What a file picker offers as photos; a browser may not know HEIC as an image. */
export const photoFiles = 'image/*,.heic,.heif'

/** The text that tells why there is no picture. */
export type CameraFailure = 'camera.notAllowed' | 'camera.notStarted' | 'camera.stopped' | 'camera.noPicture'

async function cameraWay(): Promise<CameraWay> {
  // no mediaDevices on plain http, where the file input still opens the phone's camera
  const devices = await navigator.mediaDevices?.enumerateDevices()
  if (!devices) return window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'none'
  return devices.some((d) => d.kind === 'videoinput') ? 'live' : 'none'
}

export function useCameraWay(): CameraWay {
  const [way, setWay] = useState<CameraWay>('none')
  useEffect(() => {
    let live = true
    cameraWay()
      .catch((): CameraWay => (window.matchMedia('(pointer: coarse)').matches ? 'phone' : 'none'))
      .then((w) => live && setWay(w))
      .catch((e: unknown) => console.error(e))
    return () => {
      live = false
    }
  }, [])
  return way
}

const noteKey = 'shotbook.camera-note'

/** Whether the user has read what the camera is for, which comes before the browser asks for it. */
export const noteSeen = (): boolean => readStored(noteKey) !== null
export const setNoteSeen = (): void => writeStored(noteKey, 'seen')

/** The rear camera at its highest resolution. */
export const openCamera = (): Promise<MediaStream> =>
  navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } },
  })

/** Why the camera did not open, for the user. */
export const whyNoCamera = (error: unknown): CameraFailure =>
  error instanceof DOMException && error.name === 'NotAllowedError' ? 'camera.notAllowed' : 'camera.notStarted'

export const stopCamera = (stream: MediaStream | undefined): void => {
  for (const track of stream?.getTracks() ?? []) track.stop()
}

/** Whether the light of the camera can be switched; `torch` is not in the DOM types of TypeScript. */
export const hasTorch = (track: MediaStreamTrack): boolean =>
  Reflect.get(track.getCapabilities?.() ?? {}, 'torch') === true

export const setTorch = (track: MediaStreamTrack, on: boolean): Promise<void> =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `torch` is not in the DOM types
  track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })

/** Some phones never answer takePhoto: after this many ms the video frame is taken. */
const photoWait = 5000

/** A still of the camera's full resolution, larger than the video. */
async function still(track: MediaStreamTrack): Promise<Blob> {
  const camera = new ImageCapture(track)
  const { imageWidth, imageHeight } = await camera.getPhotoCapabilities()
  const size = imageWidth?.max && imageHeight?.max ? { imageWidth: imageWidth.max, imageHeight: imageHeight.max } : {}
  return camera.takePhoto(size)
}

/** The frame the video shows. */
async function frame(video: HTMLVideoElement): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  canvas.getContext('2d')?.drawImage(video, 0, 0)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95))
  if (!blob) throw new Error('The camera gave no picture.')
  return blob
}

/** Takes the picture; with the light on (`torch`) from the video, as takePhoto would switch the light off. */
export async function takePicture(video: HTMLVideoElement, track: MediaStreamTrack, torch: boolean): Promise<File> {
  let blob: Blob | undefined
  if ('ImageCapture' in window && !torch) {
    const late = new Promise<undefined>((resolve) => setTimeout(resolve, photoWait))
    try {
      blob = await Promise.race([still(track), late])
    } catch (e) {
      console.error(e)
    }
  }
  blob ??= await frame(video)
  return new File([blob], 'camera.jpg', { type: blob.type })
}

/** Asks iOS, in a tap, to tell how the phone is held; elsewhere there is nothing to ask. A no only leaves out the hint. */
export async function askOrientation(): Promise<void> {
  if (!('DeviceOrientationEvent' in window)) return
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- iOS only, not in the DOM types
  const asked = DeviceOrientationEvent as unknown as AskedOrientation
  try {
    await asked.requestPermission?.()
  } catch (e) {
    console.error(e)
  }
}
