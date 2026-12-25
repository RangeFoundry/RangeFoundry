# @rangefoundry/svg-drawings

Works out technical drawings of cartridges, bullets, their seating and target faces: lines, arcs, dimensions, and labels that do not overlap. A renderer turns them into SVG.

```js
import { figureModel, recordFigures, screenEm, screenWidth } from '@rangefoundry/svg-drawings/cartridge'

const side = 'cartridge'
const values = [
  { side, symbol: 'R1', value: 9.96 },
  { side, symbol: 'R', value: 1.27 },
  { side, symbol: 'P1', value: 9.93 },
  { side, symbol: 'H2', value: 9.65 },
  { side, symbol: 'L3', value: 19.15 },
]
const [figure] = recordFigures({ id: 'example', standard: 'CIP', table: 'IV', values })
const drawn = figure.drawn.filter((d) => d.side === side)
const em = screenEm([drawn])
figureModel(drawn, 'screen', em, screenWidth(drawn, em)) // { em, frame, cartridge, axis, layers, scale, ... }
```

- Lengths are in mm, angles in degrees. Shots given to `areaOf` and `viewOf` are in m.
- `@rangefoundry/svg-drawings/target` draws target faces: `bullShapes`, `centresOf`, `sheetOf`, `printOf`.
- `@rangefoundry/svg-drawings/bullet` draws a bullet from its dimensions: `bulletOutline`, `recordProfile`, `bulletFigureModel`. Where a dimension is missing it assumes a usual shape, says so in `notes` and tags those points `approximate`.
- `@rangefoundry/svg-drawings/seating` seats that bullet in a case and chamber: `chamberOf`, `seat`, `previewDrawn` for the depth, the volume behind the bullet and the jump to the lands.
- In a cartridge figure, a value that is missing or does not fit is left out and named in the figure's notes. None is guessed; three things are drawn as the sheets draw them without a value: the half round of a rimfire rim, a groove without E up to R + e, and a rim chamfer without an angle at 45°, which has a note.
- The renderer has to use the Inter font: the layout measures text with its widths (`src/core/advances.json`).
- The tests draw every record in `test/fixtures/cip-records.json` and take a minute or more.

## Changed since 0.5.1

- Gone: `targetFaceFigure`, `FaceFigure`, `FaceEllipse` and `FaceRect`. Use `bullShapes` for the zones and lines of one bull (full width and height `w` and `h`, not radii), `centresOf` for the bull centres (y up, not down), and `sheetOf` or `printOf` for the frame.
- `FaceShape` is now another name of `PrintedFace`. In it and in `FaceRing`, `fill` and `line` are a `FaceColour` (`black`, `white` or `green`), not any string, and an optional field is left out, not `undefined`.
- `NoteCode` has one more code, `chamferAngle`, and `drawnTables` has table `XI`.
- Cartridge outlines follow the sheets more closely, so paths and points differ from 0.5.1: `fillet` gives 16 steps by default, not 8, and `svgPath` writes 3 decimals, not 2.

License: code AGPL-3.0-or-later, `test/fixtures/` CC-BY-SA-4.0
