# @rangefoundry/photo-marks

The bullet holes marked on a photo, from the search until they become shots of a group: add, move, keep, delete, say that a shot missed the paper, and undo.

```js
import { counted, markReducer, noMarks } from '@rangefoundry/photo-marks'

const found = markReducer(noMarks, { do: 'found', marks: [{ x: 10, y: 10, d: 8, confidence: 0.9, sure: true }] })
counted(markReducer(found, { do: 'place', at: { x: 50, y: 50 }, d: 8 }).marks) // two marks
```

- A new search never takes back what the user did.
- `counted` leaves out the unsure marks nobody confirmed.
- `placer` turns a point of the photo into one on the target. `withPhotoShots` puts the shots into the group.
- Marks are in px of the photo, y down. Shots are in m on the target, y up.

It does not search or draw: [`target-recognition`](../target-recognition/README.md) searches, [`range-ui`](../range-ui/README.md) draws.

License: AGPL-3.0-or-later
