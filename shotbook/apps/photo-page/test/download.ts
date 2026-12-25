/** Makes downloads of the upload bucket with drawn photos. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

export const env: Record<string, string | undefined> = {
  VITE_IMPRINT_NAME: 'Erika Beispiel',
  IMPRINT_URL: 'https://shotbook.example/#/imprint',
}

const size = { width: 200, height: 100 }
const drawn = (background: string) =>
  sharp({ create: { ...size, channels: 3, background } })
    .withExif({ IFD0: { Make: 'SecretCam' } })
    .jpeg()
    .toBuffer()

/** Stores a photo as the Worker does, except for `changes`; its color tells it from others. */
export async function store(
  folder: string,
  id: string,
  { color = '#a08060', ...changes }: Record<string, unknown> & { color?: string } = {},
): Promise<void> {
  const marks = {
    version: 1,
    appVersion: '9.8.7',
    image: size,
    shots: [
      { x_px: 50.5, y_px: 40, diameter_px: 8 },
      { x_px: 90, y_px: 60 },
    ],
    proposals: [{ x_px: 11, y_px: 21, diameter_px: 8, confidence: 0.912 }],
    unsure: [],
    regions: [],
    corrections: { added: 1, moved: 0, deleted: 2 },
    caliberMm: 7.82,
    target: 'issf-50m-rifle',
    allMarked: true,
    ownPhoto: true,
    publicOk: true,
    submittedBy: 'Zoë',
    rightsTo: 'Erika Beispiel',
    consentVersion: 1,
    consentLanguage: 'en',
    receivedAt: '2026-12-23T04:05:06.789Z',
    ...changes,
  }
  const at = join(folder, 'inbox', id)
  mkdirSync(at, { recursive: true })
  writeFileSync(join(at, 'marks.json'), JSON.stringify(marks))
  writeFileSync(join(at, 'photo.jpg'), await drawn(color))
}
