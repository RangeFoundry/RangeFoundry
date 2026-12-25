# @rangefoundry/statistics

The mathematics the other packages share: chi-square, F and Student t distributions, velocity statistics, outlier advice (Grubbs' test), least squares fits and seeded random numbers.

```js
import { chiSquareQuantile, seededUniforms, velocityStatistics } from '@rangefoundry/statistics'

chiSquareQuantile(0.975, 4) // 11.143...
velocityStatistics([812, 815, 809, 818])?.standardDeviation // 3.87... (m/s)
seededUniforms(42)() // the same number for the same seed
```

An input it refuses throws `InputError` with a code in `issue` and no text, so the caller can word it in any language. It has no dependencies.

License: AGPL-3.0-or-later
