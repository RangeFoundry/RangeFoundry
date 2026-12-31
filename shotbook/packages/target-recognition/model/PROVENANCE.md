# Hole model provenance

| File                      | SHA-256                                                            | Bytes   |
| ------------------------- | ------------------------------------------------------------------ | ------- |
| `hole-model-0.4.0-a.onnx` | `1d85ad93cbab15c3eb36d57516d9eb83903048b56b7c35977a03c99fec329189` | 792,640 |
| `hole-model-0.4.0-b.onnx` | `0dfe6152652715e9e32da3ad283ebaa8e80f7c50547e6e7a7daccd78668caa47` | 792,640 |

Two heat-map nets with the same layers (ONNX opset 17). The weights are AGPL-3.0-or-later, like the Shotbook code.

- 0.4.0-a searches the photo.
- 0.4.0-b looks once more at the centre of a target, where 0.4.0-a misses some holes, and searches a photo without a target face, with a sheet of several bulls, or on which 0.4.0-a is sure of no hole. What it adds is never sure.

## Check a file

The manifest beside each file, such as `hole-model-0.4.0-a.json`, holds the same hash and size, and a loader refuses a file that differs. Check a file with `shasum -a 256 hole-model-0.4.0-a.onnx`.

## Engine

`hole-net.wasm` runs nets of these layers and no others. It is built from `hole-net.c`, which is AGPL-3.0-or-later like the rest, with Zig 0.17.1 and holds no code of others. `pnpm run engine` in the folder above builds it again; the checks on GitHub do too, and fail when the file is not the one its source gives.

The engine gives the marks of onnxruntime-web 1.31.1, which the manifest names. A test compares the two on every change.
