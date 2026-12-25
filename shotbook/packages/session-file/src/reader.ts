/** The part that reads and writes files, with its validator: loaded apart, so that an app draws its first screen without it. */
import { FileReaderError } from './error.ts'

type FileReader = typeof import('./file.ts')

let loaded: FileReader | undefined

/** The part, once it is loaded. */
export const fileReader = (): FileReader | undefined => loaded

/** Loads the part, or tries again after a failure; throws a {@link FileReaderError}. */
export async function loadFileReader(): Promise<FileReader> {
  try {
    loaded ??= await import('./file.ts')
    return loaded
  } catch (error) {
    throw new FileReaderError(error)
  }
}
