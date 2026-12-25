import { english, type Translate } from '@rangefoundry/shotbook-texts'
import { type Context, createContext, useContext } from 'react'

/** The language of the texts; English without a provider. */
export const TextContext: Context<Translate> = createContext(english)

/** The texts of the screen in the chosen language. */
export const useText = (): Translate => useContext(TextContext)
