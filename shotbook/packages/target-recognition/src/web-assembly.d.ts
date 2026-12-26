/** The one call of `hole-net.ts`: every target runtime has it, the types of the language alone do not. */
declare namespace WebAssembly {
  function instantiate(
    bytes: ArrayBufferView | ArrayBuffer,
    imports: object,
  ): Promise<{ instance: { exports: object } }>
}
