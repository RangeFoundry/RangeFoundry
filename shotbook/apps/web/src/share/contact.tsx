import { Anchor } from '@mantine/core'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { owner } from '../owner.ts'

/** `text` with each name of the owner as a link to the imprint; `newTab` where leaving the screen would lose something. */
export const withContact = (text: string, newTab = false): ReactNode =>
  owner === undefined
    ? text
    : text.split(owner).flatMap((part, i) =>
        i === 0
          ? [part]
          : [
              <Anchor
                key={part}
                inherit
                underline="always"
                renderRoot={(props) => <Link to="/imprint" target={newTab ? '_blank' : '_self'} {...props} />}
              >
                {owner}
              </Anchor>,
              part,
            ],
      )
