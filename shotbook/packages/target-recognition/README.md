# @rangefoundry/target-recognition

Finds the target on a photo, works out its scale, and proposes the bullet holes. It names no browser or Node API: the caller decodes the photo and loads the files of the hole model.

```js
import { detectHoles, detectTarget, holeNet, modelManifest } from '@rangefoundry/target-recognition'

// image: { width, height, data } like a canvas ImageData, at most 2000 px on its longer side
// faces: the target faces of @rangefoundry/range-catalog
// manifestJson, modelBytes, engineBytes: hole-model-0.4.0-a.json, hole-model-0.4.0-a.onnx and hole-net.wasm of the folder model;
// `atCentre` on the model, made the same way from hole-model-0.4.0-b, finds holes that it misses, as at the very centre of a target
export async function holesOn(image, faces, manifestJson, modelBytes, engineBytes) {
  const holeDiameter = 0.0056
  const model = { manifest: modelManifest.parse(manifestJson), run: await holeNet(engineBytes, modelBytes) }
  const target = await detectTarget(image, { faces, holeDiameter })
  return detectHoles(image, target, { holeDiameter, model })
}
```

## What it misses

The search proposes, and a person has to check. In our test the search with both models found 74 of 100 holes with nothing stated, and 74 of 100 marks were right. A mark that only `atCentre` finds is never `sure`. Other targets and cameras may do better or worse.

## Functions

| Function                         | Does                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| `detectTarget`                   | Finds the scale: from a known face, else a coin, card, ruler or cartridge, else the paper |
| `statedScale`                    | The same when the user has said which face it is                                          |
| `pickedScale`, `measuredScale`   | The scale by hand: from a face, or from two points a known distance apart                 |
| `detectHoles`                    | The holes, surest first                                                                   |
| `straightened`                   | The photo as if taken square on                                                           |
| `photoQuality`                   | What makes the photo hard; an empty list does not promise a good search                   |
| `hintFor`, `tiltOf`, `outlineOf` | Help while the camera is open                                                             |

Points on the photo are in px from its top left edge. Points on the target are in m from its centre, x right, y up.

**The scale**

- `guessed` says that a person has to confirm it. `alternatives` names the other faces that fit.
- Faces with the same rings in another size look the same on a photo. Only a coin, a card or the user can tell them apart.
- `prefer` decides which face a guess names. It never makes the guess certain.
- A face with `photoSearch: false` is only named in `alternatives`, never as the guess.

**The holes**

- `marks` are the holes, each with `confidence` and `sure`. `missed` are likely holes the search left out, for a caller that knows how many shots were fired.
- Where at least 20 places, each one hole across, are darker than 30 of 255, the model runs once more there with the dark values raised. It adds the holes that only this run finds to `marks`, and they are never `sure`. If that run fails, the marks of the first one stand.
- With `atCentre` on the model, that second model looks once at the centre of a fitted face of one bull, where the first one marked nothing within half a hole. What it adds is never `sure`. Nothing is added nearer than one hole diameter to a mark. If the look fails, the marks stand as they are.
- `atCentre` also searches the whole photo without a fitted face, on a sheet of several bulls, and where the first model is sure of no hole or cannot see holes of the size at all. What only it finds becomes marks, none of them `sure`; without a face, and where the first model is sure of a hole, only what `atCentre` is sure of. The rest of its finds go to `missed`. Some marks can be printed centres.
- On a sheet of several bulls whose places are known, a mark that is not `sure` goes to `missed` when it lies on the printed centre of its bull and at least two bulls without a mark look the same there.
- `beside` are marks past the edge of the paper, and with the rings of a face known marks off them and away from the group, however clear, such as handwriting or a miss. `clearMiss` tells those of the latter that are as clear as a shot, so a caller that knows how many shots were fired can count them. `unresolved` are regions of touching holes it cannot count.
- `holeDiameter` is the bullet's. It names the holes, but the model measures them on the photo: it tries up to 11 sizes on the whole photo and searches at the one where it finds most. With a fitted face it first tries the bullet's own size and keeps it when that clearly works. When it finds too little at any size, it goes by the bullet, or without one searches for small rifle holes on the photo's scale. Holes under about 1/110 of the photo's longer side are too small for this.
- `size` holds the common bullet the holes look like when it is not the stated one, or the size of the holes itself when no common bullet leaves such holes. `sizeClear` says whether the photo shows it clearly. A bullet leaves holes up to a fifth smaller than itself, so a 9 mm one can look like 7.8 mm.
- With `exact`, `holeDiameter` is the size of the holes on this very photo. Nothing is measured then.
- Without `model`, or with holes too small for it, a simpler search answers. `detector` says which one did.

**The blur**

`photoQuality` says `blur` when the sharpest edges round the `marks` are wider than a quarter of a hole, in any one direction, as a moving camera blurs only one. Without marks it takes the whole photo, and a hole as 1/40 of its longer side.

## The hole model

`model/hole-model-0.4.0-a.onnx`, `model/hole-model-0.4.0-b.onnx` for the centre (792,640 bytes each) and their manifests are exported as `@rangefoundry/target-recognition/model/*`. The weights are AGPL-3.0-or-later, like the code. The app checks the size and SHA-256 of the file against the manifest before it runs it.

`holeNet` runs it with `model/hole-net.wasm` (9 kB), an engine made for nets of these layers alone: one thread, WebAssembly SIMD. It refuses a model file that is cut off, of another ONNX opset or with other layers. For a net of another shape, change `model/hole-net.c` and the shapes in `src/hole-net.ts`, then build it with Zig 0.17.1 as `zig`:

```sh
pnpm run engine
```

`test/hole-net.test.ts` compares it with ONNX Runtime, which only the tests and the accuracy gate use.

## Accuracy gate

`scripts/holdout-gate.mts` scores the hole model and the simpler search on photos whose holes are known. With drawn ones, in this folder:

```sh
node test/fixtures/target-photos/make-synthetic.mts --out <dir> --count 300
node scripts/holdout-gate.mts freeze --photos <dir> --labels <dir>/holes.json --freeze <freeze file>
node scripts/holdout-gate.mts score --photos <dir> --labels <dir>/holes.json --freeze <freeze file> --model model/hole-model-0.4.0-a.onnx --manifest model/hole-model-0.4.0-a.json
```

`freeze` stores a hash of the file with the holes and of each photo before a model runs, and `score` refuses changed ones. Keep photos outside the repository or in `shotbook/local-data/`, which git ignores. The script refuses any other folder here.

- `label` in the result is a search at the exact hole size on the photo, which no user can state. `auto` knows neither the scale nor the hole size. The hole model then runs the app's own search, the simpler one searches for small rifle holes. The drawn photos rarely give a scale, so `auto` is low for the simpler search.
- Only sure marks count. The bar is precision 0.95, recall 0.90, touching holes 0.75, and at most 1 correction in the median and 3 at the 90th percentile. Model 0.4.0-a does not reach it, which is why a person checks the marks.

Every image in `test/fixtures` is drawn by code. None is a photo.

License: AGPL-3.0-or-later, the model weights included
