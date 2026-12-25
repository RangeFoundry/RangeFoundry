# @rangefoundry/units

Converts between SI and the usual units of shooting, and reads numbers typed with a point or a comma.

```js
import { fromSi, parseNumber, toSi } from '@rangefoundry/units'

toSi('length', 7.82) // 0.00782, from mm to m
fromSi('pressure', 3.8e8) // 3800, from Pa to bar
parseNumber('1,5', '.') // { kind: 'number', value: 1.5, text: '1.5' }
```

`si<'length'>(0.00782)` marks a number as SI, so TypeScript refuses a velocity where a length belongs.

It does not format numbers: [`locale-format`](../locale-format/README.md) does.

License: AGPL-3.0-or-later
