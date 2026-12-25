# @rangefoundry/velocity-import

Reads velocities from a chronograph's CSV file, a pasted column or a typed list. It goes by the layout of the text and knows no device names.

```js
import { readColumn, readVelocityList, readVelocityText } from '@rangefoundry/velocity-import'

const { strings } = readVelocityText('Shot,Velocity (m/s)\n1,325.1\n2,327.4\n')
readColumn(strings[0].rows, strings[0].suggested).values['.'] // [325.1, 327.4]
readVelocityList('325, 327.4 331', 'en', 'm/s').values // [325, 327.4, 331]
```

- What the text does not say, such as the unit, is left open for the user. A line like `1,812` comes back as a `question`.
- `openVelocityFile` takes a picked file. It refuses spreadsheets, FIT files, and files over 1 MB or 5000 lines.
- `alreadyHeld` finds the velocities a group has already.
- Refused text throws `VelocityTextError` with the reasons in `problems`.

It does not convert units or change a group.

License: AGPL-3.0-or-later
