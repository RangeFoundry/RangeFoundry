import type { ReactElement } from 'react'

/** A line drawing on a 24 px grid, in the colour of the text. */
export const LineIcon = ({ path, size = 18 }: { path: string; size?: number }): ReactElement => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d={path} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
