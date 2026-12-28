# @rangefoundry/session-compare

Helps a screen pick 2 to 4 groups or sessions to compare: lists them, finds them by text, and reads the picks from an address.

```js
import { chosenOf, itemsOf, summaryOf } from '@rangefoundry/session-compare'
import { compare } from '@rangefoundry/session-stats'

const shots = [{ x: 0.004, y: 0.002 }, { x: -0.003, y: 0.001 }, { x: 0.001, y: -0.005 }]
const group = (id) => ({ id, name: id, distance: 50, aim: { x: 0, y: 0 }, shots })
const session = { id: 's1', date: '2026-05-16', groups: [group('g1'), group('g2')] }

const items = itemsOf({ format: 'shotbook', version: 5, sessions: [session] }, 'groups')
compare(chosenOf(items, ['s1/g1', 's1/g2']).map((item) => summaryOf(item, undefined))) // a row per value
```

- Give `summaryOf` the target faces in place of `undefined`. Without them, the shots on a sheet of several bulls count as one group.
- `finder` searches names, places, cartridges and dates. A number matches a date only when typed as one, such as 6.12.2026 or 2026-12-06.
- `pairsOf` gives up to four pairs to offer before anything is picked: the newest two with one setup, one weapon with two kinds of ammunition, two groups of one session, and one cartridge at two distances.
- `loadDifference` gives the one value entered in which the ammunition of the picked items differs, such as the charge. It gives none where more differs, where one of them lacks the value, or where weapon, face, distance and cartridge are not all known to be the same. A value that no item has may still differ, so say that it is about what was entered.
- `compareSearch` comes from `@rangefoundry/session-compare/address`, so an app can read an address without loading the rest.

The comparison itself is in [`session-stats`](../session-stats/README.md).

License: AGPL-3.0-or-later
