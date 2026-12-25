# @rangefoundry/locale-format

Writes numbers, dates and values with their units in a language. It also holds the units each quantity can be shown in.

```js
import { dayText, formatNumber, presetUnits, withUnit } from '@rangefoundry/locale-format'

formatNumber(1234.5678, 2, 'de') // '1234,57'
withUnit('velocity', presetUnits('us'), 822.96, 'en') // '2700 ft/s'
dayText('2026-05-01', 'de') // '1. Mai 2026'
```

`UnitSettings` holds what a viewer chose: a preset, or units of their own, which stay kept while a preset is shown.

It works only for languages with Latin digits and "." or "," as the decimal mark. Persian or Arabic digits would break `decimalMark`, `inchText` and `canonicalNumberText`.

License: AGPL-3.0-or-later
