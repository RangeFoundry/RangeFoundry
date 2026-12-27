import { type Context, createContext, useContext } from 'react'

/** Whether the window is as wide as Mantine's `sm`, where the side rail shows; not without a provider. The app asks once for all: a listener in each card of a long list changes in a step of its own, and React stops after 50 (its error 185), as when a sheet of paper is narrower than the screen. */
export const WideContext: Context<boolean> = createContext(false)

export const useWide = (): boolean => useContext(WideContext)
