# @rangefoundry/session-stats

Statistics and scores of groups and sessions, and the comparison of 2 to 4 of them.

```js
import { compare, groupStats, groupSummary, onlyDifferences } from '@rangefoundry/session-stats'

const group = (id, size) => ({
  id,
  name: id,
  distance: 50,
  aim: { x: 0, y: 0 },
  shots: Array.from({ length: 15 }, (_, i) => ({ x: size * Math.cos(i * 2.4), y: size * Math.sin(i * 2.4) })),
})
const summaries = [group('a', 0.005), group('b', 0.015)].map((g) => groupSummary(groupStats(g)))
onlyDifferences(compare(summaries)).map((row) => row.metric) // ['cep']
```

| Function                             | Gives                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------- |
| `groupStats`, `sessionStats`         | Sizes, offset from aim and velocities, with intervals                                    |
| `scoreOf`, `pointsPerShot`           | Ring scores, from the records of a catalogue, whole rings and tenths apart               |
| `compare`, `onlyDifferences`         | Differences to the first one, `meaningful` where a test finds one                        |
| `usualSpread`                        | How many times the smallest group the largest is in half of all cases with one load      |
| `readsLow`                           | Whether a group is so small that its mean radius reads clearly low                       |
| `sessionResults`                     | The results of a session by discipline: stages, shots and maximum of the programme       |
| `resultsByDiscipline`, `progressOf`  | The results of a discipline over all sessions, points per shot, and whether they changed |
| `sizesByCartridge`                   | The groups without a discipline pooled by cartridge and distance                         |
| `shotsOverTime`                      | Sessions and shots by day, month or year                                                 |
| `placedGroups`, `placedResults`      | The groups by face and distance or around their aim, or by the face of a discipline      |
| `hitPosition`                        | Where the shots of several sessions lie, also by month or year, and whether that moved   |
| `strayShots`                         | The far-off shot a difference rests on, or that makes a value much larger                |
| `comparePicture`                     | The compared shots, CEP and stray shots on one scale: angles where the distances differ  |
| `usesOf`, `disciplinesOf`            | Sessions, shots and last day of what groups name, and the disciplines a group counts for |
| `cutTo`, `wholeResults`, `optionsOf` | What is left of the sessions and the results for one weapon, ammunition or cartridge     |
| `shotPlace`, `spread`                | Where a shot is on its bull; all shots about their group's centre                        |

`groupStats` also gives the `shape` of a group: where its centre, its two farthest shots, its box and its SD ellipse lie, so that a drawing has the same numbers.

## What counts

- Excluded shots and velocities are in no value. Excluding a shot does not exclude a velocity.
- Cold-bore shots count in the group size. Cold-bore velocities do not count in the string.
- On a sheet of several bulls, each shot counts from its nearest bull. Shots on a sighting bull count nowhere.
- A session pools its groups, each about its own centre and mean, so different cartridges do not widen the spread. Groups without a distance are left out of the size.
- A score counts in tenths only when the discipline does; in a session, when all of them do. Otherwise it is in whole rings, with the tenths beside it where the face can do them. `compare` sets whole rings against whole rings and tenths against tenths, each over all scored shots.
- The hole size for a score is the gauge of the discipline's event, else the bullet diameter, else the gauge of the event nearest in distance that has one; of events within a tenth of the distance, one of the face's own federation comes first. Without a distance, a face with several events has a score only where all of them give the same.

## How compare decides

It tests three values: the CEP and the velocity SD with Levene's test, the velocity mean with Welch's t test. Extreme spread and mean radius are not tested, as the CEP tests the size already.

- Levene's test compares the mean distance of the shots from the centre of their group, or of the velocities from their mean. An F test of the variances takes a few far-off shots for a wider group. The distances are corrected for the centre that the same few shots gave. A difference is shown only if the CEP or the SD differs in the same direction.
- All tests share one limit (Holm). Where nothing differs, about 5 of 100 comparisons or fewer show anything, also when 1 shot in 20 has three times the spread. With such shots and unequal numbers, as 5 against 20, it is up to 8. `pnpm run simulate` checks this in about a minute.
- The price: groups of 5 that differ by three times or more are found less often than with the F test.
- For a mean of fewer than 10 velocities against over twice as many, the degrees of freedom move towards those of the smaller string. Welch's own give too many false alarms there.
- `tooFew` means that a spread twice as large would be missed in more than 2 of 10 cases, or that a mean has fewer than 5 velocities. For two setups it ends at about 14 shots each for the CEP of round groups, with velocities at about 17, and at 33 for the SD.
- One far-off shot alone seldom shows as a difference, but it can tip one. `strayShots` names it then, and also where no difference shows but the shot makes the CEP more than 1.4 times or the velocity SD more than 1.75 times as large, from 10 shots or velocities on. It is a hint to look at the shot, not a reason to exclude it.

## How progress decides

A session is one value, its points per shot, as the shots of one day share the form of that day. Each stage has the weight it has in the programme; a session with less than half the shots of a stage does not count. An unfinished match, or one with too many shots, has its points per shot and never its sum, and cannot be the best result. Where only the best shots of a match count, as 10 of 13, the value is that of those shots, and only of a match with all 13 and no more: the mean of all shots would be lower. Each choice that the rules of a discipline leave, as another distance, has results of its own. From 10 sessions on, the last ones, 10 at most, are set against as many before them with Welch's t test, and a change is shown below a chance of 0.01. The test is repeated after every session: of simulated shooters who never change, up to 11 of 100 were told of a change at least once in 30 sessions, and up to 38 of 100 in 100 sessions; near the maximum, where many results are equal, it is no more. Where all results of each side are equal there is no spread to test against, and any difference is shown: 5 equal results against 5 others come in this order by chance in 1 of 126 cases. The price: a change as large as the usual spread between sessions is found in 3 of 10 cases with 10 against 10, one twice as large in 9 of 10.

## How the hits are judged

The centre of a session is one value, for the same reason. `hitPosition` tells the centre of all shots from the middle only on an axis where the sessions agree on it. From 10 sessions on, the newer half is set against the older one with the same t test, each axis below a chance of 0.005: of simulated shooters whose centre never moves, 9 of 100 were told that it did at least once in 30 sessions, and 18 of 100 in 100. That is for one target and one period; who looks at more sees it more often. With several weapons, ammunition or cartridges among the sessions it says nothing of a move. Without a discipline, groups on plain paper or with an aim beside the middle lie around their point of aim. The trail has a centre for each session, and with more than 13 of them one for each month, quarter or year.

It does not format or word anything.

License: AGPL-3.0-or-later
