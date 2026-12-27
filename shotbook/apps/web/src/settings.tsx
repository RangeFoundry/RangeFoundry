/** The viewer's settings, kept in this browser: language, display units and the values pinned to the stats strip. */
import { useMediaQuery } from '@mantine/hooks'
import { parseUnitSettings, resolveUnits, type UnitSettings } from '@rangefoundry/locale-format'
import {
  type Display,
  type GroupStatKey,
  groupStatKeys,
  TextContext,
  type VelocityStatKey,
  velocityStatKeys,
  WideContext,
} from '@rangefoundry/range-ui'
import { isLanguage, type Language, loadTranslate, pickLanguage, type Translate } from '@rangefoundry/shotbook-texts'
import {
  createContext,
  type ReactElement,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { readStored, writeStored } from './stored.ts'

export type StatKey = GroupStatKey | VelocityStatKey

export interface Settings {
  display: Display
  /** The language chosen; undefined follows the device. */
  language: Language | undefined
  /** Rejects, and changes nothing, when the texts do not load. */
  setLanguage: (choice: Language | undefined) => Promise<void>
  units: UnitSettings
  /** Changes the units as they are now, also where another tab changed them last; gives the new ones. */
  changeUnits: (change: (now: UnitSettings) => UnitSettings) => UnitSettings
  pins: readonly StatKey[]
  togglePin: (key: StatKey) => void
}

const languageKey = 'shotbook.language'
const unitsKey = 'shotbook.units'
const pinsKey = 'shotbook.pins'
const defaultPins: readonly StatKey[] = ['shots', 'extremeSpread', 'meanRadius', 'score']
const statKeys: readonly string[] = [...groupStatKeys, ...velocityStatKeys]
const isStatKey = (k: unknown): k is StatKey => typeof k === 'string' && statKeys.includes(k)

/** The language chosen in the settings; undefined follows the device. */
export function storedLanguage(): Language | undefined {
  const stored = readStored(languageKey)
  return isLanguage(stored) ? stored : undefined
}

/** The texts in the language `choice`; without one, in the first of the device's languages the app has. */
export const loadTexts = (choice: Language | undefined): Promise<Translate> =>
  loadTranslate(choice ?? pickLanguage(navigator.languages))

/** The pins stored, or the default four; unknown keys are dropped. */
function storedPins(): readonly StatKey[] {
  try {
    const value: unknown = JSON.parse(readStored(pinsKey) ?? 'null')
    return Array.isArray(value) ? value.filter(isStatKey) : defaultPins
  } catch {
    return defaultPins
  }
}

const SettingsContext = createContext<Settings | undefined>(undefined)

export function useSettings(): Settings {
  const settings = use(SettingsContext)
  if (!settings) throw new Error('useSettings needs a SettingsProvider')
  return settings
}

/** `texts`: those the app starts with. */
export function SettingsProvider({ texts, children }: { texts: Translate; children: ReactNode }): ReactElement {
  const [t, setTexts] = useState(() => texts)
  const [language, setChosen] = useState(storedLanguage)
  /** Counts the choices: only the newest one changes the screen. */
  const choices = useRef(0)
  useEffect(() => {
    document.documentElement.lang = t.language
  }, [t])
  const [units, setChoice] = useState<UnitSettings>(
    () => parseUnitSettings(readStored(unitsKey)) ?? { preset: 'metric-grams', overrides: {}, own: false },
  )
  /** What this tab read or wrote last: another text in the store is from another tab. */
  const seen = useRef(readStored(unitsKey))
  const latestUnits = useCallback((): UnitSettings => {
    const stored = readStored(unitsKey)
    if (stored === seen.current) return units
    seen.current = stored
    return parseUnitSettings(stored) ?? units
  }, [units])
  useEffect(() => {
    const follow = () => setChoice(latestUnits())
    window.addEventListener('storage', follow)
    return () => window.removeEventListener('storage', follow)
  }, [latestUnits])
  const [pins, setPins] = useState(storedPins)
  const settings = useMemo<Settings>(
    () => ({
      display: { units: resolveUnits(units), language: t.language },
      language,
      setLanguage: async (choice) => {
        const run = ++choices.current
        const next = await loadTexts(choice)
        if (run !== choices.current) return
        setTexts(() => next)
        setChosen(choice)
        writeStored(languageKey, choice)
      },
      units,
      changeUnits: (change) => {
        const next = change(latestUnits())
        setChoice(next)
        writeStored(unitsKey, JSON.stringify(next))
        seen.current = readStored(unitsKey)
        return next
      },
      pins,
      togglePin: (key) => {
        const next = pins.includes(key) ? pins.filter((k) => k !== key) : [...pins, key]
        setPins(next)
        writeStored(pinsKey, JSON.stringify(next))
      },
    }),
    [t, language, units, latestUnits, pins],
  )
  const wide = useMediaQuery('(min-width: 48em)', false, { getInitialValueInEffect: false })
  return (
    <WideContext value={wide}>
      <TextContext value={t}>
        <SettingsContext value={settings}>{children}</SettingsContext>
      </TextContext>
    </WideContext>
  )
}
