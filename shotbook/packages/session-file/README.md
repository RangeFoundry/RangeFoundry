# @rangefoundry/session-file

Opens and saves Shotbook files (`.shotbook.json`), exports shots as CSV, and keeps an autosave copy and the photos in the browser.

```js
import { parseShotbook, serialiseShotbook } from '@rangefoundry/session-file'

const file = parseShotbook('{ "format": "shotbook", "version": 5, "sessions": [] }')
serialiseShotbook(file) // the text to save
```

| To                     | Use                                                                                |
| ---------------------- | ---------------------------------------------------------------------------------- |
| Read a file            | `openShotbookFile`, `readShotbook`, `parseShotbook`; files over 16 MiB are refused |
| Load the reader later  | `loadFileReader`, which loads these functions and their validator                  |
| Save one session       | `oneSession`, `sessionFileName`                                                    |
| Add one session        | `sessionToAdd`, `sameSession`, `withAdded`                                         |
| Export a table         | `shotsCsv`: one row per shot, then one per velocity                                |
| Autosave               | `Saver` with `indexedDbAutosave`                                                   |
| Keep photos            | `indexedDbPhotos`                                                                  |
| Rescue the stored text | `storedText`, which works without the validator                                    |

Errors are `ShotbookFileError` (the bad fields are in `problems`), `FileReaderError` (the reader did not load), `ChangedElsewhereError` (another tab saved) and `SlowSaveError` (a save took over 2.5 seconds).

It does not merge the sessions of two files. `oneSession` takes along the user's own target faces, weapons, ammunition and disciplines that the session uses, a weapon without its note, ammunition without its load, lot and note, those of its groups included, unless told to keep them (`hidesLoads` says whether there is any of that), and a discipline with the own faces of its stages and with every one it also counts as. Photos are never in a session file.

## Versions of the file

The current version is 9. Older files open as version 9. A file is written in the oldest version that has all it holds, so that older apps read it: without a lot of ammunition of the list and the `test` of a session, a load ladder or an ammunition test, as version 8, without ammunition and without the barrel length and variant of a weapon as version 7, without disciplines too as version 6, without weapons and misses too as version 5. Of a newer version they say that the file is newer, and leave it as it is.

| Version | Added                                                                                                                                                                                                                                         |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2       | `velocities` of a group                                                                                                                                                                                                                       |
| 3       | `name` of a session                                                                                                                                                                                                                           |
| 4       | Cartridge, discipline and distance of each group, `suggestedFaceId`, `leftOpen` (values the user cleared)                                                                                                                                     |
| 5       | `faces`, the target faces the user entered                                                                                                                                                                                                    |
| 6       | `weapons`, those the user entered; `weaponId` of a session and a group; `misses` of a group                                                                                                                                                   |
| 7       | `disciplines`, those the user entered                                                                                                                                                                                                         |
| 8       | `ammunition`, that the user entered or that comes from the list of the app, whose `id` starts with `list:` and which is `retired`; `ammunitionId` of a session and a group; `loadChange` of a group; `barrelLength` and `variant` of a weapon |
| 9       | `lot` of a session and a group: that of its ammunition of the list, never beside ammunition the user entered; `test` of a session: a load ladder or an ammunition test                                                                        |

- Velocities on shots move to the list of the group. `readShotbook` then names `shotVelocities` in `losses` and returns the old data in `old`, so the app can offer it before it writes.
- `notes` of a group or a shot, which version 5 could hold, are dropped.
- Before version 4, a group was shot with what its session said, so it gets those values.
- For a new version, add a step to `upgrades` in `src/migrate.ts`.
- A file of which reading keeps fewer sessions, groups, shots, velocities or entries of the user's own than it holds is refused like a damaged one, so no fault in a step can cost data.

## The copy from before an update

The first save of an app with a higher `fileVersion` than the last one keeps the text it replaces, in the same transaction. `kept` of the autosave store gives it with its day. The first save after 30 days deletes it, and so does a save over a copy that could not be read. A save that fails is tried once more without that copy, as a device may have no room for both.

## CSV

- With a decimal comma, the cells are parted by semicolons.
- It does not hold the session note: that is in the Shotbook file.
- A text cell that starts like a formula gets a leading `'`, so a spreadsheet does not run it.
- `x` and `y` are those of the file. `x from bull` and `y from bull` count from the bull the shot belongs to.
- `lot` is that of ammunition of the list, as its group has it.
- `discipline`, `rings`, `rings in tenths` and `inner ten` say what a shot scored, excluded and sighting shots too. They are empty for a group without a score, or with one that rests on something nobody confirmed.

License: AGPL-3.0-or-later
