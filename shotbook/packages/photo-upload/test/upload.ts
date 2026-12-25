import sharp from 'sharp'

const photoSize = { width: 200, height: 100 }

export const photo: Buffer = await sharp({ create: { ...photoSize, channels: 3, background: '#a08060' } })
  .jpeg()
  .toBuffer()

export const marks: Record<string, unknown> = {
  version: 1,
  appVersion: '0.1.0',
  image: photoSize,
  shots: [{ x_px: 10.5, y_px: 20, diameter_px: 8 }],
  proposals: [{ x_px: 11, y_px: 21, diameter_px: 8, confidence: 0.9, leftOut: true }],
  unsure: [{ x_px: 200, y_px: 100 }],
  regions: [
    {
      outline: [
        { x_px: 0, y_px: 0 },
        { x_px: 9, y_px: 0 },
        { x_px: 0, y_px: 9 },
      ],
      holes: 3,
    },
  ],
  corrections: { added: 1, moved: 0, deleted: 2 },
  caliberMm: 7.82,
  target: 'fftir-810-200m-précision',
  allMarked: false,
  ownPhoto: true,
  publicOk: false,
  submittedBy: 'Zoë <b>',
  rightsTo: 'Erika Beispiel',
  consentVersion: 1,
  consentLanguage: 'en',
}
