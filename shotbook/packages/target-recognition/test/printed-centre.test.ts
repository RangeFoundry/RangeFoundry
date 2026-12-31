import { expect, it } from 'vitest'
import { pickedScale } from '../src/detect.ts'
import { onPrintedCentre } from '../src/printed-centre.ts'
import { defined } from './defined.ts'
import { faceById, project, render } from './face-render.ts'

it('tells a mark on the print from dark shots in the dead centre of a bull, which look like one another', () => {
  const face = faceById('bdmp-nr6')
  const bulls = defined(face.bulls).map((b) => ({ x: b.x.value, y: b.y.value }))
  const holes = bulls.slice(0, 5).map((b) => ({ ...b, diameter: 5.6 }))
  const camera = { width: 1518, height: 1041, pxPerMm: 4.1, depth: 5, at: { x: 788, y: 520 } }
  const { image, h } = render({ face, bulls: true, camera, line: 0.2, noise: 2, holeGrey: 70, torn: true, holes })
  const marks = bulls.slice(0, 7).map((b, bull) => ({ ...project(h, b), bull, sure: bull === 6 }))
  const printed = onPrintedCentre(image, defined(pickedScale(image, face)).fit, marks, 5.6 * camera.pxPerMm)
  // the last one is sure
  expect([...printed].map((m) => m.bull)).toEqual([5])
})
