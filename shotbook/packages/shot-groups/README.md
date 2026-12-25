# @rangefoundry/shot-groups

Works on the shots of one group: size and CEP, the ring score on a target face, hit probability, and the geometry that places a photo on its target.

```js
import { meanRadius, ringTotal } from '@rangefoundry/shot-groups'

ringTotal({ shots: [10.4, 10.2] }) // 20.6
```

A refusal throws the `InputError` of [`statistics`](../statistics/README.md) with a code, or returns `{ issue }` from the fits of ring marks. It knows no sessions: [`session-stats`](../session-stats/README.md) does.

License: AGPL-3.0-or-later
