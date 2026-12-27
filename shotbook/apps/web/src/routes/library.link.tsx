import { createFileRoute } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { LinkPage } from '../LinkPage.tsx'
import { readAddress } from '../read-address.ts'

export const Route = createFileRoute('/library/link')({ component: LinkScreen, validateSearch: readAddress })

function LinkScreen(): ReactElement {
  const { code } = Route.useSearch()
  return <LinkPage code={code === undefined ? undefined : String(code)} />
}
