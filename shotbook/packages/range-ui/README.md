# @rangefoundry/range-ui

The React components of the app, built on Mantine. Each takes data and callbacks. None knows a router, a store or a file.

```jsx
import { MantineProvider } from '@mantine/core'
import { presetUnits } from '@rangefoundry/locale-format'
import { TargetView } from '@rangefoundry/range-ui'

const display = { units: presetUnits('metric-grains'), language: 'en' }

export const Example = () => (
  <MantineProvider>
    <TargetView label="Group 1" display={display} shots={[{ x: 0.004, y: 0.002 }]} />
  </MantineProvider>
)
```

| For             | Components                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| Entering shots  | `TargetView`, `PhotoView`, `ModeSwitch`, `ShotForm`, `EntryEditor`, `UndoButtons`                      |
| Lists           | `SessionList`, `GroupList`, `ShotTable`, `VelocityTable`                                               |
| Results         | `GroupStats`, `VelocityStats`, `TargetOptions`, `CompareGrid`                                          |
| Catalogue       | `CatalogPicker`, `RecordList`, `CartridgeRecord`, `FaceRecord`, `DisciplineRecord`, `FederationRecord` |
| Windows, fields | `Sheet`, `Stepper`, `TemperatureField`, `ConditionField`, `NoteField`, `ValueButton`, `OwnFaceForm`    |

- Values come in SI units and are shown in the units of `display`. Texts are English unless `TextContext` gives another language.
- `TargetView` is as high as `--target-height`, or 60dvh.
- `TargetView` draws the values of `stats` that `show` names. `TargetOptions` switches them. The lines take no tap, and no text covers a hole.
- `Sheet` ignores taps while it slides in, and the second tap of a double tap (`useSecondTap`). Tests have to wait for it.
- `useWindow` makes the Back button close any other window, as it does a `Sheet`, and gives it the `zIndex` that lays it over those opened before.
- By keys, a target is one tab stop: the arrows go from shot to shot, Alt with an arrow moves one.

License: AGPL-3.0-or-later
