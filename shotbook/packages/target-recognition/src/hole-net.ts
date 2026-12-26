/** Runs the hole model with a small WebAssembly module made for its layers alone (`model/hole-net.c`), from the model's ONNX file. */
import { nth } from '@rangefoundry/statistics'
import { ModelContractError, type RunModel } from './learned-detector.ts'

/** What the net does, in the order of the model file, and the shapes [out, in, height, width] of its convolutions, as `model/hole-net.c` has them. */
const CONVOLVE = 'Conv Relu '
const DOUBLE = 'Constant Resize Concat '
const STEPS = `Constant Sub ${CONVOLVE.repeat(8)}${(DOUBLE + CONVOLVE).repeat(3)}${CONVOLVE}Conv Sigmoid`
const SHAPES =
  '16,3,3,3 16,16,3,3 32,16,3,3 32,32,3,3 48,32,3,3 48,48,3,3 64,48,3,3 64,64,3,3 48,112,3,3 32,80,3,3 16,48,3,3 16,16,3,3 1,16,1,1'
const OPSET = 17

const tooShort = () => new ModelContractError('The model file is cut off or damaged')

type Field = { id: number; value: number; bytes: Uint8Array }

/** The fields of a protobuf message, the format of ONNX files: whole numbers in `value`, the rest in `bytes`. */
function* fieldsOf(message: Uint8Array): Generator<Field> {
  let at = 0
  const whole = () => {
    let [value, scale] = [0, 1]
    for (;;) {
      const byte = message[at++]
      if (byte === undefined) throw tooShort()
      value += (byte & 127) * scale
      if (byte < 128) return value
      scale *= 128
    }
  }
  while (at < message.length) {
    const key = whole()
    // a whole number, 8 bytes, as many bytes as the number before them says, or 4 bytes; 3 and 4 are no longer in use
    const kind = key & 7
    const value = kind === 0 || kind === 2 ? whole() : 0
    const length = [0, 8, value, undefined, undefined, 4][kind]
    if (length === undefined || at + length > message.length) throw tooShort()
    yield { id: Math.floor(key / 8), value, bytes: message.subarray(at, at + length) }
    at += length
  }
}

const all = (message: Uint8Array, id: number) => [...fieldsOf(message)].filter((f) => f.id === id)
const text = (field: Field | undefined) => String.fromCharCode(...(field?.bytes ?? []))

/** The weights and biases of the model file in the order the net uses them; throws a `ModelContractError` for a file of another net. */
function weightsOf(onnx: Uint8Array): Uint8Array[] {
  // ModelProto: graph 7, opset_import 8 with version 2; GraphProto: node 1, initializer 5; NodeProto: input 1, op_type 4
  const [graph] = all(onnx, 7)
  if (!graph) throw tooShort()
  const opset = all(onnx, 8).map((o) => all(o.bytes, 2)[0]?.value)
  if (opset.join() !== String(OPSET))
    throw new ModelContractError(`The model file is of ONNX opset ${opset.join()}, not ${OPSET}`)
  // TensorProto: dims 1, data_type 2 (1 for 32-bit floats), name 8, raw_data 9
  const tensors = new Map(
    all(graph.bytes, 5).map(({ bytes }) => {
      const dims = all(bytes, 1).map((d) => d.value)
      const data = all(bytes, 9)[0]?.bytes
      const size = dims.reduce((product, d) => product * d, 4)
      if (all(bytes, 2)[0]?.value !== 1 || data?.length !== size)
        throw new ModelContractError('The model file holds weights that are not whole 32-bit floats')
      return [text(all(bytes, 8)[0]), { dims: dims.join(), data }] as const
    }),
  )
  const nodes = all(graph.bytes, 1).map(({ bytes }) => ({
    step: text(all(bytes, 4)[0]),
    inputs: all(bytes, 1).map(text),
  }))
  const parts = nodes.filter((n) => n.step === 'Conv').map((n) => n.inputs.slice(1).map((name) => tensors.get(name)))
  // a bias for each channel out
  const shapes = SHAPES.split(' ').map((shape) => `${shape} ${shape.split(',', 1).join()}`)
  if (
    nodes.map((n) => n.step).join(' ') !== STEPS ||
    parts.map((p) => p.map((t) => t?.dims).join(' ')).join() !== shapes.join()
  )
    throw new ModelContractError('The model has other layers than the net that runs it')
  return parts.flatMap((p) => p.flatMap((t) => t?.data ?? []))
}

/** What `model/hole-net.c` exports; an address of 0 says no. */
type Exports = {
  memory: { buffer: ArrayBuffer }
  weights: () => number
  init: () => void
  room: (width: number, height: number) => number
  run: () => number
}

/** The model call for `learnedDetector`: `wasm` is the file `model/hole-net.wasm`, `onnx` the model file. Rejects with a `ModelContractError` for a model file this net cannot run; so does the call for a picture it has no room for. */
export async function holeNet(wasm: Uint8Array | ArrayBuffer, onnx: Uint8Array): Promise<RunModel> {
  const weights = weightsOf(onnx)
  const { instance } = await WebAssembly.instantiate(wasm, {})
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what model/hole-net.c exports
  const net = instance.exports as Exports
  // the shapes were checked above, so the weights fill their place exactly
  let at = net.weights()
  for (const w of weights) {
    new Uint8Array(net.memory.buffer).set(w, at)
    at += w.length
  }
  net.init()
  return async ({ data, dims }) => {
    const [height, width] = [nth(dims, 2), nth(dims, 3)]
    if (dims.join() !== [1, 3, height, width].join() || data.length !== 3 * height * width)
      throw new ModelContractError(`The net takes one picture of 3 channels, not ${dims.join(' x ')}`)
    const picture = net.room(width, height)
    if (!picture) throw new ModelContractError(`The net has no room for ${width} x ${height} px`)
    // `room` may have made the memory larger, and that gives it a new buffer
    new Float32Array(net.memory.buffer, picture, data.length).set(data)
    const heat = new Float32Array(net.memory.buffer, net.run(), (width * height) / 4)
    return { data: heat.map((v) => 1 / (1 + Math.exp(-v))), dims: [1, 1, height / 2, width / 2] }
  }
}
