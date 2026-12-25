# @rangefoundry/target-recognition

Finds the target on a photo, works out its scale, and proposes the bullet holes. It names no browser or Node API: the caller decodes the photo and runs the hole model.

```js
import { detectHoles, detectTarget, modelManifest } from '@rangefoundry/target-recognition'
import * as ort from 'onnxruntime-web'

// image: { width, height, data } like a canvas ImageData, at most 2000 px on its longer side
// faces: the target faces of @rangefoundry/range-catalog
export async function holesOn(image, faces, manifestJson, modelBytes) {
  const holeDiameter = 0.0056
  const session = await ort.InferenceSession.create(modelBytes)
  const run = async ({ data, dims }) => {
    const { heat } = await session.run({ image: new ort.Tensor('float32', data, dims) })
    return { data: heat.data, dims: heat.dims }
  }
  const model = { manifest: modelManifest.parse(manifestJson), run }
  const target = await detectTarget(image, { faces, holeDiameter })
  return detectHoles(image, target, { holeDiameter, model })
}
```

## What it misses

The search proposes, and a person has to check. On 193 real test photos, which we do not publish:

| Of 100                                    | Holes found | Touching holes found | Marks that were right |
| ----------------------------------------- | ----------: | -------------------: | --------------------: |
| Nothing stated                            |          80 |                   70 |                    89 |
| A bullet stated                           |          80 |                   69 |                    90 |
| Exact hole size on the photo given        |          83 |                   73 |                    91 |
| Nothing stated, mean of three trainings   |          77 |                   66 |                    85 |
| A bullet stated, mean of three trainings  |          78 |                   66 |                    86 |
| Exact size given, mean of three trainings |          81 |                   70 |                    90 |

The bullet is the common one that fits best. No user can state the exact size on the photo: that row shows the model, not the app.

The shipped model is the best of the three trainings. These photos also chose its training step, seed and threshold, and language models made the labels, so a new user may see less. Half of the photos needed 2 corrections or fewer, one in ten needed 7 or more. The figures are for the code of 25 December 2026, before the last update of the target catalogue. With it, the holes found and the marks that were right lie within 1 of 100 for the shipped model. All scores are in [`model/PROVENANCE.md`](model/PROVENANCE.md).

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
- `beside` are marks past the edge of the paper. `unresolved` are regions of touching holes it cannot count.
- `holeDiameter` is the bullet's. It names the holes, but the model measures them on the photo: it tries up to 11 sizes on the whole photo and searches at the one where it finds most. With a fitted face it first tries the bullet's own size and keeps it when that clearly works. When it finds too little at any size, it goes by the bullet, or without one searches for small rifle holes on the photo's scale. Holes under about 1/110 of the photo's longer side are too small for this.
- `size` holds the common bullet the holes look like when it is not the stated one, or the size of the holes itself when no common bullet leaves such holes. `sizeClear` says whether the photo shows it clearly. A bullet leaves holes up to a fifth smaller than itself, so a 9 mm one can look like 7.8 mm.
- With `exact`, `holeDiameter` is the size of the holes on this very photo, as a label gives it. Nothing is measured then.
- Without `model`, or with holes too small for it, a simpler search answers. `detector` says which one did.

## The hole model

`model/hole-model-0.2.0.onnx` (792,640 bytes) and its manifest are exported as `@rangefoundry/target-recognition/model/*`. The weights are AGPL-3.0-or-later, like the code. The app checks the size and SHA-256 of the file against the manifest before it runs it.

## Accuracy gate

`scripts/holdout-gate.mts` scores the hole model and the simpler search on labelled photos. With drawn ones, in this folder:

```sh
node test/fixtures/target-photos/make-synthetic.mts --out <dir> --count 300
node scripts/holdout-gate.mts freeze --photos <dir> --labels <dir>/holes.json --freeze <freeze file>
node scripts/holdout-gate.mts score --photos <dir> --labels <dir>/holes.json --freeze <freeze file> --model model/hole-model-0.2.0.onnx --manifest model/hole-model-0.2.0.json
```

`freeze` stores a hash of the labels and of each photo before a model runs, and `score` refuses changed ones. Keep photos outside the repository or in `shotbook/local-data/`, which git ignores. The script refuses any other folder here.

- `label` in the result is a search at the exact hole size on the photo, which no user can state. `auto` knows neither the scale nor the hole size. The hole model then runs the app's own search, the simpler one searches for small rifle holes. The drawn photos rarely give a scale, so `auto` is low for the simpler search.
- Only sure marks count. The bar is precision 0.95, recall 0.90, touching holes 0.75, and at most 1 correction in the median and 3 at the 90th percentile. Model 0.2.0 does not reach it, which is why a person checks the marks.

Every image in `test/fixtures` is drawn by code. None is a photo.

License: AGPL-3.0-or-later, the model weights included
