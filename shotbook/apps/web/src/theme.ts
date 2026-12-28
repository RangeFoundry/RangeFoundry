import { createTheme, type MantineThemeOverride } from '@mantine/core'

const md = { defaultProps: { size: 'md' } } as const

/** In calc(), or Mantine turns it into rem: a finger does not shrink with the text. */
const finger = { defaultProps: { size: 'calc(44px)' } } as const

/** Its head is no banner beside the one of the app. */
const dialog = { defaultProps: { attributes: { header: { role: 'none' } } } } as const

/** Size md everywhere: 16 px text, so iOS does not zoom into a focused field; 44 px controls (app.css). */
export const theme: MantineThemeOverride = createTheme({
  respectReducedMotion: true,
  primaryColor: 'blue',
  // blue 8 is the brand accent #1971c2; white text on it passes AA in both schemes
  primaryShade: 8,
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  // by name: `Select.extend` would load every component here with the first screen
  components: {
    Button: md,
    TextInput: md,
    Autocomplete: md,
    NumberInput: md,
    Select: md,
    NativeSelect: md,
    Textarea: md,
    SegmentedControl: md,
    Switch: md,
    Checkbox: md,
    ActionIcon: finger,
    CloseButton: finger,
    Drawer: dialog,
    Modal: dialog,
  },
})
