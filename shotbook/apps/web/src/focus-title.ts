/** Puts the focus on the title of the screen, when what had it is gone. */
export const focusTitle = (): void => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
