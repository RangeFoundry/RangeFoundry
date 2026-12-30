import { MantineProvider } from '@mantine/core'
import { presetUnits } from '@rangefoundry/locale-format'
import { addEnglish, enHeat, enHoles } from '@rangefoundry/shotbook-texts'
import { toSi } from '@rangefoundry/units'
import { render as base, type RenderResult } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { type Display, TargetView, type TargetViewProps, useTargetZoom, WholeTargetButton } from '../src/index.ts'

addEnglish(enHoles)
addEnglish(enHeat)

export const metric: Display = { units: presetUnits('metric-grams'), language: 'en' }
export const us: Display = { units: presetUnits('us'), language: 'en' }

export const mm = (value: number) => toSi('length', value)
export const ms = (value: number) => toSi('velocity', value)

// env test: no transitions or portals, so a dropdown renders at once in place
const Provider = ({ children }: { children: ReactNode }) => <MantineProvider env="test">{children}</MantineProvider>

/** `ui` inside the Mantine provider, as the app renders it. */
export const render = (ui: ReactElement): RenderResult => base(ui, { wrapper: Provider })

/** A target with its button for the whole of it, as a screen has them; it starts at the shots, or with `whole` at the whole target. */
export function TargetScreen({ whole = false, ...target }: TargetViewProps & { whole?: boolean }): ReactElement {
  const { shots = [], face } = target
  const zoom = useTargetZoom(whole ? [] : shots, face)
  return (
    <>
      <WholeTargetButton zoom={zoom} points={shots} />
      <TargetView {...target} zoom={zoom} />
    </>
  )
}
