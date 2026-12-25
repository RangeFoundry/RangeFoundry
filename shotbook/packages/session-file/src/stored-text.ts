import { openDB } from 'idb'

/** The text of the copy `indexedDbAutosave(name)` keeps, as it is: read without the validator, for an app that is broken. Undefined when there is none; rejects when the browser does not give it. */
export async function storedText(name = 'shotbook'): Promise<string | undefined> {
  let isNew = false
  try {
    const db = await openDB(name, undefined, {
      // no database yet: none is made here, as it would lack its store
      upgrade: (_db, _old, _new, tx) => {
        isNew = true
        tx.done.catch(() => {})
        tx.abort()
      },
    })
    const text: unknown = await db.get('files', 'current')
    db.close()
    return typeof text === 'string' ? text : undefined
  } catch (error) {
    if (isNew) return undefined
    throw error
  }
}
