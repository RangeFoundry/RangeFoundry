# Hole model provenance

| File                    | SHA-256                                                            | Bytes   |
| ----------------------- | ------------------------------------------------------------------ | ------- |
| `hole-model-0.2.0.onnx` | `18ab267114a2025d4b2f91e5b44a682d2ed2c4e68f0612b4f57fe970b6cdbf4c` | 792,640 |

A trained heat-map net (ONNX opset 17). The weights are AGPL-3.0-or-later, like the Shotbook code. The training code is not in this repository.

The manifest `hole-model-0.2.0.json` holds the same hash and size, and a loader refuses a file that differs. Check a file with `shasum -a 256 hole-model-0.2.0.onnx`.

## Engine

`hole-net.wasm` runs this net and no other. It is built from `hole-net.c`, which is AGPL-3.0-or-later like the rest, with Zig 0.17.1 and holds no code of others. `pnpm run engine` in the folder above builds it again; the checks on GitHub do too, and fail when the file is not the one its source gives.

The scores below were measured with onnxruntime-web 1.31.1, which the manifest names. On the same 193 photos, without and with a stated bullet, and on 300 drawn ones the engine gives the same marks: none moves, and no score differs by more than 0.00001. A test compares the two on every change.

## Scores

On 193 validation photos, which we do not publish, with 2,217 holes: `detectTarget`, then `detectHoles`, threshold 0.45. Code of 25 December 2026, which measures the hole size on the photo. Recall / precision:

| 0.2.0                   | As the app searches, nothing stated | As the app searches, a bullet stated | Exact hole size on the photo given |
| ----------------------- | ----------------------------------: | -----------------------------------: | ---------------------------------: |
| Shipped seed            |                       0.802 / 0.892 |                        0.802 / 0.898 |                      0.827 / 0.910 |
| Mean of the three seeds |                       0.774 / 0.847 |                        0.780 / 0.864 |                      0.805 / 0.900 |
| Shipped seed, isolated  |                       0.876 / 0.790 |                        0.877 / 0.806 |                      0.891 / 0.836 |
| Shipped seed, close     |                       0.856 / 0.964 |                        0.867 / 0.965 |                      0.880 / 0.983 |
| Shipped seed, touching  |                       0.701 / 0.930 |                        0.691 / 0.929 |                      0.733 / 0.913 |

- Measured before the last update of the target catalogue, which is also of 25 December 2026. The code with it, and with the light centre of a face checked against the dark around it, lies within 1 of 100 for the shipped seed, found / false and recall / precision: nothing stated 1,778 / 217 and 0.802 / 0.891, a bullet stated 1,780 / 205 and 0.803 / 0.897, exact hole size given 1,831 / 180 and 0.826 / 0.910. The means of the three seeds were not measured again.
- A bullet stated: the common bullet that fits best, as the labels hold no bullet. It names the holes, but the size to search at comes from the photo.
- Exact hole size on the photo given: the labelled size in px. No user can state that, so this shows the model and not the app.
- What this means: these photos also chose the training step, the seed and the threshold, and language models made the labels, so a new user may see less.
- 119 of the 193 photos also chose how the size is measured and when a stated bullet's size is kept; the other 74 were read twice, once for each of the two.
- The shipped model is the best of three seeds of one recipe. The mean says what the recipe gives.
- Corrections per photo: median 2 in all three ways, 90th percentile 7, 8 and 7. The most is 40 with nothing stated, 40 with a bullet stated and 14 with the exact size.
- Sure marks (peak 0.60 or more), recall / precision: 0.696 / 0.940, 0.694 / 0.941, 0.701 / 0.972, in the order of the table.

### History

The same photos with the exact hole size on the photo given, with the code of 22 December 2026.

| Holes    | Count | 0.1.0 recall | 0.1.0 precision | 0.2.0 recall | 0.2.0 precision |
| -------- | ----: | -----------: | --------------: | -----------: | --------------: |
| All      | 2,217 |        0.634 |           0.877 |        0.822 |           0.901 |
| Isolated |   635 |        0.868 |           0.764 |        0.876 |           0.826 |
| Close    |   727 |        0.746 |           0.970 |        0.880 |           0.979 |
| Touching |   855 |        0.366 |           0.969 |        0.732 |           0.901 |

- The same photos chose the training step, the seed and the threshold, so the figures of 0.2.0 are slightly flattered.
- Corrections per photo: median 2, 90th percentile 7 (0.1.0: 3 and 9).
- Sure marks (peak 0.60 or more): recall 0.693, precision 0.965 (0.1.0: 0.498 and 0.934).
- On 300 drawn photos 0.2.0 is weaker than 0.1.0: recall 0.656 against 0.731, precision 0.810 against 0.936, and up to 141 false marks on one photo.

`hole-model-0.2.0-scores.json` holds all figures.
