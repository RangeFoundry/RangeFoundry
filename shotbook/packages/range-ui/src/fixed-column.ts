import type { CSSProperties } from 'react'

/** The first column of a table that scrolls sideways: it stays, so that each value keeps its name. */
export const fixedColumn: CSSProperties = {
  position: 'sticky',
  left: 0,
  zIndex: 1,
  // a long name leaves room for the values on a phone
  maxWidth: '45vw',
  overflowWrap: 'break-word',
  // short of the edges, so that the lines between the rows stay in view
  background:
    'linear-gradient(var(--mantine-color-body), var(--mantine-color-body)) center / 100% calc(100% - 2px) no-repeat',
}
