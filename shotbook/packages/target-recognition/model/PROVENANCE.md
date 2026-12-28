# Hole model provenance

| File                    | SHA-256                                                            | Bytes   |
| ----------------------- | ------------------------------------------------------------------ | ------- |
| `hole-model-0.3.0.onnx` | `8406ee9700aab5264cf134fe4550fe12f81fc82457b4a0f9071cd6aa8d3645e6` | 792,640 |
| `hole-model-0.2.0.onnx` | `18ab267114a2025d4b2f91e5b44a682d2ed2c4e68f0612b4f57fe970b6cdbf4c` | 792,640 |

Two heat-map nets with the same layers (ONNX opset 17). The weights are AGPL-3.0-or-later, like the Shotbook code.

- 0.3.0 searches the photo.
- 0.2.0 looks once more at the centre of a target, where 0.3.0 misses some holes, and searches a photo without a target face, with a sheet of several bulls, or on which 0.3.0 is sure of no hole. What it adds is never sure.

## Check a file

The manifest beside each file, such as `hole-model-0.3.0.json`, holds the same hash and size, and a loader refuses a file that differs. Check a file with `shasum -a 256 hole-model-0.3.0.onnx`.

## Engine

`hole-net.wasm` runs nets of these layers and no others. It is built from `hole-net.c`, which is AGPL-3.0-or-later like the rest, with Zig 0.17.1 and holds no code of others. `pnpm run engine` in the folder above builds it again; the checks on GitHub do too, and fail when the file is not the one its source gives.

The engine gives the marks of onnxruntime-web 1.31.1, which the manifest names. A test compares the two on every change.
