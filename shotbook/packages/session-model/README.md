# @rangefoundry/session-model

The data of Shotbook: sessions with groups, groups with shots and velocities. It has the Zod schemas, the types, and functions that make and edit them.

```js
import { newId, newSession, shotbookFileSchema } from '@rangefoundry/session-model'

shotbookFileSchema.parse({ format: 'shotbook', version: 9, sessions: [newSession(newId())] })
```

- Values are in SI units. An edit returns a new value and leaves the old one as it was.
- Velocities are a list of the group, not tied to its shots.
- Cartridges, faces and disciplines are only ids, so a file reads without the catalogue.
- `faces` of a file are the round target faces the user entered. The sizes behind an id never change: `withOwnFace` adds an edited face under a new id and retires the old one, and `withoutOwnFace` only retires it. So every group keeps its rings and its score. A new name alone keeps the id. To join two files, `withFreeFaceIds` gives a face an id of its own where the other file has other sizes under it (that of an earlier copy, where there is one), and `withOwn` offers no face that one of the two retired.
- `weapons` of a file are the user's own: a name, and optional a cartridge, a barrel length, a variant, a note and `click`, the angle one click of its sight moves the hits by. A change keeps the id, as no score depends on a weapon, and `withoutOwnWeapon` only retires it. A session and its groups hold one by `weaponId`; reading a file drops an id that names none of its weapons. `misses` of a group are its shots that hit no paper. `inOldestVersion` leaves out a retired weapon that nothing uses, gives a file without ammunition, barrel lengths and variants version 7, one without disciplines too version 6, and one without weapons and misses too version 5, which older apps read.
- `ammunition` of a file is the user's own: a name and a `kind` (`factory`, `pellet` or `load`), and optional a cartridge, a bullet with its weight, a head size, a lot, a note and, for an own load, `load` with the powder, its charge, the primer, the case and the length. A session and its groups hold one by `ammunitionId`. A change keeps the id and shows in all that was shot with it; to keep the old values there, add the changed one under a new id. `loadChange` of a group is the charge or length it was shot with where that is not the one of the load. An empty value is not known and never guessed. Joining two files fills in what is missing here and overwrites nothing; `differingAmmunition` names what has another value there. Factory ammunition of the app's list stands there too, under its id in the list (`listedId`, `isListedId`), with the values it had when it was picked and always `retired`: an app that does not know the list still names it, and nobody is offered it as their own. Reading a file sets `retired` where such an app has dropped it, and makes an entry that got a lot or a note there one of the user's own, under another id. Its `lot` is that of the group, and of the session for the next one: another ammunition takes it away, and beside ammunition of the user's own, which has its lot itself, a file has none.
- `disciplines` of a file are the user's own: a name and stages, each with a face, a distance and its shots, and optional `tenths`, `best` (only the best shots count) and, on one stage, `alsoScoredAs`. A change keeps the id, so the results of its sessions follow it, and `withoutOwnDiscipline` only retires it. A stage names the face it was made with; `currentFaceId` leads to the one that took its place. To add a session beside others, `withFreeIds` gives a discipline an id of its own where the other file has another programme under it, as with a face. Where a file takes the place of all sessions its disciplines keep their ids, and only `withFreeFaceIds` is needed.
- Statistics are never stored. The schemas refuse keys they do not know.
- A group without a cartridge, distance or discipline has none. `suggestionsFor` proposes values from the photo, the weapon or the ammunition set on the group, earlier groups, the only face of the discipline set on the group or its session, and older sessions, for the user to confirm.
- Wind and light are one English text each, such as `strong from NE; gusts at the berm`. `readCondition` takes it apart. Text in another form is a note.
- A session has one note, `notes`, for all its groups: free text. A short note in it ends at a semicolon or a line end: `addNote` and `removeNote` change one, `usedNotes` lists the user's own, those used often and lately first. Notes that groups and shots had in earlier files are dropped when read.
- `recorded`, `undone` and `redone` keep one undo history for anything that is replaced as a whole. `changeOf` says what an edit of a group changed.

It does not read or write files: [`session-file`](../session-file/README.md) does.

License: AGPL-3.0-or-later
