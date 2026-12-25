import { type DBSchema, type IDBPDatabase, openDB } from 'idb'

type Use<S extends DBSchema, T> = (database: IDBPDatabase<S>) => Promise<T>

/** Runs calls on one kept connection to the database `name`; when a call fails, once more on a new one: a dropped connection fails every call. An error that `isAnswer` is not tried again. */
export function connection<S extends DBSchema>(
  name: string,
  create: (database: IDBPDatabase<S>) => void,
  isAnswer: (error: unknown) => boolean = () => false,
): <T>(use: Use<S, T>) => Promise<T> {
  let db: Promise<IDBPDatabase<S>> | undefined
  const open = () => (db ??= openDB<S>(name, 1, { upgrade: create }))
  return async (use) => {
    try {
      return await use(await open())
    } catch (error) {
      if (isAnswer(error)) throw error
      const dropped = db
      db = undefined
      dropped?.then(
        (d) => d.close(),
        () => {},
      )
      return use(await open())
    }
  }
}
